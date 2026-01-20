"""
用户相关的 Pydantic 模型
"""

from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


class RingtoneSchema(BaseModel):
    """铃声配置"""
    name: str
    url: str
    type: str = "default"  # default | custom


class UserRegisterRequest(BaseModel):
    """用户注册请求"""
    nickname: str = Field(..., min_length=1, max_length=50, description="用户昵称")
    contact: str = Field(..., pattern=r"^1[3-9]\d{9}$", description="手机号")
    password: str = Field(..., min_length=6, description="密码")


class UserLoginRequest(BaseModel):
    """用户登录请求"""
    account: str = Field(..., description="账号（ID或手机号）")
    password: str = Field(..., description="密码")


class UserUpdateRequest(BaseModel):
    """用户信息更新请求"""
    nickname: Optional[str] = Field(None, min_length=1, max_length=50)
    avatar: Optional[str] = None
    ringtone: Optional[RingtoneSchema] = None


class UserResponse(BaseModel):
    """用户信息响应"""
    id: str
    user_code: str
    nickname: str
    contact: Optional[str] = None
    avatar: Optional[str] = None
    ringtone: Optional[RingtoneSchema] = None
    created_at: Optional[datetime] = None


class UserSearchResponse(BaseModel):
    """用户搜索结果"""
    user_code: str
    nickname: str


class TokenResponse(BaseModel):
    """登录令牌响应"""
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
