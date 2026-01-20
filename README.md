# 干了么 - 智能任务提醒应用

基于 React + FastAPI 的智能任务管理应用，支持自然语言输入创建任务。

## 技术栈

- **前端**: React + TypeScript + Vite
- **后端**: FastAPI + SQLAlchemy
- **数据库**: 阿里云 RDS PostgreSQL
- **AI 服务**: 阿里云通义千问 (DashScope)

## 本地运行

### 前置条件

- Node.js 18+
- Python 3.10+
- 阿里云 RDS PostgreSQL 实例
- 阿里云通义千问 API 密钥

### 配置

1. 前端配置 `.env.local`:
   ```bash
   VITE_DASHSCOPE_API_KEY=你的通义千问API密钥
   ```

2. 后端配置 `backend/.env`:
   ```bash
   RDS_HOST=你的RDS地址.pg.rds.aliyuncs.com
   RDS_PORT=5432
   RDS_DATABASE=doit
   RDS_USER=你的用户名
   RDS_PASSWORD=你的密码
   DASHSCOPE_API_KEY=你的通义千问API密钥
   JWT_SECRET_KEY=你的JWT密钥
   ```

### 启动

1. 安装依赖并启动前端:
   ```bash
   npm install
   npm run dev
   ```

2. 安装依赖并启动后端:
   ```bash
   cd backend
   pip install -r requirements.txt
   uvicorn app.main:app --reload --port 8000
   ```

3. 访问 http://localhost:3000
