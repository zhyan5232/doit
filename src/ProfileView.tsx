
import React, { useRef, useState, useMemo } from 'react';
import {
  User as UserIcon, Pencil, Copy, BellRing, LogOut as LogOutIcon,
  ChevronRight, Music, Upload, PlayCircle, StopCircle, Star, ChevronDown, Check,
  Target, Send, Inbox, Sparkles, LayoutGrid, CheckCircle2, History, X, Clock,
  ShieldCheck, XCircle
} from 'lucide-react';
import { UserProfile, Task } from './types';
import { userApi } from './apiService';

interface ProfileViewProps {
  myProfile: UserProfile;
  tasks: Task[];
  setMyProfile: React.Dispatch<React.SetStateAction<UserProfile>>;
  setIsEditingMyName: (val: boolean) => void;
  isNotificationsEnabled: boolean;
  setIsNotificationsEnabled: (val: boolean) => void;
  setShowLogoutConfirm: (val: boolean) => void;
}

const ProfileView: React.FC<ProfileViewProps> = (props) => {
  const { myProfile, tasks, setMyProfile, setIsEditingMyName, isNotificationsEnabled, setIsNotificationsEnabled, setShowLogoutConfirm } = props;
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const ringtoneInputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isRingtoneListOpen, setIsRingtoneListOpen] = useState(false);
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);
  const [showHistoryTasks, setShowHistoryTasks] = useState(false);

  // 任务数据统计
  const taskStats = useMemo(() => {
    const myId = myProfile.id;
    // 我的任务：我创建且给我自己（或包含我）
    const myTasks = tasks.filter(t => t.senderId === myId && t.receiverIds?.includes(myId));
    // 派发给别人的：我创建且包含他人
    const sentToOthers = tasks.filter(t => t.senderId === myId && t.receiverIds?.some(rid => rid !== myId));
    // 收到来自别人的：别人创建且包含我
    const receivedFromOthers = tasks.filter(t => t.senderId !== myId && t.receiverIds?.includes(myId));

    const totalRelated = tasks.filter(t => t.senderId === myId || t.receiverIds?.includes(myId));
    const completedCount = totalRelated.filter(t => t.isCompleted).length;
    const completionRate = totalRelated.length > 0 ? Math.round((completedCount / totalRelated.length) * 100) : 0;

    // 最近完成的一项
    const lastDone = [...totalRelated].filter(t => t.isCompleted).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

    // 已完成的任务列表
    // 已完成的任务列表 (包括 verified, rejected, completed)
    const completedTasks = totalRelated.filter(t => {
      const s = t.status || (t.isCompleted ? 'completed' : 'pending');
      return ['completed', 'verified', 'rejected'].includes(s);
    }).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return {
      myTasks: myTasks.length,
      sentToOthers: sentToOthers.length,
      receivedFromOthers: receivedFromOthers.length,
      completionRate,
      lastDone,
      completedTasks
    };
  }, [tasks, myProfile.id]);

  // NOTE: 使用 Web Audio API 生成音效，不依赖外部资源
  const generateTone = (frequency: number, duration: number, type: OscillatorType = 'sine') => {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.frequency.value = frequency;
    oscillator.type = type;

    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);

    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + duration);
  };

  // 预设铃声 - 使用本地生成
  const defaultRingtones = [
    { name: '清脆提示', url: 'tone:800:0.3:sine', type: 'default' as const },
    { name: '双音叮咚', url: 'tone:600:0.2:sine|800:0.2:sine', type: 'default' as const },
    { name: '柔和铃声', url: 'tone:440:0.4:triangle', type: 'default' as const },
    { name: '急促警报', url: 'tone:1000:0.1:square|1200:0.1:square|1000:0.1:square', type: 'default' as const }
  ];

  // NOTE: 头像更新 - 同步到后端
  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const avatarData = reader.result as string;
        // 先更新本地状态
        setMyProfile(prev => ({ ...prev, avatar: avatarData }));
        // 同步到后端
        try {
          await userApi.updateMe({ avatar: avatarData });
        } catch (error) {
          console.error('头像更新失败:', error);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // NOTE: 自定义铃声上传 - 同步到后端
  const handleCustomRingtoneUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const customTone = { name: file.name.slice(0, 10) + '...', url: reader.result as string, type: 'custom' as const };
        // 先更新本地状态
        setMyProfile(prev => ({ ...prev, ringtone: customTone }));
        // 同步到后端
        try {
          await userApi.updateMe({ ringtone: customTone });
        } catch (error) {
          console.error('铃声更新失败:', error);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const playPreview = (url: string) => {
    // 如果正在播放同一个，则停止
    if (playingUrl === url) {
      setPlayingUrl(null);
      return;
    }

    setPlayingUrl(url);

    // 检查是否是本地生成的音效
    if (url.startsWith('tone:')) {
      // 格式: tone:frequency:duration:type 或 多个用 | 分隔
      const parts = url.replace('tone:', '').split('|');
      let delay = 0;
      parts.forEach(part => {
        const [freq, dur, type] = part.split(':');
        setTimeout(() => {
          generateTone(parseInt(freq), parseFloat(dur), type as OscillatorType);
        }, delay * 1000);
        delay += parseFloat(dur);
      });
      // 播放完成后重置状态
      setTimeout(() => setPlayingUrl(null), delay * 1000 + 100);
      return;
    }

    // 停止之前的播放
    if (audioRef.current) {
      audioRef.current.pause();
    }

    // 创建新的音频并播放（用于自定义上传的铃声）
    const audio = new Audio(url);
    audioRef.current = audio;

    audio.onended = () => setPlayingUrl(null);
    audio.onerror = () => {
      console.warn('音频加载失败');
      setPlayingUrl(null);
    };

    audio.play().then(() => {
      setPlayingUrl(url);
    }).catch(err => {
      console.warn('音频播放失败:', err);
      setPlayingUrl(null);
    });
  };

  return (
    <div className="animate-in fade-in py-8 space-y-8 pb-32">
      <header className="px-2">
        <h2 className="text-3xl font-black text-slate-800 tracking-tighter">账户中心</h2>
        <p className="text-slate-400 font-bold text-[10px] uppercase tracking-widest mt-1">Personal Hub & Settings</p>
      </header>

      {/* 隐藏的文件输入 */}
      <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
      <input ref={ringtoneInputRef} type="file" accept="audio/*" className="hidden" onChange={handleCustomRingtoneUpload} />

      {/* ID 名片 */}
      <section className="px-2">
        <div
          onClick={() => { navigator.clipboard.writeText(myProfile.id); }}
          className="relative overflow-hidden bg-gradient-to-br from-emerald-500 via-emerald-600 to-indigo-700 rounded-[40px] p-8 shadow-2xl cursor-pointer active:scale-[0.98] transition-all group"
        >
          <div className="absolute top-[-40px] right-[-40px] w-64 h-64 bg-white/10 rounded-full blur-3xl group-hover:bg-white/15 transition-all"></div>
          <div className="absolute bottom-[-20px] left-[-20px] w-40 h-40 bg-indigo-400/20 rounded-full blur-2xl"></div>

          <div className="relative flex items-center justify-between mb-10">
            <div className="flex items-center gap-4">
              <div
                onClick={(e) => { e.stopPropagation(); avatarInputRef.current?.click(); }}
                className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-white/30 shadow-inner bg-white/10 flex items-center justify-center relative group/avatar"
              >
                {myProfile.avatar ? (
                  <img src={myProfile.avatar} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-white font-black text-2xl">{myProfile.nickname.charAt(0)}</span>
                )}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/avatar:opacity-100 flex items-center justify-center transition-opacity">
                  <Pencil className="text-white w-4 h-4" />
                </div>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-white font-black text-xl tracking-tight leading-none">{myProfile.nickname}</h3>
                  <button onClick={(e) => { e.stopPropagation(); setIsEditingMyName(true); }} className="p-1 hover:bg-white/20 rounded-lg transition-colors"><Pencil className="w-3 h-3 text-white/70" /></button>
                </div>
                <div className="flex items-center gap-1.5 mt-1.5">
                  <Star className="w-3 h-3 text-yellow-300 fill-yellow-300" />
                  <span className="text-white/60 text-[10px] font-black tracking-widest uppercase">Verified User</span>
                </div>
              </div>
            </div>
          </div>

          <div className="relative flex justify-between items-end">
            <div className="space-y-1">
              <p className="text-white/40 text-[9px] font-black uppercase tracking-widest">Digital Identity</p>
              <p className="text-white font-mono font-black text-2xl tracking-[0.15em]">{myProfile.id}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 新增：任务智能数据看板 */}
      <section className="px-2">
        <div className="bg-white rounded-[36px] border border-slate-100 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-emerald-500" />
              <span className="text-[10px] font-black text-slate-800 uppercase tracking-widest">任务执行看板</span>
            </div>
            <div className="flex items-center gap-1.5 bg-emerald-50 px-3 py-1 rounded-full">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              <span className="text-[10px] font-black text-emerald-700">{taskStats.completionRate}% 完成率</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="bg-slate-50 p-4 rounded-3xl text-center flex flex-col items-center">
              <div className="bg-white w-8 h-8 rounded-xl flex items-center justify-center shadow-sm mb-3 text-emerald-500">
                <Inbox className="w-4 h-4" />
              </div>
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-tighter mb-1">我的任务</p>
              <p className="text-xl font-black text-slate-800 leading-none">{taskStats.myTasks}</p>
            </div>

            <div className="bg-slate-50 p-4 rounded-3xl text-center flex flex-col items-center">
              <div className="bg-white w-8 h-8 rounded-xl flex items-center justify-center shadow-sm mb-3 text-blue-500">
                <Send className="w-4 h-4" />
              </div>
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-tighter mb-1">给别人的</p>
              <p className="text-xl font-black text-slate-800 leading-none">{taskStats.sentToOthers}</p>
            </div>

            <div className="bg-slate-50 p-4 rounded-3xl text-center flex flex-col items-center">
              <div className="bg-white w-8 h-8 rounded-xl flex items-center justify-center shadow-sm mb-3 text-indigo-500">
                <LayoutGrid className="w-4 h-4" />
              </div>
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-tighter mb-1">收到的</p>
              <p className="text-xl font-black text-slate-800 leading-none">{taskStats.receivedFromOthers}</p>
            </div>
          </div>

          {taskStats.lastDone && (
            <div className="mt-6 flex items-center gap-3 bg-slate-50/50 p-3 rounded-2xl border border-slate-50">
              <Sparkles className="w-3.5 h-3.5 text-yellow-500" />
              <p className="text-[10px] font-bold text-slate-500">
                最近完成: <span className="text-slate-800">“{taskStats.lastDone.content}”</span>
              </p>
            </div>
          )}

          {/* 历史任务入口 */}
          <button
            onClick={() => setShowHistoryTasks(true)}
            className="mt-4 w-full flex items-center justify-between p-4 bg-slate-50 rounded-2xl hover:bg-slate-100 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="bg-amber-100 p-2 rounded-xl text-amber-600">
                <History className="w-4 h-4" />
              </div>
              <div className="text-left">
                <p className="text-xs font-black text-slate-700">历史任务</p>
                <p className="text-[10px] text-slate-400">已完成 {taskStats.completedTasks.length} 项</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-300" />
          </button>
        </div>
      </section>

      {/* 设置列表结构 */}
      <section className="mx-2 space-y-4">
        <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-4">Preferences & System</h4>

        <div className="bg-white rounded-[32px] border border-slate-100 shadow-sm overflow-hidden divide-y divide-slate-50">

          <div className="flex flex-col">
            <button
              onClick={() => setIsRingtoneListOpen(!isRingtoneListOpen)}
              className="p-5 flex items-center justify-between hover:bg-slate-50/50 transition-colors"
            >
              <div className="flex items-center gap-4 text-sm font-bold text-slate-700">
                <div className="bg-purple-50 p-2.5 rounded-xl text-purple-500 flex items-center justify-center shrink-0 w-[44px] h-[44px]">
                  <Music className="w-5 h-5" />
                </div>
                <div className="flex flex-col items-start leading-tight">
                  <span className="block">任务提醒铃声</span>
                  <span className="text-[10px] text-slate-400 font-medium mt-0.5">当前已选：{myProfile.ringtone?.name || '默认'}</span>
                </div>
              </div>
              <ChevronDown className={`w-5 h-5 text-slate-300 transition-transform ${isRingtoneListOpen ? 'rotate-180' : ''}`} />
            </button>

            {isRingtoneListOpen && (
              <div className="px-5 pb-5 pt-2 animate-in slide-in-from-top-2 space-y-2">
                {defaultRingtones.map((rt) => (
                  <div
                    key={rt.url}
                    onClick={async () => {
                      setMyProfile(prev => ({ ...prev, ringtone: rt }));
                      // 同步到后端
                      try {
                        await userApi.updateMe({ ringtone: rt });
                      } catch (error) {
                        console.error('铃声更新失败:', error);
                      }
                    }}
                    className={`flex items-center justify-between p-3 rounded-2xl border-2 cursor-pointer transition-all ${myProfile.ringtone?.url === rt.url ? 'bg-emerald-50 border-emerald-500' : 'bg-slate-50 border-transparent hover:border-slate-100'}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-1.5 rounded-lg ${myProfile.ringtone?.url === rt.url ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-400'}`}>
                        {myProfile.ringtone?.url === rt.url ? <Check className="w-3.5 h-3.5" /> : <Music className="w-3.5 h-3.5" />}
                      </div>
                      <span className={`text-xs font-black ${myProfile.ringtone?.url === rt.url ? 'text-emerald-700' : 'text-slate-500'}`}>{rt.name}</span>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); playPreview(rt.url); }}
                      className={`p-2 bg-white rounded-xl shadow-sm transition-colors ${playingUrl === rt.url ? 'text-rose-500' : 'text-slate-400 hover:text-emerald-500'}`}
                    >
                      {playingUrl === rt.url ? <StopCircle className="w-4 h-4" /> : <PlayCircle className="w-4 h-4" />}
                    </button>
                  </div>
                ))}

                <div
                  onClick={() => ringtoneInputRef.current?.click()}
                  className={`flex items-center justify-between p-3 rounded-2xl border-2 border-dashed cursor-pointer transition-all ${myProfile.ringtone?.type === 'custom' ? 'bg-indigo-50 border-indigo-400' : 'bg-slate-50 border-slate-200 hover:border-slate-300'}`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-1.5 rounded-lg ${myProfile.ringtone?.type === 'custom' ? 'bg-indigo-500 text-white' : 'bg-slate-200 text-slate-400'}`}>
                      <Upload className="w-3.5 h-3.5" />
                    </div>
                    <span className={`text-xs font-black ${myProfile.ringtone?.type === 'custom' ? 'text-indigo-700' : 'text-slate-500'}`}>
                      {myProfile.ringtone?.type === 'custom' ? myProfile.ringtone.name : '上传本地铃声'}
                    </span>
                  </div>
                  {myProfile.ringtone?.type === 'custom' && (
                    <button
                      onClick={(e) => { e.stopPropagation(); playPreview(myProfile.ringtone!.url); }}
                      className="p-2 bg-white rounded-xl shadow-sm text-indigo-400"
                    >
                      <PlayCircle className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="p-5 flex items-center justify-between">
            <div className="flex items-center gap-4 text-sm font-bold text-slate-700">
              <div className="bg-blue-50 p-2.5 rounded-xl text-blue-500 flex items-center justify-center shrink-0 w-[44px] h-[44px]">
                <BellRing className="w-5 h-5" />
              </div>
              <span className="leading-none">允许任务提醒</span>
            </div>
            <button
              onClick={() => setIsNotificationsEnabled(!isNotificationsEnabled)}
              className={`w-14 h-7 rounded-full relative transition-all shadow-inner ${isNotificationsEnabled ? 'bg-emerald-500' : 'bg-slate-200'}`}
            >
              <div className={`absolute top-1 w-5 h-5 bg-white rounded-full shadow-md transition-all ${isNotificationsEnabled ? 'right-1' : 'left-1'}`}></div>
            </button>
          </div>

          <button onClick={() => setShowLogoutConfirm(true)} className="w-full p-5 flex items-center justify-between text-sm font-bold text-rose-500 hover:bg-rose-50/50 transition-colors">
            <div className="flex items-center gap-4">
              <div className="bg-rose-50 p-2.5 rounded-xl text-rose-500 flex items-center justify-center shrink-0 w-[44px] h-[44px]">
                <LogOutIcon className="w-5 h-5" />
              </div>
              <span className="leading-none">退出当前登录</span>
            </div>
            <ChevronRight className="w-5 h-5 opacity-30" />
          </button>
        </div>
      </section>

      <footer className="text-center space-y-1 pb-10">
        <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">GanLeMe v2.0</p>
        <p className="text-[9px] font-bold text-slate-200 uppercase tracking-wider italic">POWERED BY DOIT PRO</p>
      </footer>

      {/* 历史任务弹窗 */}
      {showHistoryTasks && (
        <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-t-[36px] sm:rounded-[36px] w-full max-w-lg max-h-[80vh] shadow-2xl animate-in slide-in-from-bottom-10 flex flex-col">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-amber-100 p-2 rounded-xl text-amber-600">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-800">历史任务</h3>
                  <p className="text-[10px] text-slate-400">共 {taskStats.completedTasks.length} 项已完成</p>
                </div>
              </div>
              <button
                onClick={() => setShowHistoryTasks(false)}
                className="p-2 hover:bg-slate-100 rounded-xl transition-colors"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {taskStats.completedTasks.length === 0 ? (
                <div className="py-12 text-center">
                  <CheckCircle2 className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                  <p className="text-slate-400 font-bold text-sm">暂无已完成的任务</p>
                </div>
              ) : (
                taskStats.completedTasks.map(task => {
                  const isSentByMe = task.senderId === myProfile.id;
                  const isReceivedByMe = task.receiverIds?.includes(myProfile.id);
                  const isOnlyMe = isSentByMe && isReceivedByMe && task.receiverIds?.length === 1;

                  // 状态判断
                  const status = task.status || (task.isCompleted ? 'completed' : 'pending');
                  const isVerified = status === 'verified';
                  const isRejected = status === 'rejected';

                  // 显示接收者名称
                  // const receiverDisplay = task.receiverIds && task.receiverIds.length > 0
                  //    ? (isSentByMe ? "已发给好友" : "发给好友")
                  //    : "自己"; // This variable was not used in the new rendering, so it's commented out.

                  return (
                    <div key={task.id} className={`p-4 rounded-2xl border flex items-center gap-3 ${isRejected ? 'bg-rose-50 border-rose-100' :
                      isVerified ? 'bg-emerald-50 border-emerald-100' : 'bg-slate-50 border-slate-100'
                      }`}>
                      <div className="shrink-0">
                        {isRejected ? <XCircle className="w-5 h-5 text-rose-500" /> :
                          isVerified ? <ShieldCheck className="w-5 h-5 text-emerald-500" /> :
                            <CheckCircle2 className="w-5 h-5 text-slate-400" />}
                      </div>
                      <div className="flex-grow min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          {isOnlyMe ? (
                            <span className="flex items-center gap-1 text-[9px] font-black text-emerald-600 bg-emerald-100/50 px-2 py-0.5 rounded-md">
                              自己
                            </span>
                          ) : isSentByMe ? (
                            <span className="flex items-center gap-1 text-[9px] font-black text-blue-600 bg-blue-100/50 px-2 py-0.5 rounded-md">
                              发给他人
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-[9px] font-black text-indigo-600 bg-indigo-100/50 px-2 py-0.5 rounded-md">
                              来自 {task.senderName}
                            </span>
                          )}

                          {isVerified && <span className="bg-emerald-100 text-emerald-700 text-[10px] px-1 rounded">已归档</span>}
                          {isRejected && <span className="bg-rose-100 text-rose-700 text-[10px] px-1 rounded">已拒绝</span>}

                          <span className={`text-sm font-bold truncate ${isRejected ? 'text-rose-400 line-through' : 'text-slate-600 line-through'}`}>
                            {task.content}
                          </span>
                        </div>

                        {isRejected && task.rejectedReason && (
                          <p className="text-xs text-rose-500 mb-1">理由: {task.rejectedReason}</p>
                        )}

                        <p className="text-xs text-slate-400 flex items-center gap-1">
                          <Check className="w-3 h-3" /> 完成于 {new Date(task.createdAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-4 border-t border-slate-100">
              <button
                onClick={() => setShowHistoryTasks(false)}
                className="w-full py-3 text-slate-500 font-black text-sm"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfileView;
