
import React, { useState, useEffect, useRef } from 'react';
import { Home, Users, User as UserIcon, X, Check as CheckIcon, AlertTriangle, LogOut as LogOutIcon, BellRing, Search, UserPen, Trash2, CheckCircle2, Info, Loader2 } from 'lucide-react';
import { Task, UserProfile, Friend, FriendRequest } from './types';
import { parseTaskFromNaturalLanguage } from './qwenService';
import { authApi, userApi, taskApi, friendApi, setToken, clearToken, FriendData, FriendRequestData, TaskData } from './apiService';
import HomeView from './HomeView';
import FriendsView from './FriendsView';
import ProfileView from './ProfileView';
import AuthView from './AuthView';

declare global {
  interface Window {
    webkitSpeechRecognition: any;
    SpeechRecognition: any;
  }
}

const generateId = (length = 6) => Math.random().toString(36).substring(2, 2 + length).toUpperCase();

const toLocalISO = (isoString: string) => {
  if (!isoString) return "";
  const date = new Date(isoString);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

const formatTaskTime = (isoString: string) => {
  try {
    const date = new Date(isoString);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    if (isToday) return `今天 ${timeStr}`;
    return `${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')} ${timeStr}`;
  } catch (e) { return '时间未知'; }
};

const DEFAULT_RINGTONES = [
  { name: '清脆提示', url: 'tone:800:0.3:sine', type: 'default' as const },
  { name: '双音叮咚', url: 'tone:600:0.2:sine|800:0.2:sine', type: 'default' as const },
  { name: '柔和铃声', url: 'tone:440:0.4:triangle', type: 'default' as const }
];

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'home' | 'friends' | 'profile'>('home');
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [isLoggedIn, setIsLoggedIn] = useState(() => {
    const token = localStorage.getItem('ganleme_token');
    return !!token;
  });

  const [accounts, setAccounts] = useState<UserProfile[]>(() => {
    const saved = localStorage.getItem('ganleme_accounts');
    return saved ? JSON.parse(saved) : [];
  });

  const [myProfile, setMyProfile] = useState<UserProfile>(() => {
    const saved = localStorage.getItem('ganleme_user');
    return saved ? JSON.parse(saved) : {
      id: "",
      nickname: "",
      ringtone: DEFAULT_RINGTONES[0]
    };
  });

  const [friends, setFriends] = useState<Friend[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);

  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [inputMessage, setInputMessage] = useState('');
  const [targetMode, setTargetMode] = useState<'me' | 'friends'>('me');
  const [selectedFriendIds, setSelectedFriendIds] = useState<string[]>([]);
  const [selectingCategoryTask, setSelectingCategoryTask] = useState<Task | null>(null);
  const [activeReminder, setActiveReminder] = useState<Task | null>(null);

  const [showFriendPicker, setShowFriendPicker] = useState(false);
  const [friendPickerSearch, setFriendPickerSearch] = useState('');
  const [friendIdInput, setFriendIdInput] = useState('');
  const [searchFriendQuery, setSearchFriendQuery] = useState('');
  const [isEditingMyName, setIsEditingMyName] = useState(false);
  const [tempNickname, setTempNickname] = useState(myProfile.nickname);

  const [editingRemarkFriend, setEditingRemarkFriend] = useState<Friend | null>(null);
  const [newRemark, setNewRemark] = useState('');
  const [deletingFriendId, setDeletingFriendId] = useState<string | null>(null);

  const [isNotificationsEnabled, setIsNotificationsEnabled] = useState(true);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // 用于追踪已删除但后台还没同步的任务 ID，防止"诈尸"
  const pendingDeletedTaskIds = useRef(new Set<string>());

  const recognitionRef = useRef<any>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Math.random().toString(36);
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 2500);
  };

  // NOTE: 页面加载时从后端获取数据
  useEffect(() => {
    const loadData = async () => {
      if (!isLoggedIn) {
        setIsLoading(false);
        return;
      }

      try {
        // 获取用户信息
        const user = await userApi.getMe();
        setMyProfile({
          id: user.user_code,
          nickname: user.nickname,
          contact: user.contact,
          avatar: user.avatar,
          ringtone: user.ringtone || DEFAULT_RINGTONES[0]
        });
        localStorage.setItem('ganleme_user', JSON.stringify({
          id: user.user_code,
          nickname: user.nickname,
          contact: user.contact,
          avatar: user.avatar,
          ringtone: user.ringtone || DEFAULT_RINGTONES[0]
        }));

        // 获取任务列表
        const taskRes = await taskApi.getList();
        setTasks(taskRes.tasks.map((t: TaskData) => ({
          id: t.id,
          content: t.content,
          reminderTime: t.reminder_time,
          isCompleted: t.is_completed,
          isNotified: t.is_notified,
          category: t.category,
          createdAt: t.created_at,
          isRecurringHourly: t.is_recurring_hourly,
          senderId: t.sender_id,
          senderName: t.sender_name,
          receiverIds: t.receiver_ids,
          status: t.status as any, // 临时使用 any 或 TaskStatus，避免导入问题
          rejectedReason: t.rejected_reason
        })));

        // 获取好友列表
        const friendRes = await friendApi.getList();
        setFriends(friendRes.friends.map((f: FriendData) => ({
          id: f.user_code,
          nickname: f.nickname,
          remark: f.remark,
          status: 'accepted' as const,
          friendshipId: f.id  // 保存 friendship ID 用于删除/修改
        })));

        // 获取好友申请列表
        const reqRes = await friendApi.getRequests();
        setFriendRequests(reqRes.requests.map((r: FriendRequestData) => ({
          id: r.id,
          fromId: r.from_id,
          fromNickname: r.from_nickname,
          timestamp: r.created_at,
          status: r.direction
        })));

      } catch (error) {
        console.error('加载数据失败:', error);
        // Token 可能过期，清除登录状态
        if ((error as Error).message.includes('401') || (error as Error).message.includes('认证')) {
          clearToken();
          setIsLoggedIn(false);
        }
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [isLoggedIn]);

  // NOTE: 保存用户信息到本地（用于离线缓存）
  useEffect(() => {
    if (isLoggedIn && myProfile.id) {
      localStorage.setItem('ganleme_user', JSON.stringify(myProfile));
    }
  }, [myProfile, isLoggedIn]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (!isNotificationsEnabled || !isLoggedIn) return;
      const now = new Date();
      setTasks(prev => {
        let changed = false;
        const updated = prev.map(t => {
          if (t.isCompleted || (t.status === 'rejected') || !t.receiverIds?.includes(myProfile.id) || t.isNotified) return t;
          if (now >= new Date(t.reminderTime)) {
            setActiveReminder(t);
            if (myProfile.ringtone?.url) {
              const url = myProfile.ringtone.url;
              // 检查是否是本地生成的音效
              if (url.startsWith('tone:')) {
                const parts = url.replace('tone:', '').split('|');
                let delay = 0;
                parts.forEach(part => {
                  const [freq, dur, type] = part.split(':');
                  setTimeout(() => {
                    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
                    const oscillator = audioContext.createOscillator();
                    const gainNode = audioContext.createGain();
                    oscillator.connect(gainNode);
                    gainNode.connect(audioContext.destination);
                    oscillator.frequency.value = parseInt(freq);
                    oscillator.type = type as OscillatorType;
                    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
                    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + parseFloat(dur));
                    oscillator.start(audioContext.currentTime);
                    oscillator.stop(audioContext.currentTime + parseFloat(dur));
                  }, delay * 1000);
                  delay += parseFloat(dur);
                });
              } else {
                const audio = new Audio(url);
                audio.play().catch(e => console.warn("音频播放失败", e));
              }
            }
            changed = true;

            // 关键修复：同步通知状态到后端，防止轮询覆盖导致重复提醒
            taskApi.update(t.id, { is_notified: true }).catch(err => console.error("通知状态同步失败", err));

            return { ...t, isNotified: true };
          }
          return t;
        });
        return changed ? updated : prev;
      });
    }, 2000);
    return () => clearInterval(interval);
  }, [myProfile.id, isNotificationsEnabled, myProfile.ringtone, isLoggedIn]);

  // NOTE: 数据实时同步轮询 (每3秒)
  // 解决问题：
  // 1. 好友修改信息后不更新
  // 2. 收到新任务需要手动刷新
  // 3. 好友申请不及时显示
  useEffect(() => {
    if (!isLoggedIn) return;

    const syncData = async () => {
      try {
        const [friendRes, reqRes, taskRes] = await Promise.all([
          friendApi.getList(),
          friendApi.getRequests(),
          taskApi.getList()
        ]);

        // 智能更新任务列表
        setTasks(prevTasks => {
          const prevMap = new Map<string, Task>(prevTasks.map(t => [t.id, t]));

          return taskRes.tasks
            .filter((t: TaskData) => !pendingDeletedTaskIds.current.has(t.id)) // 过滤掉本地已删除的
            .map((t: TaskData) => {
              const prev = prevMap.get(t.id);
              return {
                id: t.id,
                content: t.content,
                reminderTime: t.reminder_time,
                // 如果本地已标记完成（乐观更新），优先使用本地状态，防止轮询覆盖
                isCompleted: (prev?.isCompleted && !t.is_completed) ? true : t.is_completed,
                // 关键修复：合并本地 isNotified 状态，防止轮询回滚导致重复提醒
                isNotified: (prev?.isNotified || t.is_notified),
                category: t.category,
                createdAt: t.created_at,
                isRecurringHourly: t.is_recurring_hourly,
                senderId: t.sender_id,
                senderName: t.sender_name,
                receiverIds: t.receiver_ids,
                status: t.status as any,
                rejectedReason: t.rejected_reason
              };
            });
        });

        // 更新好友列表 (保留本地的 friendshipId)
        setFriends(friendRes.friends.map((f: FriendData) => ({
          id: f.user_code,
          nickname: f.nickname,
          remark: f.remark,
          status: 'accepted' as const,
          friendshipId: f.id
        })));

        // 更新申请列表
        setFriendRequests(reqRes.requests.map((r: FriendRequestData) => ({
          id: r.id,
          fromId: r.from_id,
          fromNickname: r.from_nickname,
          timestamp: r.created_at,
          status: r.direction
        })));

      } catch (error) {
        // 静默失败，不打扰用户
        console.warn('后台同步失败:', error);
      }
    };

    // 首次加载后 3秒 开始轮询
    const interval = setInterval(syncData, 3000);
    return () => clearInterval(interval);
  }, [isLoggedIn]);

  // NOTE: 登录处理 - 调用后端 API
  const handleLogin = async (account: string, pass: string) => {
    try {
      const res = await authApi.login(account, pass);
      setToken(res.access_token);
      setMyProfile({
        id: res.user.user_code,
        nickname: res.user.nickname,
        contact: res.user.contact,
        avatar: res.user.avatar,
        ringtone: res.user.ringtone || DEFAULT_RINGTONES[0]
      });
      setIsLoggedIn(true);
      showToast(`欢迎回来, ${res.user.nickname}`);
    } catch (error) {
      showToast((error as Error).message || '登录失败', 'error');
    }
  };

  // NOTE: 注册处理 - 调用后端 API
  const handleRegister = async (data: { nickname: string; contact: string; password: string }) => {
    try {
      const res = await authApi.register(data.nickname, data.contact, data.password);
      setToken(res.access_token);
      setMyProfile({
        id: res.user.user_code,
        nickname: res.user.nickname,
        contact: res.user.contact,
        avatar: res.user.avatar,
        ringtone: res.user.ringtone || DEFAULT_RINGTONES[0]
      });
      setIsLoggedIn(true);
      showToast("注册成功！");
    } catch (error) {
      showToast((error as Error).message || '注册失败', 'error');
    }
  };

  const processTask = async (text: string) => {
    if (!text.trim()) return;
    if (targetMode === 'friends' && selectedFriendIds.length === 0) {
      if (friends.length === 0) {
        showToast("请先添加好友", "info");
        setTargetMode('me');
        return;
      }
      setShowFriendPicker(true);
      return;
    }
    setIsProcessing(true);
    try {
      const parsed = await parseTaskFromNaturalLanguage(text);
      setSelectingCategoryTask({
        id: generateId(12),
        content: parsed.task,
        reminderTime: parsed.time,
        isCompleted: false,
        isNotified: false,
        createdAt: new Date().toISOString(),
        category: parsed.category,
        senderId: myProfile.id,
        senderName: myProfile.nickname,
        receiverIds: targetMode === 'me' ? [myProfile.id] : [...selectedFriendIds]
      });
      setInputMessage('');
    } catch (e) { showToast('AI 解析失败，请重试', 'error'); }
    finally { setIsProcessing(false); }
  };

  const handleVoiceInput = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return showToast('当前浏览器不支持语音识别', 'error');
    if (isListening) { recognitionRef.current?.stop(); return; }
    recognitionRef.current = new SR();
    recognitionRef.current.lang = 'zh-CN';
    recognitionRef.current.onstart = () => setIsListening(true);
    recognitionRef.current.onend = () => setIsListening(false);
    recognitionRef.current.onresult = (e: any) => {
      const t = e.results[0][0].transcript;
      setInputMessage(t);
      processTask(t);
    };
    recognitionRef.current.start();
  };

  // NOTE: 加载中状态
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#fcfdfe]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
          <p className="text-slate-400 font-bold text-sm">加载中...</p>
        </div>
      </div>
    );
  }

  if (!isLoggedIn) {
    return <AuthView onLogin={handleLogin} onRegister={handleRegister} />;
  }

  return (
    <div className="max-w-2xl mx-auto min-h-screen bg-[#fcfdfe] relative shadow-2xl sm:shadow-none overflow-x-hidden">
      <div className="px-4 pb-20">
        {activeTab === 'home' && (
          <HomeView
            tasks={tasks} setTasks={setTasks} myProfile={myProfile} friends={friends}
            processTask={processTask} isProcessing={isProcessing} isListening={isListening}
            handleVoiceInput={handleVoiceInput} inputMessage={inputMessage} setInputMessage={setInputMessage}
            targetMode={targetMode} setTargetMode={setTargetMode} selectedFriendIds={selectedFriendIds}
            setShowFriendPicker={setShowFriendPicker} selectingCategoryTask={selectingCategoryTask}
            setSelectingCategoryTask={setSelectingCategoryTask}

            // 任务删除处理器 (乐观更新)
            onDeleteTask={async (taskId) => {
              // 1. 立即加入黑名单
              pendingDeletedTaskIds.current.add(taskId);
              // 2. 立即更新 UI
              const originalTasks = [...tasks];
              setTasks(prev => prev.filter(t => t.id !== taskId));

              try {
                // 3. 后台异步删除
                await taskApi.delete(taskId);
              } catch (error) {
                console.error('任务删除失败:', error);
                showToast("删除失败，正在恢复...", "error");
                // 失败回滚
                pendingDeletedTaskIds.current.delete(taskId);
                setTasks(originalTasks);
              }
            }}

            confirmTask={async (cat) => {
              if (selectingCategoryTask) {
                // 检查是否是编辑现有任务（任务已在列表中）
                const isExistingTask = tasks.some(t => t.id === selectingCategoryTask.id);

                try {
                  if (isExistingTask) {
                    // 更新现有任务
                    setSelectingCategoryTask(null); // 立即关闭弹窗
                    showToast("任务更新中...");

                    // 乐观更新 UI
                    setTasks(prev => prev.map(t =>
                      t.id === selectingCategoryTask.id
                        ? { ...t, content: selectingCategoryTask.content, reminderTime: selectingCategoryTask.reminderTime, category: cat }
                        : t
                    ));

                    // 后台异步更新
                    await taskApi.update(selectingCategoryTask.id, {
                      content: selectingCategoryTask.content,
                      reminder_time: selectingCategoryTask.reminderTime,
                      category: cat
                    });
                    showToast("任务已更新");
                  } else {
                    // 创建新任务 - 乐观更新
                    setSelectingCategoryTask(null); // 立即关闭弹窗
                    setSelectedFriendIds([]);
                    setTargetMode('me');

                    const newTaskData = {
                      id: selectingCategoryTask.id, // 使用前端生成的 ID
                      content: selectingCategoryTask.content,
                      reminderTime: selectingCategoryTask.reminderTime,
                      isCompleted: false,
                      isNotified: false,
                      category: cat,
                      createdAt: new Date().toISOString(),
                      isRecurringHourly: false,
                      senderId: myProfile.id,
                      senderName: myProfile.nickname,
                      receiverIds: targetMode === 'me' ? [myProfile.id] : [...selectedFriendIds]
                    };

                    // 立即显示
                    setTasks(prev => [newTaskData as Task, ...prev]);
                    showToast(targetMode === 'me' ? "任务已创建" : `已发送给 ${selectedFriendIds.length} 位好友`);

                    // 后台异步创建
                    taskApi.create({
                      id: newTaskData.id, // 传递 ID
                      content: newTaskData.content,
                      reminder_time: newTaskData.reminderTime,
                      category: cat,
                      receiver_ids: newTaskData.receiverIds
                    }).catch(error => {
                      // 失败处理
                      console.error('任务创建失败', error);
                      showToast('任务同步失败', 'error');
                      setTasks(prev => prev.filter(t => t.id !== newTaskData.id));
                    });
                  }
                } catch (error) {
                  // 仅处理同步 edit 时的 catch，create 已经在 catch 中处理
                  if (isExistingTask) {
                    showToast((error as Error).message || '任务操作失败', 'error');
                  }
                }
              }
            }}
            formatTaskTime={formatTaskTime} toLocalISO={toLocalISO}
          />
        )}

        {activeTab === 'friends' && (
          <FriendsView
            friends={friends} friendRequests={friendRequests} myProfile={myProfile}
            friendIdInput={friendIdInput} setFriendIdInput={setFriendIdInput}
            sendFriendRequest={async () => {
              const id = friendIdInput.trim().toUpperCase();
              if (!id) return;
              try {
                const res = await friendApi.sendRequest(id);
                showToast(res.message);
                // 重新加载好友申请列表
                const reqRes = await friendApi.getRequests();
                setFriendRequests(reqRes.requests.map((r: FriendRequestData) => ({
                  id: r.id,
                  fromId: r.from_id,
                  fromNickname: r.from_nickname,
                  timestamp: r.created_at,
                  status: r.direction
                })));
              } catch (error) {
                showToast((error as Error).message || '申请失败', 'error');
              }
              setFriendIdInput('');
            }}
            acceptRequest={async (req) => {
              try {
                await friendApi.acceptRequest(req.id);
                showToast("已添加新好友");
                // 重新加载好友列表和申请列表
                const [friendRes, reqRes] = await Promise.all([
                  friendApi.getList(),
                  friendApi.getRequests()
                ]);
                setFriends(friendRes.friends.map((f: FriendData) => ({
                  id: f.user_code,
                  nickname: f.nickname,
                  remark: f.remark,
                  status: 'accepted' as const,
                  friendshipId: f.id
                })));
                setFriendRequests(reqRes.requests.map((r: FriendRequestData) => ({
                  id: r.id,
                  fromId: r.from_id,
                  fromNickname: r.from_nickname,
                  timestamp: r.created_at,
                  status: r.direction
                })));
              } catch (error) {
                showToast((error as Error).message || '操作失败', 'error');
              }
            }}
            rejectRequest={async (id) => {
              try {
                await friendApi.rejectRequest(id);
                showToast("已拒绝申请");
                setFriendRequests(prev => prev.filter(r => r.id !== id));
              } catch (error) {
                showToast((error as Error).message || '操作失败', 'error');
              }
            }}
            searchFriendQuery={searchFriendQuery} setSearchFriendQuery={setSearchFriendQuery}
            setEditingRemarkFriend={(f) => { setEditingRemarkFriend(f); setNewRemark(f.remark || ''); }}
            setDeletingFriendId={setDeletingFriendId}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            myProfile={myProfile}
            tasks={tasks}
            setMyProfile={setMyProfile}
            setIsEditingMyName={setIsEditingMyName}
            isNotificationsEnabled={isNotificationsEnabled}
            setIsNotificationsEnabled={setIsNotificationsEnabled}
            setShowLogoutConfirm={setShowLogoutConfirm}
          />
        )}
      </div>

      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-2xl bg-white/95 backdrop-blur-xl border-t border-slate-100 px-6 sm:px-10 py-4 flex justify-around items-center z-[100] rounded-t-[32px] sm:rounded-t-[40px] shadow-lg pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <button onClick={() => setActiveTab('home')} className={`flex flex-col items-center gap-1 transition-all ${activeTab === 'home' ? 'text-emerald-500 scale-110 font-black' : 'text-slate-300'}`}><Home className="w-6 h-6" /><span className="text-[9px] uppercase">首页</span></button>
        <button onClick={() => setActiveTab('friends')} className={`flex flex-col items-center gap-1 transition-all ${activeTab === 'friends' ? 'text-indigo-600 scale-110 font-black' : 'text-slate-300'}`}><Users className="w-6 h-6" /><span className="text-[9px] uppercase">好友</span></button>
        <button onClick={() => setActiveTab('profile')} className={`flex flex-col items-center gap-1 transition-all ${activeTab === 'profile' ? 'text-slate-900 scale-110 font-black' : 'text-slate-300'}`}><UserIcon className="w-6 h-6" /><span className="text-[9px] uppercase">我的</span></button>
      </nav>

      {/* Toast Container */}
      <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[1000] flex flex-col gap-2 pointer-events-none w-full max-w-[280px]">
        {toasts.map(toast => (
          <div key={toast.id} className="bg-slate-900/90 backdrop-blur-md text-white px-5 py-3 rounded-2xl flex items-center gap-3 shadow-2xl animate-in slide-in-from-bottom-5 duration-300">
            {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
            {toast.type === 'error' && <AlertTriangle className="w-4 h-4 text-rose-400" />}
            {toast.type === 'info' && <Info className="w-4 h-4 text-indigo-400" />}
            <span className="text-xs font-bold">{toast.message}</span>
          </div>
        ))}
      </div>

      {editingRemarkFriend && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center px-6 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-[32px] p-6 w-full max-w-[320px] shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200">
            <div className="w-12 h-12 bg-indigo-50 text-indigo-500 rounded-2xl flex items-center justify-center mx-auto mb-4"><UserPen className="w-6 h-6" /></div>
            <h3 className="text-lg font-black text-slate-800 text-center mb-1">修改备注</h3>
            <p className="text-slate-400 font-bold text-center text-[11px] mb-6 uppercase tracking-wider">Update Remark for {editingRemarkFriend.nickname}</p>
            <input type="text" value={newRemark} onChange={e => setNewRemark(e.target.value)} placeholder="输入备注..." className="w-full bg-slate-50 border-2 border-transparent focus:border-indigo-500 rounded-xl px-4 py-3 font-bold text-sm outline-none transition-all mb-6" />
            <div className="flex gap-2">
              <button onClick={() => setEditingRemarkFriend(null)} className="flex-1 py-3 bg-slate-50 text-slate-400 font-black rounded-xl text-xs">取消</button>
              <button onClick={() => {
                if (!editingRemarkFriend.friendshipId) {
                  showToast('好友信息不完整', 'error');
                  return;
                }
                // 乐观更新：先更新 UI，立即关闭弹窗
                const friendId = editingRemarkFriend.id;
                const friendshipId = editingRemarkFriend.friendshipId;
                const remarkToSave = newRemark;
                setFriends(prev => prev.map(f => f.id === friendId ? { ...f, remark: remarkToSave } : f));
                setEditingRemarkFriend(null);
                showToast("备注已更新");
                // 后台异步同步到服务器
                friendApi.updateRemark(friendshipId, remarkToSave).catch(error => {
                  console.error('备注同步失败:', error);
                  // 可选：同步失败时回滚（这里选择静默处理，因为用户体验更重要）
                });
              }} className="flex-1 py-3 bg-indigo-600 text-white font-black rounded-xl text-xs shadow-lg shadow-indigo-100">保存</button>
            </div>
          </div>
        </div>
      )}

      {deletingFriendId && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center px-6 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-[32px] p-6 w-full max-w-[280px] shadow-2xl text-center border border-slate-100 animate-in zoom-in-95 duration-200">
            <div className="w-12 h-12 bg-rose-50 text-rose-500 rounded-2xl flex items-center justify-center mx-auto mb-4"><Trash2 className="w-6 h-6" /></div>
            <h3 className="text-lg font-black text-slate-800 mb-1">解除好友关系？</h3>
            <p className="text-slate-400 font-bold text-[11px] mb-6">该操作不可撤销</p>
            <div className="flex flex-col gap-2">
              <button onClick={() => {
                const friend = friends.find(f => f.id === deletingFriendId);
                if (!friend?.friendshipId) {
                  showToast('好友信息不完整', 'error');
                  return;
                }

                // 乐观更新：立即移除 UI
                setFriends(prev => prev.filter(f => f.id !== deletingFriendId));
                const friendIdToDelete = deletingFriendId; // Capture for closure
                const friendshipId = friend.friendshipId;
                setDeletingFriendId(null);
                showToast("已删除好友", "info");

                // 后台异步执行
                friendApi.delete(friendshipId).catch(error => {
                  console.error('删除好友失败:', error);
                  showToast("删除同步失败，请刷新重试", "error");
                  // 可选：失败回滚逻辑，这里依赖轮询或刷新
                });
              }} className="w-full py-3 bg-rose-500 text-white font-black rounded-xl text-xs active:scale-95 transition-all shadow-lg shadow-rose-100">确认删除</button>
              <button onClick={() => setDeletingFriendId(null)} className="w-full py-3 bg-slate-50 text-slate-400 font-black rounded-xl text-xs">取消</button>
            </div>
          </div>
        </div>
      )}

      {showLogoutConfirm && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center px-6 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-[32px] p-6 w-full max-w-[280px] shadow-2xl text-center border border-slate-100 animate-in zoom-in-95 duration-200">
            <div className="w-12 h-12 bg-rose-50 text-rose-500 rounded-2xl flex items-center justify-center mx-auto mb-4"><LogOutIcon className="w-6 h-6" /></div>
            <h3 className="text-lg font-black text-slate-800 mb-1">确认退出？</h3>
            <p className="text-slate-400 font-bold text-[11px] mb-6">退出后需重新登录</p>
            <div className="flex flex-col gap-2">
              <button onClick={() => { clearToken(); setIsLoggedIn(false); setActiveTab('home'); setShowLogoutConfirm(false); showToast("已退出登录", "info"); }} className="w-full py-3 bg-rose-500 text-white font-black rounded-xl text-xs active:scale-95 transition-all">确认退出</button>
              <button onClick={() => setShowLogoutConfirm(false)} className="w-full py-3 bg-slate-50 text-slate-400 font-black rounded-xl text-xs">取消</button>
            </div>
          </div>
        </div>
      )}

      {activeReminder && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center px-6 bg-slate-900/60 backdrop-blur-2xl">
          <div className="bg-white rounded-[36px] p-8 w-full max-w-sm shadow-2xl text-center">
            <div className="bg-red-50 p-6 rounded-2xl inline-block mb-4"><BellRing className="w-10 h-10 text-red-500 animate-bounce" /></div>
            <h2 className="text-2xl font-black text-slate-800 mb-2">时间到了！</h2>
            <div className="bg-slate-50 p-4 rounded-xl mb-6 italic font-bold text-slate-700">“{activeReminder.content}”</div>
            <button onClick={() => { setTasks(prev => prev.map(t => t.id === activeReminder.id ? { ...t, isCompleted: true } : t)); setActiveReminder(null); showToast("太棒了，完成一项任务！"); }} className="w-full py-4 bg-emerald-500 text-white font-black rounded-2xl">这就去干！</button>
          </div>
        </div>
      )}

      {showFriendPicker && (
        <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-t-[36px] sm:rounded-[36px] p-6 w-full max-w-sm shadow-2xl flex flex-col max-h-[80vh] animate-in slide-in-from-bottom-5">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-black text-slate-800">发送给谁？</h2>
              <button onClick={() => setShowFriendPicker(false)} className="p-2"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="relative mb-4">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input type="text" placeholder="搜索好友..." value={friendPickerSearch} onChange={e => setFriendPickerSearch(e.target.value)} className="w-full pl-11 pr-4 py-3 bg-slate-50 rounded-2xl text-sm font-bold outline-none" />
            </div>
            <div className="flex-grow overflow-y-auto space-y-2 mb-4 no-scrollbar">
              {friends.filter(f => (f.remark || f.nickname).includes(friendPickerSearch)).map(f => {
                const isSelected = selectedFriendIds.includes(f.id);
                return (
                  <button key={f.id} onClick={() => setSelectedFriendIds(prev => isSelected ? prev.filter(i => i !== f.id) : [...prev, f.id])} className={`w-full flex items-center gap-4 p-4 rounded-2xl border-2 transition-all ${isSelected ? 'bg-blue-50 border-blue-500' : 'bg-white border-transparent hover:bg-slate-50'}`}>
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black ${isSelected ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-400'}`}>{f.nickname.charAt(0)}</div>
                    <div className="flex-grow text-left"><p className={`font-black text-sm ${isSelected ? 'text-blue-700' : 'text-slate-700'}`}>{f.remark || f.nickname}</p></div>
                    {isSelected && <CheckIcon className="w-4 h-4 text-blue-500" />}
                  </button>
                );
              })}
            </div>
            <button onClick={() => setShowFriendPicker(false)} className="w-full py-4 bg-slate-900 text-white font-black rounded-2xl shadow-xl active:scale-95 disabled:opacity-50">确认选择 ({selectedFriendIds.length})</button>
          </div>
        </div>
      )}

      {isEditingMyName && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center px-6 bg-slate-900/40 backdrop-blur-sm">
          <div className="bg-white rounded-[32px] p-6 w-full max-w-[300px] shadow-2xl">
            <h3 className="text-lg font-black text-slate-800 mb-4">更新昵称</h3>
            <input type="text" value={tempNickname} onChange={e => setTempNickname(e.target.value)} className="w-full bg-slate-50 rounded-xl px-4 py-3 font-bold outline-none mb-6 border-2 border-transparent focus:border-emerald-500 transition-all" />
            <div className="flex gap-2"><button onClick={() => setIsEditingMyName(false)} className="flex-1 py-3 bg-slate-100 text-slate-400 font-black rounded-xl">取消</button><button onClick={async () => {
              setMyProfile({ ...myProfile, nickname: tempNickname });
              setIsEditingMyName(false);
              showToast("昵称已更新");
              // 同步到后端
              try {
                await userApi.updateMe({ nickname: tempNickname });
              } catch (error) {
                console.error('昵称更新失败:', error);
              }
            }} className="flex-1 py-3 bg-emerald-600 text-white font-black rounded-xl">确定</button></div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
