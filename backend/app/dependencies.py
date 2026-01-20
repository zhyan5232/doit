"""
依赖注入模块
包含认证、数据库连接等依赖
"""

from datetime import datetime, timedelta, timezone
from typing import Optional, Generator
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt
import bcrypt
from sqlalchemy import text
from sqlalchemy.orm import Session

from .config import get_settings
from .database import get_db

# HTTP Bearer 认证
security = HTTPBearer()


def hash_password(password: str) -> str:
    """对密码进行哈希加密"""
    # 使用 bcrypt 直接加密，避免 passlib 在 Python 3.14 的兼容性问题
    password_bytes = password.encode('utf-8')
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password_bytes, salt)
    return hashed.decode('utf-8')


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """验证密码"""
    password_bytes = plain_password.encode('utf-8')
    hashed_bytes = hashed_password.encode('utf-8')
    return bcrypt.checkpw(password_bytes, hashed_bytes)


def create_access_token(user_id: str, user_code: str) -> str:
    """
    创建 JWT 访问令牌
    
    Args:
        user_id: 用户 UUID
        user_code: 用户可读 ID
    
    Returns:
        JWT token 字符串
    """
    settings = get_settings()
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.jwt_expire_minutes)
    
    payload = {
        "sub": user_id,
        "code": user_code,
        "exp": expire,
        "iat": datetime.now(timezone.utc)
    }
    
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_token(token: str) -> dict:
    """
    解码 JWT 令牌
    
    Returns:
        包含 user_id 和 user_code 的字典
    
    Raises:
        HTTPException: 令牌无效或过期
    """
    settings = get_settings()
    
    try:
        payload = jwt.decode(
            token, 
            settings.jwt_secret_key, 
            algorithms=[settings.jwt_algorithm]
        )
        user_id = payload.get("sub")
        user_code = payload.get("code")
        
        if user_id is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="无效的认证令牌"
            )
        
        return {"user_id": user_id, "user_code": user_code}
    
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="无效的认证令牌"
        )


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
) -> dict:
    """
    获取当前登录用户
    用于需要认证的 API 端点
    
    Returns:
        包含用户信息的字典
    """
    token = credentials.credentials
    token_data = decode_token(token)
    
    # 从数据库获取用户信息
    result = db.execute(
        text("SELECT * FROM users WHERE id = :user_id"),
        {"user_id": token_data["user_id"]}
    ).mappings().first()
    
    if not result:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="用户不存在"
        )
    
    return dict(result)


def generate_user_code(length: int = 6) -> str:
    """
    生成用户唯一标识码
    6位大写字母数字组合
    """
    import secrets
    import string
    alphabet = string.ascii_uppercase + string.digits
    return ''.join(secrets.choice(alphabet) for _ in range(length))
