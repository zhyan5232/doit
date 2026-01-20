"""
用户相关 API 端点
处理用户信息查询和更新
"""

import json
from fastapi import APIRouter, HTTPException, status, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session
from ..database import get_db
from ..dependencies import get_current_user
from ..schemas.user import (
    UserResponse,
    UserUpdateRequest,
    UserSearchResponse,
    RingtoneSchema
)

router = APIRouter(prefix="/users", tags=["用户"])


@router.get("/me", response_model=UserResponse)
def get_current_user_info(current_user: dict = Depends(get_current_user)):
    """
    获取当前登录用户信息
    """
    # 处理 ringtone JSON
    ringtone_data = current_user.get("ringtone")
    if isinstance(ringtone_data, str):
        ringtone_data = json.loads(ringtone_data)
    
    return UserResponse(
        id=str(current_user["id"]),
        user_code=current_user["user_code"],
        nickname=current_user["nickname"],
        contact=current_user.get("contact"),
        avatar=current_user.get("avatar"),
        ringtone=RingtoneSchema(**ringtone_data) if ringtone_data else None,
        created_at=str(current_user.get("created_at")) if current_user.get("created_at") else None
    )


@router.put("/me", response_model=UserResponse)
def update_current_user(
    request: UserUpdateRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    更新当前用户信息
    
    支持更新：昵称、头像、铃声
    """
    updates = []
    params = {"user_id": current_user["id"]}
    
    if request.nickname is not None:
        updates.append("nickname = :nickname")
        params["nickname"] = request.nickname
    
    if request.avatar is not None:
        updates.append("avatar = :avatar")
        params["avatar"] = request.avatar
    
    if request.ringtone is not None:
        updates.append("ringtone = :ringtone")
        params["ringtone"] = json.dumps(request.ringtone.model_dump())
    
    if not updates:
        # 没有需要更新的内容，直接返回当前用户
        ringtone_data = current_user.get("ringtone")
        if isinstance(ringtone_data, str):
            ringtone_data = json.loads(ringtone_data)
        
        return UserResponse(
            id=str(current_user["id"]),
            user_code=current_user["user_code"],
            nickname=current_user["nickname"],
            contact=current_user.get("contact"),
            avatar=current_user.get("avatar"),
            ringtone=RingtoneSchema(**ringtone_data) if ringtone_data else None,
            created_at=str(current_user.get("created_at")) if current_user.get("created_at") else None
        )
    
    sql = f"""
        UPDATE users SET {', '.join(updates)}
        WHERE id = :user_id
        RETURNING id, user_code, nickname, contact, avatar, ringtone, created_at
    """
    
    result = db.execute(text(sql), params).mappings().first()
    db.commit()
    
    if not result:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="用户信息更新失败"
        )
    
    user = dict(result)
    
    # 处理 ringtone JSON
    ringtone_data = user.get("ringtone")
    if isinstance(ringtone_data, str):
        ringtone_data = json.loads(ringtone_data)
    
    return UserResponse(
        id=str(user["id"]),
        user_code=user["user_code"],
        nickname=user["nickname"],
        contact=user.get("contact"),
        avatar=user.get("avatar"),
        ringtone=RingtoneSchema(**ringtone_data) if ringtone_data else None,
        created_at=str(user.get("created_at")) if user.get("created_at") else None
    )


@router.get("/search", response_model=UserSearchResponse)
def search_user(
    code: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    通过 user_code 搜索用户
    
    用于添加好友时查找目标用户
    """
    # 不能搜索自己
    if code.upper() == current_user["user_code"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="不能添加自己为好友"
        )
    
    result = db.execute(
        text("SELECT user_code, nickname FROM users WHERE user_code = :code"),
        {"code": code.upper()}
    ).mappings().first()
    
    if not result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="未找到该用户"
        )
    
    user = dict(result)
    
    return UserSearchResponse(
        user_code=user["user_code"],
        nickname=user["nickname"]
    )
