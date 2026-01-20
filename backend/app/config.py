"""
应用配置模块
从环境变量加载阿里云 RDS 和 JWT 配置
"""

from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    """应用配置类"""
    
    # 阿里云 RDS PostgreSQL 配置
    rds_host: str = "localhost"
    rds_port: int = 5432
    rds_database: str = "doit"
    rds_user: str = "postgres"
    rds_password: str = ""
    
    # 阿里云 通义千问 配置
    dashscope_api_key: str = ""
    
    # JWT 配置
    jwt_secret_key: str = "dev_secret_key_change_in_production"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 10080  # 7 天
    
    @property
    def database_url(self) -> str:
        """获取数据库连接 URL"""
        return f"postgresql://{self.rds_user}:{self.rds_password}@{self.rds_host}:{self.rds_port}/{self.rds_database}"
    
    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


@lru_cache()
def get_settings() -> Settings:
    """获取配置单例"""
    return Settings()
