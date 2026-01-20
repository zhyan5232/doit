"""
认证相关 API 端点
处理用户注册和登录
"""

import json
from fastapi import APIRouter, HTTPException, status, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session
from ..database import get_db
from ..dependencies import (
    hash_password, 
    verify_password, 
    create_access_token,
    generate_user_code
)
from ..schemas.user import (
    UserRegisterRequest,
    UserLoginRequest,
    UserResponse,
    TokenResponse,
    RingtoneSchema
)

router = APIRouter(prefix="/auth", tags=["认证"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(request: UserRegisterRequest, db: Session = Depends(get_db)):
    """
    用户注册
    
    - 验证手机号未被注册
    - 创建新用户
    - 返回登录令牌
    """
    # 检查手机号是否已存在
    existing = db.execute(
        text("SELECT id FROM users WHERE contact = :contact"),
        {"contact": request.contact}
    ).first()
    
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="该手机号已被注册"
        )
    
    # 生成唯一 user_code
    user_code = generate_user_code()
    # 确保 user_code 唯一
    while True:
        check = db.execute(
            text("SELECT id FROM users WHERE user_code = :code"),
            {"code": user_code}
        ).first()
        if not check:
            break
        user_code = generate_user_code()
    
    # 默认铃声
    default_ringtone = {
        "name": "清脆提示",
        "url": "tone:800:0.3:sine",
        "type": "default"
    }
    
    # 创建用户
    result = db.execute(
        text("""
            INSERT INTO users (user_code, nickname, contact, password_hash, ringtone)
            VALUES (:user_code, :nickname, :contact, :password_hash, :ringtone)
            RETURNING id, user_code, nickname, contact, avatar, ringtone, created_at
        """),
        {
            "user_code": user_code,
            "nickname": request.nickname,
            "contact": request.contact,
            "password_hash": hash_password(request.password),
            "ringtone": json.dumps(default_ringtone)
        }
    ).mappings().first()
    
    db.commit()
    
    if not result:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="用户创建失败"
        )
    
    user = dict(result)
    
    # 处理 ringtone JSON
    ringtone_data = user.get("ringtone")
    if isinstance(ringtone_data, str):
        ringtone_data = json.loads(ringtone_data)
    
    # 创建访问令牌
    access_token = create_access_token(str(user["id"]), user["user_code"])
    
    return TokenResponse(
        access_token=access_token,
        user=UserResponse(
            id=str(user["id"]),
            user_code=user["user_code"],
            nickname=user["nickname"],
            contact=user.get("contact"),
            avatar=user.get("avatar"),
            ringtone=RingtoneSchema(**ringtone_data) if ringtone_data else None,
            created_at=str(user.get("created_at")) if user.get("created_at") else None
        )
    )


@router.post("/login", response_model=TokenResponse)
def login(request: UserLoginRequest, db: Session = Depends(get_db)):
    """
    用户登录
    
    - 支持使用 user_code 或手机号登录
    - 验证密码
    - 返回登录令牌
    """
    # 尝试通过 user_code 或 contact 查找用户
    result = db.execute(
        text("SELECT * FROM users WHERE user_code = :account OR contact = :account"),
        {"account": request.account}
    ).mappings().first()
    
    if not result:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="账号或密码错误"
        )
    
    user = dict(result)
    
    # 验证密码
    if not verify_password(request.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="账号或密码错误"
        )
    
    # 处理 ringtone JSON
    ringtone_data = user.get("ringtone")
    if isinstance(ringtone_data, str):
        ringtone_data = json.loads(ringtone_data)
    
    # 创建访问令牌
    access_token = create_access_token(str(user["id"]), user["user_code"])
    
    return TokenResponse(
        access_token=access_token,
        user=UserResponse(
            id=str(user["id"]),
            user_code=user["user_code"],
            nickname=user["nickname"],
            contact=user.get("contact"),
            avatar=user.get("avatar"),
            ringtone=RingtoneSchema(**ringtone_data) if ringtone_data else None,
            created_at=str(user.get("created_at")) if user.get("created_at") else None
        )
    )
