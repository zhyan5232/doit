import React, { useState, useMemo } from 'react';
import {
  Mic, MicOff, Clock, CheckCircle, Trash2, Search, Plus,
  Loader2, Sparkles, Inbox, Send, ArrowUpDown, X, User as UserIcon, Users, Pencil,
  CheckCircle2, XCircle, ShieldCheck, RefreshCw, Play, CircleDashed
} from 'lucide-react';
import { Task, UserProfile, Friend } from './types';
import { taskApi } from './apiService';
import SwipeableTaskCard from './SwipeableTaskCard';

interface HomeViewProps {
  tasks: Task[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  myProfile: UserProfile;
  friends: Friend[];
  processTask: (text: string) => Promise<void>;
  isProcessing: boolean;
  isListening: boolean;
  handleVoiceInput: () => void;
  inputMessage: string;
  setInputMessage: (val: string) => void;
  targetMode: 'me' | 'friends';
  setTargetMode: (val: 'me' | 'friends') => void;
  selectedFriendIds: string[];
  setShowFriendPicker: (val: boolean) => void;
  selectingCategoryTask: Task | null;
  setSelectingCategoryTask: (task: Task | null) => void;
  confirmTask: (category: string) => Promise<void>;
  formatTaskTime: (iso: string) => string;
  toLocalISO: (iso: string) => string;
  onDeleteTask: (taskId: string) => Promise<void>;
}

const HomeView: React.FC<HomeViewProps> = (props) => {
  const {
    tasks, setTasks, myProfile, friends, processTask, isProcessing, isListening,
    handleVoiceInput, inputMessage, setInputMessage, targetMode, setTargetMode,
    selectedFriendIds, setShowFriendPicker, selectingCategoryTask,
    setSelectingCategoryTask, confirmTask, formatTaskTime, toLocalISO, onDeleteTask
  } = props;

  const [sortBy, setSortBy] = useState<'createdAt' | 'reminderTime'>('reminderTime');
  const [filterCategory, setFilterCategory] = useState<'all' | 'work' | 'personal' | 'urgent' | 'entertainment' | 'other'>('all');
  const [confirmingCategory, setConfirmingCategory] = useState<string | null>(null);
  const [rejectingTaskId, setRejectingTaskId] = useState<string | null>(null);
  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);

  const categories = [
    { id: 'work', label: '工作', icon: '💻', color: 'blue' },
    { id: 'personal', label: '个人', icon: '🏡', color: 'emerald' },
    { id: 'urgent', label: '紧急', icon: '⚡', color: 'rose' },
    { id: 'entertainment', label: '娱乐', icon: '🎮', color: 'purple' },
    { id: 'other', label: '其他', icon: '🧩', color: 'slate' }
  ];

  const filteredTasks = useMemo(() => {
    // 首页只显示未完成的任务
    // 首页过滤逻辑：
    // 1. 我收到的：显示 Pending, InProgress
    // 2. 我发出的：显示 Pending, InProgress, Completed (待确认)
    let result = tasks.filter(t => {
      const isSender = t.senderId === myProfile.id;
      const isReceiver = t.receiverIds?.includes(myProfile.id);
      if (!isSender && !isReceiver) return false;

      const status = t.status || (t.isCompleted ? 'completed' : 'pending');

      if (isSender && !isReceiver) {
        // 我发给别人的：需要看 Pending, InProgress, Completed, Rejected(可能需要处理)
        // 暂时只隐藏 Verified
        return status !== 'verified';
      } else {
        // 我收到的（或给自己的）：只显示 Pending, InProgress
        // Completed 应该消失（去历史或者已完成列表）
        // Rejected 也应该消失（既然已拒绝）
        return status === 'pending' || status === 'in_progress';
      }
    });
    // Remove rejected from receiver view if desired, but maybe keep to let them delete
    // For now let's use:
    if (filterCategory !== 'all') result = result.filter(t => t.category === filterCategory);
    result.sort((a, b) => sortBy === 'createdAt'
      ? new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      : new Date(a.reminderTime).getTime() - new Date(b.reminderTime).getTime()
    );
    return result;
  }, [tasks, myProfile.id, sortBy, filterCategory]);

