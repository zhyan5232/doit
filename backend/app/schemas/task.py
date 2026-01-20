"""
任务相关的 Pydantic 模型
"""

from pydantic import BaseModel, Field
from typing import Optional, List, Literal
from datetime import datetime
from enum import Enum


CategoryType = Literal["work", "personal", "urgent", "entertainment", "other"]


class TaskStatus(str, Enum):
    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    VERIFIED = "verified"
    REJECTED = "rejected"


class TaskCreateRequest(BaseModel):
    """创建任务请求"""
    content: str = Field(..., min_length=1, description="任务内容")
    reminder_time: datetime = Field(..., description="提醒时间")
    category: CategoryType = Field(default="other", description="任务分类")
    receiver_ids: List[str] = Field(default_factory=list, description="接收者 user_code 列表")
    is_recurring_hourly: bool = Field(default=False, description="是否每小时重复")
    id: Optional[str] = Field(None, description="客户端生成的 UUID (可选)")


class TaskUpdateRequest(BaseModel):
    """更新任务请求"""
    content: Optional[str] = Field(None, min_length=1)
    reminder_time: Optional[datetime] = None
    category: Optional[CategoryType] = None
    is_completed: Optional[bool] = None  # 兼容旧字段
    is_notified: Optional[bool] = None
    status: Optional[TaskStatus] = None  # 新增
    rejected_reason: Optional[str] = None  # 新增


class TaskResponse(BaseModel):
    """任务响应"""
    id: str
    content: str
    reminder_time: datetime
    is_completed: bool
    is_notified: bool
    status: TaskStatus = TaskStatus.PENDING  # 新增，默认为 pending
    rejected_reason: Optional[str] = None  # 新增
    category: CategoryType
    is_recurring_hourly: bool
    sender_id: str
    sender_name: str
    receiver_ids: List[str]
    created_at: datetime


class TaskListResponse(BaseModel):
    """任务列表响应"""
    tasks: List[TaskResponse]
    total: int
