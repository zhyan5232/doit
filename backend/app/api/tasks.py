"""
任务相关 API 端点
处理任务的 CRUD 操作
"""

from fastapi import APIRouter, HTTPException, status, Depends, Query
from typing import Optional, List
from sqlalchemy import text
from sqlalchemy.orm import Session
from ..database import get_db
from ..dependencies import get_current_user
from ..schemas.task import (
    TaskCreateRequest,
    TaskUpdateRequest,
    TaskResponse,
    TaskListResponse,
    CategoryType,
    TaskStatus
)

router = APIRouter(prefix="/tasks", tags=["任务"])


@router.post("", response_model=TaskResponse, status_code=status.HTTP_201_CREATED)
def create_task(
    request: TaskCreateRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    创建新任务
    
    - 支持给自己或好友创建任务
    - receiver_ids 为空时默认给自己
    """
    # 解析接收者
    # 如果没有指定接收者，默认给自己
    receiver_codes = request.receiver_ids if request.receiver_ids else [current_user["user_code"]]
    
    # 获取接收者的 user_id 列表
    receiver_ids = []
    for code in receiver_codes:
        if code == current_user["user_code"]:
            receiver_ids.append(str(current_user["id"]))
        else:
            # 查找好友
            user_result = db.execute(
                text("SELECT id FROM users WHERE user_code = :code"),
                {"code": code}
            ).mappings().first()
            if user_result:
                receiver_ids.append(str(user_result["id"]))
    
    if not receiver_ids:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="无有效的接收者"
        )
    
    # 创建任务
    query = """
        INSERT INTO tasks (id, content, reminder_time, category, is_recurring_hourly, sender_id, status)
        VALUES (:id, :content, :reminder_time, :category, :is_recurring_hourly, :sender_id, :status)
        RETURNING id, content, reminder_time, is_completed, is_notified, category, is_recurring_hourly, sender_id, created_at, status, rejected_reason
    """ if request.id else """
        INSERT INTO tasks (content, reminder_time, category, is_recurring_hourly, sender_id, status)
        VALUES (:content, :reminder_time, :category, :is_recurring_hourly, :sender_id, :status)
        RETURNING id, content, reminder_time, is_completed, is_notified, category, is_recurring_hourly, sender_id, created_at, status, rejected_reason
    """

    params = {
        "content": request.content,
        "reminder_time": request.reminder_time.isoformat(),
        "category": request.category,
        "is_recurring_hourly": request.is_recurring_hourly,
        "sender_id": current_user["id"],
        "status": TaskStatus.PENDING.value
    }
    if request.id:
        params["id"] = request.id

    result = db.execute(text(query), params).mappings().first()
    
    if not result:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="任务创建失败"
        )
    
    task = dict(result)
    
    # 创建任务接收者关联
    for receiver_id in receiver_ids:
        db.execute(
            text("INSERT INTO task_receivers (task_id, receiver_id) VALUES (:task_id, :receiver_id)"),
            {"task_id": task["id"], "receiver_id": receiver_id}
        )
    
    db.commit()
    
    # 为了返回正确的 receiver_ids (user_code list)，直接使用请求中的 codes
    # (或者重新查询确认，这里直接用 codes 比较高效)
    return _build_task_response(task, db, current_user, receiver_codes)


@router.get("", response_model=TaskListResponse)
def get_tasks(
    category: Optional[CategoryType] = Query(None, description="按分类过滤"),
    is_completed: Optional[bool] = Query(None, description="按完成状态过滤"),
    sort_by: str = Query("reminder_time", description="排序字段"),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    获取任务列表
    
    返回用户创建的或分配给用户的所有任务
    """
    user_id = str(current_user["id"])
    
    # 获取用户相关的任务（作为发送者或接收者）
    # 先获取用户作为接收者的任务 ID
    receiver_tasks = db.execute(
        text("SELECT task_id FROM task_receivers WHERE receiver_id = CAST(:receiver_id AS uuid)"),
        {"receiver_id": user_id}
    ).mappings().fetchall()
    
    task_ids = [str(r["task_id"]) for r in receiver_tasks] if receiver_tasks else []
    
    # 获取用户作为发送者的任务
    sender_tasks = db.execute(
        text("SELECT id FROM tasks WHERE sender_id = CAST(:sender_id AS uuid)"),
        {"sender_id": user_id}
    ).mappings().fetchall()
    
    sender_task_ids = [str(t["id"]) for t in sender_tasks] if sender_tasks else []
    
    # 合并去重
    all_task_ids = list(set(task_ids + sender_task_ids))
    
    if not all_task_ids:
        return TaskListResponse(tasks=[], total=0)
    
    # 构建查询 - 需要将字符串数组转换为 UUID 数组
    where_clauses = ["id = ANY(CAST(:task_ids AS uuid[]))"]
    params = {"task_ids": all_task_ids}
    
    if category:
        where_clauses.append("category = :category")
        params["category"] = category
    
    if is_completed is not None:
        where_clauses.append("is_completed = :is_completed")
        params["is_completed"] = is_completed
    
    # 排序
    order_by = "created_at DESC" if sort_by == "created_at" else "reminder_time ASC"
    
    sql = f"SELECT id, content, reminder_time, is_completed, is_notified, category, is_recurring_hourly, sender_id, created_at, status, rejected_reason FROM tasks WHERE {' AND '.join(where_clauses)} ORDER BY {order_by}"
    result = db.execute(text(sql), params).mappings().fetchall()
    
    tasks = []
    for task_data in result:
        tasks.append(_build_task_response(dict(task_data), db, current_user))
    
    return TaskListResponse(tasks=tasks, total=len(tasks))


@router.put("/{task_id}", response_model=TaskResponse)
def update_task(
    task_id: str,
    request: TaskUpdateRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    更新任务
    """
    user_id = str(current_user["id"])
    
    # 检查任务是否存在
    task_result = db.execute(
        text("SELECT id, content, reminder_time, is_completed, is_notified, category, is_recurring_hourly, sender_id, created_at, status, rejected_reason FROM tasks WHERE id = CAST(:task_id AS uuid)"),
        {"task_id": task_id}
    ).mappings().first()
    
    if not task_result:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="任务不存在")
    
    task = dict(task_result)
    is_sender = str(task["sender_id"]) == user_id
    
    # 获取接收者列表以判断权限
    receivers_db = db.execute(
        text("SELECT receiver_id FROM task_receivers WHERE task_id = CAST(:task_id AS uuid)"),
        {"task_id": task_id}
    ).mappings().fetchall()
    receiver_ids_for_check = [str(r["receiver_id"]) for r in receivers_db]
    is_receiver = user_id in receiver_ids_for_check
    
    if not is_sender and not is_receiver:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="无权限更新此任务")
    
    updates = []
    params = {"task_id": task_id}
    
    # 基础字段更新
    if request.content is not None:
        updates.append("content = :content")
        params["content"] = request.content
    if request.reminder_time is not None:
        updates.append("reminder_time = :reminder_time")
        params["reminder_time"] = request.reminder_time.isoformat()
    if request.category is not None:
        updates.append("category = :category")
        params["category"] = request.category
    if request.is_notified is not None:
        updates.append("is_notified = :is_notified")
        params["is_notified"] = request.is_notified

    # 状态更新逻辑
    new_status = None
    if request.status is not None:
        new_status = request.status.value
    elif request.is_completed is not None:
        # 兼容 is_completed
        if request.is_completed:
            # 自己给自己的任务直接 Verified，否则 Completed
            is_self_task = (str(task["sender_id"]) == user_id) and \
                           (len(receiver_ids_for_check) == 1) and \
                           (receiver_ids_for_check[0] == user_id)
            new_status = TaskStatus.VERIFIED.value if is_self_task else TaskStatus.COMPLETED.value
        else:
            new_status = TaskStatus.PENDING.value
            
    if new_status:
        current_status = task.get("status", TaskStatus.PENDING.value)
        # 权限检查与状态流转
        if new_status == TaskStatus.IN_PROGRESS.value:
            if not is_receiver: raise HTTPException(status_code=403, detail="只有接收者可开始")
        elif new_status == TaskStatus.COMPLETED.value:
            if not is_receiver: raise HTTPException(status_code=403, detail="只有接收者可完成")
        elif new_status == TaskStatus.VERIFIED.value:
            if not is_sender: raise HTTPException(status_code=403, detail="只有发送者可确认")
        elif new_status == TaskStatus.REJECTED.value:
            if current_status == TaskStatus.PENDING.value:
                if not is_receiver: raise HTTPException(status_code=403, detail="只有接收者可拒绝")
            elif current_status == TaskStatus.COMPLETED.value:
                if not is_sender: raise HTTPException(status_code=403, detail="只有发送者可打回")
        
        updates.append("status = :status")
        params["status"] = new_status
        
        # 同步 is_completed
        is_completed_val = new_status in [TaskStatus.COMPLETED.value, TaskStatus.VERIFIED.value]
        updates.append("is_completed = :is_completed")
        params["is_completed"] = is_completed_val
        
        if new_status != TaskStatus.REJECTED.value:
            updates.append("rejected_reason = NULL")
        elif request.rejected_reason is not None:
            updates.append("rejected_reason = :rejected_reason")
            params["rejected_reason"] = request.rejected_reason
            
    if updates:
        sql = f"UPDATE tasks SET {', '.join(updates)} WHERE id = CAST(:task_id AS uuid) RETURNING *"
        updated_result = db.execute(text(sql), params).mappings().first()
        task = dict(updated_result)
        db.commit()
        
    return _build_task_response(task, db, current_user)


@router.delete("/{task_id}")
def delete_task(
    task_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """删除任务"""
    user_id = str(current_user["id"])
    task_result = db.execute(
        text("SELECT sender_id FROM tasks WHERE id = CAST(:task_id AS uuid)"),
        {"task_id": task_id}
    ).mappings().first()
    
    if not task_result:
        raise HTTPException(status_code=404, detail="任务不存在")
    
    if str(task_result["sender_id"]) != user_id:
        raise HTTPException(status_code=403, detail="只有创建者可删除")
        
    db.execute(text("DELETE FROM tasks WHERE id = CAST(:task_id AS uuid)"), {"task_id": task_id})
    db.commit()
    return {"message": "任务已删除", "success": True}


def _build_task_response(task: dict, db: Session, current_user: dict, preloaded_receiver_codes: List[str] = None) -> TaskResponse:
    """Helper to build TaskResponse object"""
    # Sender info
    sender = db.execute(
        text("SELECT user_code, nickname FROM users WHERE id = :id"),
        {"id": task["sender_id"]}
    ).mappings().first()
    sender_info = dict(sender) if sender else {"user_code": "UNKNOWN", "nickname": "未知"}
    
    # Receiver info
    receiver_ids = []
    if preloaded_receiver_codes:
        receiver_ids = preloaded_receiver_codes
    else:
        receivers = db.execute(
            text("SELECT receiver_id FROM task_receivers WHERE task_id = :task_id"),
            {"task_id": task["id"]}
        ).mappings().fetchall()
        for r in receivers:
            user = db.execute(text("SELECT user_code FROM users WHERE id = :id"), {"id": r["receiver_id"]}).mappings().first()
            if user: receiver_ids.append(user["user_code"])
            
    return TaskResponse(
        id=str(task["id"]),
        content=task["content"],
        reminder_time=str(task["reminder_time"]),
        is_completed=task["is_completed"],
        is_notified=task["is_notified"],
        category=task["category"],
        is_recurring_hourly=task["is_recurring_hourly"],
        sender_id=sender_info["user_code"],
        sender_name=sender_info["nickname"],
        receiver_ids=receiver_ids,
        created_at=str(task["created_at"]),
        status=task.get("status"), 
        rejected_reason=task.get("rejected_reason")
    )
