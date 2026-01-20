-- 干了么 APP 数据库表结构
-- 适配阿里云 RDS PostgreSQL
-- 注意：uuid-ossp 扩展需要在阿里云 RDS 控制台中单独启用

-- ============================================
-- 重要步骤（执行 SQL 前请先完成）：
-- 1. 在阿里云 RDS 控制台 → 数据库管理 → 插件管理
-- 2. 找到 uuid-ossp 插件并启用
-- 如果插件无法启用，可以使用 gen_random_uuid() 替代
-- ============================================

-- 尝试启用 UUID 扩展（如果失败可以忽略）
-- CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 用户表
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_code VARCHAR(10) UNIQUE NOT NULL,
  nickname VARCHAR(50) NOT NULL,
  contact VARCHAR(20) UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  avatar TEXT,
  ringtone JSONB DEFAULT '{"name": "默认铃声", "url": "https://actions.google.com/sounds/v1/alarms/beep_short.ogg", "type": "default"}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 任务表
CREATE TABLE IF NOT EXISTS tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content TEXT NOT NULL,
  reminder_time TIMESTAMPTZ NOT NULL,
  is_completed BOOLEAN DEFAULT FALSE,
  is_notified BOOLEAN DEFAULT FALSE,
  category VARCHAR(20) DEFAULT 'other' CHECK (category IN ('work', 'personal', 'urgent', 'entertainment', 'other')),
  is_recurring_hourly BOOLEAN DEFAULT FALSE,
  sender_id UUID REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 任务接收者关联表
CREATE TABLE IF NOT EXISTS task_receivers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
  receiver_id UUID REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE(task_id, receiver_id)
);

-- 好友关系表
CREATE TABLE IF NOT EXISTS friendships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  friend_id UUID REFERENCES users(id) ON DELETE CASCADE,
  remark VARCHAR(50),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, friend_id)
);

-- 好友申请表
CREATE TABLE IF NOT EXISTS friend_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  to_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(from_user_id, to_user_id)
);

-- 创建索引以优化查询性能
CREATE INDEX IF NOT EXISTS idx_users_user_code ON users(user_code);
CREATE INDEX IF NOT EXISTS idx_users_contact ON users(contact);
CREATE INDEX IF NOT EXISTS idx_tasks_sender_id ON tasks(sender_id);
CREATE INDEX IF NOT EXISTS idx_tasks_reminder_time ON tasks(reminder_time);
CREATE INDEX IF NOT EXISTS idx_task_receivers_task_id ON task_receivers(task_id);
CREATE INDEX IF NOT EXISTS idx_task_receivers_receiver_id ON task_receivers(receiver_id);
CREATE INDEX IF NOT EXISTS idx_friendships_user_id ON friendships(user_id);
CREATE INDEX IF NOT EXISTS idx_friend_requests_to_user_id ON friend_requests(to_user_id);
CREATE INDEX IF NOT EXISTS idx_friend_requests_from_user_id ON friend_requests(from_user_id);
CREATE INDEX IF NOT EXISTS idx_friend_requests_status ON friend_requests(status);
