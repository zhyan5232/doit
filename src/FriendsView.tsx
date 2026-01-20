
import React, { useState } from 'react';
import {
  Users, UserPlus, Search, X, Check as CheckIcon,
  Sparkles, UserCircle2, UserPen, Trash2, Bell
} from 'lucide-react';
import { Friend, FriendRequest, UserProfile } from './types';

interface FriendsViewProps {
  friends: Friend[];
  friendRequests: FriendRequest[];
  myProfile: UserProfile;
  friendIdInput: string;
  setFriendIdInput: (val: string) => void;
  sendFriendRequest: () => void;
  acceptRequest: (req: FriendRequest) => void;
  rejectRequest: (id: string) => void;
  searchFriendQuery: string;
  setSearchFriendQuery: (val: string) => void;
  setEditingRemarkFriend: (f: Friend) => void;
  setDeletingFriendId: (id: string) => void;
}

const FriendsView: React.FC<FriendsViewProps> = (props) => {
  const {
    friends, friendRequests, myProfile, friendIdInput, setFriendIdInput,
    sendFriendRequest, acceptRequest, rejectRequest, searchFriendQuery,
    setSearchFriendQuery, setEditingRemarkFriend, setDeletingFriendId
  } = props;

  const [showRequestsPanel, setShowRequestsPanel] = useState(false);

  // 头像背景色生成
  const getAvatarBg = (id: string) => {
    const colors = ['bg-indigo-500', 'bg-purple-500', 'bg-blue-500', 'bg-pink-500', 'bg-emerald-500'];
    const index = id.charCodeAt(0) % colors.length;
    return colors[index];
  };

  const filteredFriends = friends.filter(f =>
    (f.remark || f.nickname).toLowerCase().includes(searchFriendQuery.toLowerCase()) ||
    f.id.toLowerCase().includes(searchFriendQuery.toLowerCase())
  );

  const pendingRequests = friendRequests.filter(r => r.status === 'incoming');

  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 duration-500 py-8 px-2 space-y-6 pb-32">
      {/* 头部标题区 */}
      <header className="flex items-end justify-between px-2">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tighter">好友网络</h2>
          <p className="text-indigo-500 font-black text-[10px] uppercase tracking-[0.2em] mt-1">Social Infrastructure</p>
        </div>
        <div className="bg-indigo-50 px-3 py-1 rounded-full flex items-center gap-2">
          <Users className="w-3.5 h-3.5 text-indigo-600" />
          <span className="text-xs font-black text-indigo-700">{friends.length}</span>
        </div>
      </header>

      {/* 添加好友区 - 置顶突出设计 */}
      <section className="bg-gradient-to-br from-indigo-500 via-indigo-600 to-purple-600 p-6 rounded-[32px] shadow-xl shadow-indigo-200/50">
        <div className="flex items-center gap-3 mb-4">
          <div className="bg-white/20 p-2.5 rounded-xl">
            <UserPlus className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="text-white font-black text-lg">添加好友</h3>
            <p className="text-indigo-200 text-[10px] font-bold">输入好友 ID 发送申请</p>
          </div>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={friendIdInput}
            onChange={e => setFriendIdInput(e.target.value.toUpperCase())}
            placeholder="输入好友 ID..."
            className="flex-grow bg-white/10 backdrop-blur-sm px-4 py-3.5 rounded-2xl font-black text-sm text-white placeholder-indigo-200/70 outline-none border-2 border-transparent focus:border-white/30 transition-all"
          />
          <button
            onClick={sendFriendRequest}
            className="bg-white text-indigo-600 px-6 py-3.5 rounded-2xl font-black text-sm active:scale-95 transition-all shadow-lg hover:shadow-xl"
          >
            发送
          </button>
        </div>
      </section>

      {/* 好友列表区 - 搜索框嵌入 */}
      <section className="bg-white rounded-[32px] border border-slate-100 shadow-sm overflow-hidden">
        {/* 搜索框 */}
        <div className="p-4 border-b border-slate-50">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
            <input
              type="text"
              value={searchFriendQuery}
              onChange={e => setSearchFriendQuery(e.target.value)}
              placeholder="搜索好友..."
              className="w-full pl-11 pr-4 py-3 bg-slate-50 rounded-xl font-bold text-sm text-slate-700 outline-none focus:bg-slate-100 transition-colors"
            />
          </div>
        </div>

        {/* 好友列表 */}
        <div className="divide-y divide-slate-50">
          {friends.length === 0 ? (
            <div className="py-16 px-6 text-center flex flex-col items-center">
              <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                <Users className="w-8 h-8 text-slate-200" />
              </div>
              <p className="text-slate-400 font-black text-base mb-1">还没有好友</p>
              <p className="text-slate-300 font-bold text-xs">在上方添加你的第一个好友吧</p>
            </div>
          ) : filteredFriends.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-slate-400 font-bold text-sm">没有找到匹配的好友</p>
            </div>
          ) : (
            filteredFriends.map(f => (
              <div
                key={f.id}
                className="p-4 flex items-center justify-between hover:bg-slate-50/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className={`w-12 h-12 ${getAvatarBg(f.id)} text-white rounded-2xl flex items-center justify-center font-black text-lg shadow-sm`}>
                    {f.nickname.charAt(0)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-black text-slate-800 text-base">
                        {f.remark || f.nickname}
                      </p>
                      {f.remark && (
                        <span className="text-[9px] font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                          {f.nickname}
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-300 font-bold flex items-center gap-1 mt-0.5">
                      <UserCircle2 className="w-3 h-3" />
                      {f.id}
                    </p>
                  </div>
                </div>

                <div className="flex gap-1.5">
                  <button
                    onClick={() => setEditingRemarkFriend(f)}
                    className="w-9 h-9 bg-slate-50 text-slate-400 rounded-xl flex items-center justify-center hover:bg-indigo-50 hover:text-indigo-600 active:scale-90 transition-all"
                  >
                    <UserPen className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeletingFriendId(f.id)}
                    className="w-9 h-9 bg-slate-50 text-slate-400 rounded-xl flex items-center justify-center hover:bg-rose-50 hover:text-rose-500 active:scale-90 transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* 待处理申请悬浮提示 */}
      {pendingRequests.length > 0 && !showRequestsPanel && (
        <button
          onClick={() => setShowRequestsPanel(true)}
          className="fixed bottom-[100px] left-1/2 -translate-x-1/2 bg-rose-500 text-white px-6 py-3 rounded-full shadow-xl shadow-rose-200 flex items-center gap-3 animate-bounce hover:animate-none active:scale-95 transition-all z-50"
        >
          <Bell className="w-5 h-5" />
          <span className="font-black text-sm">{pendingRequests.length} 人想加你为好友</span>
        </button>
      )}

      {/* 待处理申请弹窗 */}
      {showRequestsPanel && (
        <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-t-[36px] sm:rounded-[36px] w-full max-w-lg shadow-2xl animate-in slide-in-from-bottom-10">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-rose-100 p-2.5 rounded-xl text-rose-500">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-800">好友申请</h3>
                  <p className="text-[10px] text-slate-400">{pendingRequests.length} 条待处理</p>
                </div>
              </div>
              <button
                onClick={() => setShowRequestsPanel(false)}
                className="p-2 hover:bg-slate-100 rounded-xl transition-colors"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="p-4 space-y-3 max-h-[50vh] overflow-y-auto">
              {pendingRequests.map(req => (
                <div key={req.id} className="bg-slate-50 p-4 rounded-2xl flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 ${getAvatarBg(req.fromId)} text-white rounded-2xl flex items-center justify-center font-black`}>
                      {req.fromNickname.charAt(0)}
                    </div>
                    <div>
                      <p className="font-black text-slate-800">{req.fromNickname}</p>
                      <p className="text-[10px] text-slate-400">想添加你为好友</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => { acceptRequest(req); setShowRequestsPanel(pendingRequests.length > 1); }}
                      className="w-10 h-10 bg-emerald-500 text-white rounded-xl flex items-center justify-center hover:scale-110 active:scale-95 transition-all shadow-sm"
                    >
                      <CheckIcon className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => { rejectRequest(req.id); setShowRequestsPanel(pendingRequests.length > 1); }}
                      className="w-10 h-10 bg-slate-200 text-slate-500 rounded-xl flex items-center justify-center hover:scale-110 active:scale-95 transition-all"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 border-t border-slate-100">
              <button
                onClick={() => setShowRequestsPanel(false)}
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

export default FriendsView;
