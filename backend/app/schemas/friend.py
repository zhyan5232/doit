"""
好友相关的 Pydantic 模型
"""

from pydantic import BaseModel, Field
from typing import Optional, List, Literal
from datetime import datetime


class FriendRequestCreate(BaseModel):
    """发送好友申请请求"""
    target_user_code: str = Field(..., description="目标用户的 user_code")


class FriendRequestResponse(BaseModel):
    """好友申请响应"""
    id: str
    from_id: str
    from_nickname: str
    to_id: str
    to_nickname: str
    status: Literal["pending", "accepted", "rejected"]
    direction: Literal["incoming", "outgoing"]  # 相对于当前用户
    created_at: datetime


class FriendRequestListResponse(BaseModel):
    """好友申请列表响应"""
    requests: List[FriendRequestResponse]
    total: int


class FriendResponse(BaseModel):
    """好友信息响应"""
    id: str  # 好友关系 ID
    user_id: str  # 好友的 user_id
    user_code: str  # 好友的 user_code
    nickname: str
    remark: Optional[str] = None
    created_at: datetime


class FriendListResponse(BaseModel):
    """好友列表响应"""
    friends: List[FriendResponse]
    total: int


class FriendRemarkUpdateRequest(BaseModel):
    """修改好友备注请求"""
    remark: str = Field(..., max_length=50, description="备注名称")


class MessageResponse(BaseModel):
    """通用消息响应"""
    message: str
    success: bool = True
