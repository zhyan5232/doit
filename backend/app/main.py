"""
干了么 APP - FastAPI 应用入口
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api import auth, users, tasks, friends

# 创建应用实例
app = FastAPI(
    title="干了么 API",
    description="智能任务提醒应用后端服务",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# 配置 CORS（允许前端访问）
app.add_middleware(
    CORSMiddleware,
    # allow_origins=[
    #     "http://localhost:5173",  # Vite 开发服务器
    #     "http://localhost:3000",
    #     "http://127.0.0.1:5173",
    #     "http://127.0.0.1:3000",
    # ],
    allow_origin_regex=".*",  # 允许所有来源（开发环境）
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 注册路由
app.include_router(auth.router, prefix="/api")
app.include_router(users.router, prefix="/api")
app.include_router(tasks.router, prefix="/api")
app.include_router(friends.router, prefix="/api")


@app.get("/")
async def root():
    """根路径健康检查"""
    return {
        "message": "干了么 API 服务正在运行",
        "version": "1.0.0",
        "docs": "/docs"
    }


@app.get("/health")
async def health_check():
    """健康检查端点"""
    return {"status": "healthy"}
