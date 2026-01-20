
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'verified' | 'rejected';

export interface Task {
  id: string;
  content: string;
  reminderTime: string; // ISO String
  isCompleted: boolean;
  createdAt: string;
  isNotified: boolean;
  category: 'work' | 'personal' | 'urgent' | 'entertainment' | 'other';
  status?: TaskStatus;     // 新增：任务状态
  rejectedReason?: string; // 新增：拒绝理由
  isRecurringHourly?: boolean;
  lastNotifiedHour?: number;
  senderId?: string;       // 谁创建的任务
  senderName?: string;     // 创建者昵称
  receiverIds?: string[];  // 任务给哪些人（数组支持多人）
}

export interface UserProfile {
  id: string;
  nickname: string;
  contact?: string; // 手机或邮箱
  password?: string;
  avatar?: string; // Base64 or URL
  ringtone?: {
    name: string;
    url: string;
    type: 'default' | 'custom';
  };
}

export interface Friend {
  id: string;
  nickname: string;
  remark?: string; // 自定义备注名称
  status: 'pending' | 'accepted';
  friendshipId?: string; // 后端好友关系 ID，用于修改备注和删除
}

export interface FriendRequest {
  id: string;
  fromId: string;
  fromNickname: string;
  timestamp: string;
  status: 'incoming' | 'outgoing'; // 区分收到和发出的申请
}

export interface ParsedTask {
  task: string;
  time: string;
  category: 'work' | 'personal' | 'urgent' | 'entertainment' | 'other';
  isTimeExplicit: boolean;
}