  const handleModeChange = (mode: 'me' | 'friends') => {
    if (mode === 'friends') {
      if (friends.length === 0) {
        alert("暂无好友，请先添加您的好友后再下达任务");
        setTargetMode('me');
        return;
      }
      setTargetMode('friends');
      setShowFriendPicker(true);
    } else {
      setTargetMode('me');
    }
  };

  const getCategoryStyles = (catId: string) => {
    switch (catId) {
      case 'work': return 'bg-blue-50 text-blue-600 border-blue-100';
      case 'personal': return 'bg-emerald-50 text-emerald-600 border-emerald-100';
      case 'urgent': return 'bg-rose-50 text-rose-600 border-rose-100';
      case 'entertainment': return 'bg-purple-50 text-purple-600 border-purple-100';
      default: return 'bg-slate-50 text-slate-500 border-slate-100';
    }
  };

  return (
    <div className="animate-in fade-in pb-[320px]">
      <header className="py-6 flex items-center justify-between sticky top-0 bg-[#fcfdfe]/80 backdrop-blur-xl z-[40] border-b border-slate-50 px-2">
        <div className="flex items-center gap-3">
          <div className="bg-emerald-500 p-2 rounded-xl shadow-lg shadow-emerald-200 flex items-center justify-center w-10 h-10">
            <span className="text-xl">👌</span>
          </div>
          <h1 className="text-2xl font-black text-slate-800 tracking-tighter">干了么</h1>
        </div>
      </header>

      {/* 过滤与排序 */}
      <section className="mt-6 flex flex-col gap-4">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <button onClick={() => setSortBy('reminderTime')} className={`shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-2xl text-[11px] font-black transition-all ${sortBy === 'reminderTime' ? 'bg-slate-800 text-white shadow-lg' : 'bg-white text-slate-400 border border-slate-100'}`}><Clock className="w-3.5 h-3.5" /> 时间优先</button>
          <button onClick={() => setSortBy('createdAt')} className={`shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-2xl text-[11px] font-black transition-all ${sortBy === 'createdAt' ? 'bg-slate-800 text-white shadow-lg' : 'bg-white text-slate-400 border border-slate-100'}`}><ArrowUpDown className="w-3.5 h-3.5" /> 最新创建</button>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <button onClick={() => setFilterCategory('all')} className={`shrink-0 px-4 py-2 rounded-full text-[11px] font-black border ${filterCategory === 'all' ? 'bg-emerald-500 text-white border-emerald-500 shadow-md' : 'bg-white text-slate-500 border-slate-100'}`}>✨ 全部</button>
          {categories.map(cat => (
            <button key={cat.id} onClick={() => setFilterCategory(cat.id as any)} className={`shrink-0 px-4 py-2 rounded-full text-[11px] font-black border ${filterCategory === cat.id ? 'bg-emerald-500 text-white border-emerald-500 shadow-md' : 'bg-white text-slate-500 border-slate-100'}`}>{cat.icon} {cat.label}</button>
          ))}
        </div>
      </section>

      {/* 任务列表 */}
      <main className="py-6 space-y-4">
        {filteredTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400">
            <div className="w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center mb-4">
              <CheckCircle2 className="w-12 h-12 text-slate-200" />
            </div>
            <p className="font-bold">所有任务都已完成！</p>
          </div>
        ) : (
          filteredTasks.map(task => {
            const taskCategory = categories.find(c => c.id === task.category) || categories[4];
            // 重新计算来源和接收者逻辑
            const isSentByMe = task.senderId === myProfile.id;
            const isReceivedByMe = task.receiverIds && task.receiverIds.includes(myProfile.id);
            const isOnlyMe = isSentByMe && isReceivedByMe && task.receiverIds?.length === 1;

            // 显示接收者名称
            const receiverNames = task.receiverIds
              ?.filter(rid => rid !== myProfile.id)
              .map(rid => friends.find(f => f.id === rid)?.remark || friends.find(f => f.id === rid)?.nickname || "未知好友")
              .join(', ');

            // 状态判断
            const status = task.status || (task.isCompleted ? 'completed' : 'pending');
            const isCompleted = status === 'completed' || status === 'verified';
            const isVerified = status === 'verified';
            const isRejected = status === 'rejected';

            // 决定左滑动作：
            const actionLeft = (!isSentByMe && status === 'pending') ? 'reject' : 'delete';

            return (
              <SwipeableTaskCard
                key={task.id}
                actionLeft={actionLeft}
                isCompleted={isCompleted}
                onReject={() => {
                  // 触发拒绝输入逻辑
                  setRejectingTaskId(task.id);
                }}
                onComplete={async () => {
                  // 滑动完成逻辑
                  if (isRejected) return; // 拒绝的任务不能完成
                  if (isSentByMe && !isReceivedByMe) return; // 只能完成自己的任务

                  const newStatus = !isCompleted;
                  setTasks(tasks.map(t => t.id === task.id ? { ...t, isCompleted: newStatus, status: newStatus ? 'completed' : 'pending' } : t));
                  try {
                    await taskApi.update(task.id, { is_completed: newStatus });
                  } catch (error) {
                    console.error('任务更新失败:', error);
                    setTasks(tasks.map(t => t.id === task.id ? { ...t, isCompleted: !newStatus } : t));
                  }
                }}
                onDelete={async () => {
                  // ... same delete logic ...
                  const originalTasks = [...tasks];
                  setTasks(tasks.filter(t => t.id !== task.id));
                  try {
                    await taskApi.delete(task.id);
                  } catch (error) {
                    console.error('任务删除失败:', error);
                    setTasks(originalTasks);
                  }
                }}
                onClick={() => setSelectingCategoryTask(task)}
                className={`p-5 rounded-[28px] border flex items-start gap-4 shadow-sm cursor-pointer transition-colors ${isRejected ? 'bg-rose-50 border-rose-100' : 'bg-white border-slate-50'
                  }`}
              >
                {/* 左侧操作区：Checkbox 或 状态图标 */}
                <div className="mt-1 relative z-10 flex flex-col gap-2">
                  {/* 接收者操作：完成任务 (仅 InProgress 或 自己) */}
                  {(isReceivedByMe || isOnlyMe) && !isRejected && !isVerified && (
                    <>
                      {/* 他人发来的 Pending 任务：只显示占位符或等待图标 */}
                      {!isSentByMe && status === 'pending' ? (
                        <div className="flex flex-col gap-1 items-center">
                          <button
                            onClick={async (e) => {
                              e.stopPropagation();
                              // 接受任务: Pending -> In Progress
                              try {
                                const res = await taskApi.update(task.id, { status: 'in_progress' });
                                setTasks(tasks.map(t => t.id === task.id ? { ...t, status: 'in_progress' } : t));
                              } catch (err) { console.error(err); }
                            }}
                            className="bg-emerald-100 text-emerald-600 p-0.5 rounded-full hover:bg-emerald-200 transition-colors"
                            title="接受任务"
                          >
                            <CheckCircle height={20} width={20} />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setRejectingTaskId(task.id);
                            }}
                            className="bg-rose-100 text-rose-600 p-0.5 rounded-full hover:bg-rose-200 transition-colors"
                            title="拒绝任务"
                          >
                            <XCircle height={20} width={20} />
                          </button>
                        </div>
                      ) : (
                        /* 自建任务或进行中任务：显示完成 Checkbox */
                        <button
                          onClick={async (e) => {
                            e.stopPropagation();
                            const newStatus = !isCompleted;
                            setTasks(tasks.map(t => t.id === task.id ? { ...t, isCompleted: newStatus, status: newStatus ? 'completed' : 'pending' } : t));
                            try {
                              await taskApi.update(task.id, { is_completed: newStatus });
                            } catch (error) {
                              setTasks(tasks.map(t => t.id === task.id ? { ...t, isCompleted: !newStatus } : t));
                            }
                          }}
                        >
                          {isCompleted ? <CheckCircle className="w-7 h-7 text-emerald-500" /> : <div className="w-7 h-7 rounded-xl border-2 border-slate-100 bg-slate-50" />}
                        </button>
                      )}
                    </>
                  )}

                  {/* 发送者操作：待确认 (显示给 Sender 看) */}
                  {isSentByMe && !isOnlyMe && status === 'completed' && (
                    <div className="flex flex-col gap-1">
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          try {
                            await taskApi.update(task.id, { status: 'verified' });
                            // 本地乐观更新
                            setTasks(tasks.map(t => t.id === task.id ? { ...t, status: 'verified' } : t));
                          } catch (e) { console.error(e); }
                        }}
                        className="bg-emerald-100 text-emerald-600 p-1 rounded-full hover:bg-emerald-200" title="确认完成"
                      >
                        <ShieldCheck className="w-5 h-5" />
                      </button>
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          try {
                            // 拒绝完成 = 打回 (Pending)
                            await taskApi.update(task.id, { status: 'pending' });
                            setTasks(tasks.map(t => t.id === task.id ? { ...t, status: 'pending', isCompleted: false } : t));
                          } catch (e) { console.error(e); }
                        }}
                        className="bg-amber-100 text-amber-600 p-1 rounded-full hover:bg-amber-200" title="打回重做"
                      >
                        <RefreshCw className="w-5 h-5" />
                      </button>
                    </div>
                  )}

                  {/* 最终状态图标 */}
                  {isVerified && <ShieldCheck className="w-7 h-7 text-emerald-600" />}
                  {isRejected && <XCircle className="w-7 h-7 text-rose-500" />}
                </div>

                {/* 内容区域 */}
                <div className="flex-grow min-w-0">
                  {/* 来源/接收者标签 */}
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    {isSentByMe && !isOnlyMe && (
                      <span className="flex items-center gap-1 text-[9px] font-bold text-blue-500 bg-blue-50 px-1.5 py-0.5 rounded-md">
                        <Send className="w-3 h-3" /> 发给 {receiverNames || '好友'}
                      </span>
                    )}
                    {!isSentByMe && (
                      <span className="flex items-center gap-1 text-[9px] font-bold text-purple-500 bg-purple-50 px-1.5 py-0.5 rounded-md">
                        <Inbox className="w-3 h-3" /> 来自 {task.senderName || '好友'}
                      </span>
                    )}

                    {/* 状态标签 */}
                    {isRejected && <span className="text-[9px] font-black text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded-md">已拒绝</span>}
                    {status === 'completed' && isSentByMe && !isOnlyMe && <span className="text-[9px] font-black text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-md">待确认</span>}
                    {status === 'verified' && <span className="text-[9px] font-black text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-md">已归档</span>}
                  </div>

                  {/* 任务标题 */}
                  <h3 className={`text-slate-800 font-bold text-base truncate ${isCompleted ? 'line-through opacity-60' : ''} ${isRejected ? 'text-rose-400 line-through' : ''}`}>
                    {task.content}
                  </h3>

                  {/* 拒绝理由显示 */}
                  {isRejected && task.rejectedReason && (
                    <p className="text-xs text-rose-500 mt-2 bg-rose-50/50 p-1.5 rounded">理由: {task.rejectedReason}</p>
                  )}

                  {/* 拒绝任务的内联输入框 */}
                  {rejectingTaskId === task.id && (
                    <div onClick={(e) => e.stopPropagation()} className="mt-3 animate-in slide-in-from-top-2 fade-in duration-200">
                      <div className="flex items-center gap-2 bg-rose-50 rounded-xl p-2">
                        <input
                          type="text"
                          placeholder="请输入拒绝理由..."
                          className="flex-grow bg-white rounded-lg px-3 py-2 text-sm outline-none border border-rose-100 focus:border-rose-300"
                          autoFocus
                          onKeyDown={async (e) => {
                            if (e.key === 'Enter') {
                              const reason = (e.target as HTMLInputElement).value;
                              try {
                                await taskApi.update(task.id, { status: 'rejected', rejected_reason: reason });
                                setTasks(tasks.map(t => t.id === task.id ? { ...t, status: 'rejected', rejectedReason: reason } : t));
                              } catch (err) { console.error(err); }
                              setRejectingTaskId(null);
                            } else if (e.key === 'Escape') {
                              setRejectingTaskId(null);
                            }
                          }}
                        />
                        <button
                          onClick={async () => {
                            const input = document.querySelector(`input[placeholder="请输入拒绝理由..."]`) as HTMLInputElement;
                            const reason = input?.value || '';
                            try {
                              await taskApi.update(task.id, { status: 'rejected', rejected_reason: reason });
                              setTasks(tasks.map(t => t.id === task.id ? { ...t, status: 'rejected', rejectedReason: reason } : t));
                            } catch (err) { console.error(err); }
                            setRejectingTaskId(null);
                          }}
                          className="bg-rose-500 text-white px-3 py-2 rounded-lg text-xs font-bold hover:bg-rose-600 transition-colors"
                        >
                          确认
                        </button>
                        <button
                          onClick={() => setRejectingTaskId(null)}
                          className="text-slate-400 hover:text-slate-600 p-2"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 分类和时间标签 */}
                  <div className="flex flex-wrap items-center gap-2 mt-3">
                    <span className={`flex items-center gap-1 text-[10px] font-black px-2 py-1 rounded-lg border ${getCategoryStyles(task.category)}`}>
                      {taskCategory.icon} {taskCategory.label}
                    </span>
                    <span className="flex items-center gap-1 text-[10px] font-black text-slate-500 bg-slate-50 px-2 py-1 rounded-lg border border-slate-100">
                      {formatTaskTime(task.reminderTime)}
                    </span>
                  </div>
                </div>

                {/* 右侧操作区：删除 或 拒绝 */}
                <div className="flex flex-col gap-2 relative z-10">
                  {/* 接收者：拒绝任务 (仅当 Pending 时且未在输入拒绝理由) */}
                  {!isSentByMe && status === 'pending' && rejectingTaskId !== task.id && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setRejectingTaskId(task.id);
                      }}
                      className="p-2 text-slate-300 hover:text-rose-500 transition-colors"
                      title="拒绝任务"
                    >
                      <XCircle className="w-5 h-5" />
                    </button>
                  )}

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeletingTaskId(task.id);
                    }}
                    className="p-2 text-slate-200 hover:text-rose-500"
                    title="删除任务"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </SwipeableTaskCard>
            );
          })
        )}
      </main>

      {/* 任务删除确认弹窗 */}
      {deletingTaskId && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center px-6 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-[32px] p-6 w-full max-w-[280px] shadow-2xl text-center border border-slate-100 animate-in zoom-in-95 duration-200">
            <div className="w-12 h-12 bg-rose-50 text-rose-500 rounded-2xl flex items-center justify-center mx-auto mb-4"><Trash2 className="w-6 h-6" /></div>
            <h3 className="text-lg font-black text-slate-800 mb-1">删除这个任务？</h3>
            <p className="text-slate-400 font-bold text-[11px] mb-6">删除后无法找回</p>
            <div className="flex flex-col gap-2">
              <button onClick={() => {
                // 委托给 App.tsx 处理乐观删除
                onDeleteTask(deletingTaskId);
                setDeletingTaskId(null);
              }} className="w-full py-3 bg-rose-500 text-white font-black rounded-xl text-xs active:scale-95 transition-all shadow-lg shadow-rose-100">确认删除</button>
              <button onClick={() => setDeletingTaskId(null)} className="w-full py-3 bg-slate-50 text-slate-400 font-black rounded-xl text-xs">取消</button>
            </div>
          </div>
        </div>
      )}

      {/* 悬浮输入区 */}
      <div className="fixed bottom-[100px] sm:bottom-[120px] left-1/2 -translate-x-1/2 w-full max-w-2xl px-4 z-[50] pb-[env(safe-area-inset-bottom)]">
        <div className="bg-white/90 backdrop-blur-2xl rounded-[32px] p-4 shadow-2xl border border-white/60 space-y-3">
          <div className="flex items-center bg-slate-100/60 rounded-xl p-1 w-fit">
            <button
              onClick={() => handleModeChange('me')}
              className={`px-4 py-1.5 rounded-lg text-[10px] font-black transition-all ${targetMode === 'me' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-400'}`}
            >
              给自己
            </button>
            <button
              onClick={() => handleModeChange('friends')}
              className={`px-4 py-1.5 rounded-lg text-[10px] font-black transition-all ${targetMode === 'friends' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400'}`}
            >
              发给他人
            </button>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={inputMessage}
              onChange={e => setInputMessage(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && processTask(inputMessage)}
              placeholder={targetMode === 'me' ? "我想做什么..." : "安排什么任务？"}
              className="flex-grow bg-slate-50 rounded-2xl px-5 py-3.5 outline-none text-slate-700 font-bold text-sm focus:bg-white transition-all border border-slate-100"
            />
            <button onClick={handleVoiceInput} className={`p-3.5 rounded-2xl transition-all shadow-lg ${isListening ? 'bg-red-500 animate-pulse text-white' : 'bg-emerald-500 text-white'}`}>
              {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
          </div>
          <button onClick={() => processTask(inputMessage)} disabled={isProcessing} className="w-full py-3.5 bg-slate-900 text-white font-black rounded-2xl flex items-center justify-center gap-2">
            {isProcessing ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
            {isProcessing ? 'AI 正在解析...' : '记录并提醒'}
          </button>
        </div>
      </div>

      {/* 任务详情/确认/编辑 面板 */}
      {
        selectingCategoryTask && (
          <div className="fixed inset-0 z-[180] flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-md animate-in fade-in">
            <div className="bg-white rounded-t-[36px] sm:rounded-[36px] p-6 sm:p-8 w-full max-w-md shadow-2xl animate-in slide-in-from-bottom-10 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:pb-8">
              <div className="flex flex-col items-center mb-6">
                <div className="w-12 h-12 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-500 mb-4"><Sparkles className="w-6 h-6" /></div>
                <h2 className="text-lg font-black text-slate-800 mb-4">确认任务详情</h2>
                <input
                  type="text"
                  className="w-full bg-slate-50 rounded-xl px-4 py-3 font-bold text-slate-700 outline-none mb-4 border-2 border-transparent focus:border-emerald-500"
                  value={selectingCategoryTask.content}
                  onChange={e => setSelectingCategoryTask({ ...selectingCategoryTask, content: e.target.value })}
                />
                <div className="w-full space-y-1 mb-4">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">提醒时间</label>
                  <input
                    type="datetime-local"
                    className="w-full bg-slate-50 rounded-xl px-4 py-3 font-black text-slate-700 outline-none border-2 border-transparent focus:border-emerald-500"
                    value={toLocalISO(selectingCategoryTask.reminderTime)}
                    onChange={e => setSelectingCategoryTask({ ...selectingCategoryTask, reminderTime: new Date(e.target.value).toISOString() })}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 mb-6">
                {categories.map(cat => (
                  <button
                    key={cat.id}
                    disabled={confirmingCategory !== null}
                    onClick={async () => {
                      setConfirmingCategory(cat.id);
                      try {
                        await confirmTask(cat.id);
                      } finally {
                        setConfirmingCategory(null);
                      }
                    }}
                    className={`flex items-center gap-3 p-3 rounded-2xl border-2 transition-all ${confirmingCategory !== null ? 'opacity-50 cursor-not-allowed' : ''} ${selectingCategoryTask.category === cat.id ? 'bg-emerald-50 border-emerald-500' : 'bg-slate-50 border-transparent'}`}
                  >
                    {confirmingCategory === cat.id ? (
                      <Loader2 className="text-xl w-5 h-5 animate-spin text-emerald-500" />
                    ) : (
                      <span className="text-xl">{cat.icon}</span>
                    )}
                    <span className={`font-black text-xs ${selectingCategoryTask.category === cat.id ? 'text-emerald-700' : 'text-slate-600'}`}>{cat.label}</span>
                  </button>
                ))}
              </div>
              <button onClick={() => setSelectingCategoryTask(null)} className="w-full py-3 text-slate-400 font-black text-sm">取消</button>
            </div>
          </div>
        )
      }
    </div >
  );
};

export default HomeView;
