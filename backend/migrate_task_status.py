
import os
import sys
from sqlalchemy import create_engine, text

# 添加模块搜索路径
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.database import get_settings

def migrate():
    settings = get_settings()
    engine = create_engine(settings.database_url)
    
    with engine.connect() as conn:
        print("开始添加 status 和 rejected_reason 字段...")
        try:
            conn.execute(text("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'pending';"))
            conn.execute(text("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS rejected_reason TEXT;"))
            conn.execute(text("UPDATE tasks SET status = CASE WHEN is_completed THEN 'verified' ELSE 'pending' END WHERE status IS NULL OR status = 'pending';"))
            conn.commit()
            print("数据库迁移成功！")
        except Exception as e:
            print(f"迁移失败: {e}")

if __name__ == "__main__":
    migrate()
