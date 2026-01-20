"""
阿里云 RDS PostgreSQL 数据库连接模块
使用 SQLAlchemy 进行数据库操作
"""

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from sqlalchemy.pool import QueuePool
from .config import get_settings


def get_engine():
    """
    创建数据库引擎
    使用连接池管理数据库连接
    """
    settings = get_settings()
    
    if not settings.rds_host or not settings.rds_password:
        raise ValueError("请在 .env 文件中配置 RDS_HOST 和 RDS_PASSWORD")
    
    return create_engine(
        settings.database_url,
        poolclass=QueuePool,
        pool_size=5,
        max_overflow=10,
        pool_pre_ping=True,  # 自动检测失效连接
        pool_recycle=300,    # 5分钟回收连接，防止阿里云 RDS 超时断开
        pool_timeout=30,     # 获取连接超时时间
        connect_args={
            "connect_timeout": 10,  # 连接超时 10 秒
            "keepalives": 1,
            "keepalives_idle": 30,
            "keepalives_interval": 10,
            "keepalives_count": 5
        },
        echo=False  # 生产环境设为 False
    )


# 全局引擎和会话工厂（懒加载）
_engine = None
_SessionLocal = None


def get_session_factory():
    """获取会话工厂"""
    global _engine, _SessionLocal
    if _engine is None:
        _engine = get_engine()
        _SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=_engine)
    return _SessionLocal


def get_db():
    """
    获取数据库会话（FastAPI 依赖注入）
    用法: db: Session = Depends(get_db)
    """
    SessionLocal = get_session_factory()
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
