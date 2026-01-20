"""
好友相关 API 端点
处理好友申请、好友列表、备注等功能
"""

from fastapi import APIRouter, HTTPException, status, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session
from ..database import get_db
from ..dependencies import get_current_user
from ..schemas.friend import (
    FriendRequestCreate,
    FriendRequestResponse,
    FriendRequestListResponse,
    FriendResponse,
    FriendListResponse,
    FriendRemarkUpdateRequest,
    MessageResponse
)

router = APIRouter(prefix="/friends", tags=["好友"])


@router.post("/request", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
def send_friend_request(
    request: FriendRequestCreate,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    发送好友申请
    
    - 检查目标用户是否存在
    - 检查是否已经是好友
    - 检查是否已有待处理的申请
    """
    user_id = str(current_user["id"])
    
    # 不能添加自己
    if request.target_user_code.upper() == current_user["user_code"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="不能添加自己为好友"
        )
    
    # 查找目标用户
    target_result = db.execute(
        text("SELECT id, user_code, nickname FROM users WHERE user_code = :code"),
        {"code": request.target_user_code.upper()}
    ).mappings().first()
    
    if not target_result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="未找到该用户"
        )
    
    target_user = dict(target_result)
    target_id = str(target_user["id"])
    
    # 检查是否已经是好友
    friendship_check = db.execute(
        text("SELECT id FROM friendships WHERE user_id = CAST(:user_id AS uuid) AND friend_id = CAST(:friend_id AS uuid)"),
        {"user_id": user_id, "friend_id": target_id}
    ).first()
    
    if friendship_check:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="你们已经是好友了"
        )
    
    # 检查是否已有待处理的申请（双向检查）
    existing_request = db.execute(
        text("""
            SELECT id, status FROM friend_requests 
            WHERE status = 'pending' AND (
                (from_user_id = CAST(:user_id AS uuid) AND to_user_id = CAST(:target_id AS uuid)) OR
                (from_user_id = CAST(:target_id AS uuid) AND to_user_id = CAST(:user_id AS uuid))
            )
        """),
        {"user_id": user_id, "target_id": target_id}
    ).first()
    
    if existing_request:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="已存在待处理的好友申请"
        )
    
    # 创建好友申请
    db.execute(
        text("""
            INSERT INTO friend_requests (from_user_id, to_user_id, status)
            VALUES (CAST(:from_user_id AS uuid), CAST(:to_user_id AS uuid), 'pending')
        """),
        {"from_user_id": user_id, "to_user_id": target_id}
    )
    db.commit()
    
    return MessageResponse(message=f"已向 {target_user['nickname']} 发送好友申请")


@router.get("/requests", response_model=FriendRequestListResponse)
def get_friend_requests(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    获取好友申请列表
    
    返回收到的和发出的待处理申请
    """
    user_id = str(current_user["id"])
    
    # 获取收到的申请
    incoming = db.execute(
        text("SELECT * FROM friend_requests WHERE to_user_id = CAST(:user_id AS uuid) AND status = 'pending'"),
        {"user_id": user_id}
    ).mappings().fetchall()
    
    # 获取发出的申请
    outgoing = db.execute(
        text("SELECT * FROM friend_requests WHERE from_user_id = CAST(:user_id AS uuid) AND status = 'pending'"),
        {"user_id": user_id}
    ).mappings().fetchall()
    
    requests = []
    
    # 处理收到的申请
    for req in incoming:
        req = dict(req)
        from_user = db.execute(
            text("SELECT user_code, nickname FROM users WHERE id = CAST(:id AS uuid)"),
            {"id": str(req["from_user_id"])}
        ).mappings().first()
        to_user = db.execute(
            text("SELECT user_code, nickname FROM users WHERE id = CAST(:id AS uuid)"),
            {"id": str(req["to_user_id"])}
        ).mappings().first()
        
        if from_user and to_user:
            requests.append(FriendRequestResponse(
                id=str(req["id"]),
                from_id=from_user["user_code"],
                from_nickname=from_user["nickname"],
                to_id=to_user["user_code"],
                to_nickname=to_user["nickname"],
                status=req["status"],
                direction="incoming",
                created_at=str(req["created_at"])
            ))
    
    # 处理发出的申请
    for req in outgoing:
        req = dict(req)
        from_user = db.execute(
            text("SELECT user_code, nickname FROM users WHERE id = CAST(:id AS uuid)"),
            {"id": str(req["from_user_id"])}
        ).mappings().first()
        to_user = db.execute(
            text("SELECT user_code, nickname FROM users WHERE id = CAST(:id AS uuid)"),
            {"id": str(req["to_user_id"])}
        ).mappings().first()
        
        if from_user and to_user:
            requests.append(FriendRequestResponse(
                id=str(req["id"]),
                from_id=from_user["user_code"],
                from_nickname=from_user["nickname"],
                to_id=to_user["user_code"],
                to_nickname=to_user["nickname"],
                status=req["status"],
                direction="outgoing",
                created_at=str(req["created_at"])
            ))
    
    return FriendRequestListResponse(requests=requests, total=len(requests))


@router.post("/requests/{request_id}/accept", response_model=MessageResponse)
def accept_friend_request(
    request_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    接受好友申请
    
    - 验证申请存在且是发给当前用户的
    - 创建双向好友关系
    - 更新申请状态
    """
    user_id = str(current_user["id"])
    
    # 查找申请
    request_result = db.execute(
        text("SELECT * FROM friend_requests WHERE id = CAST(:id AS uuid)"),
        {"id": request_id}
    ).mappings().first()
    
    if not request_result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="好友申请不存在"
        )
    
    friend_request = dict(request_result)
    
    # 验证是发给当前用户的
    if str(friend_request["to_user_id"]) != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="无权处理此申请"
        )
    
    # 验证状态
    if friend_request["status"] != "pending":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="该申请已被处理"
        )
    
    from_user_id = str(friend_request["from_user_id"])
    
    # 创建双向好友关系
    db.execute(
        text("INSERT INTO friendships (user_id, friend_id) VALUES (CAST(:user_id AS uuid), CAST(:friend_id AS uuid))"),
        {"user_id": user_id, "friend_id": from_user_id}
    )
    
    db.execute(
        text("INSERT INTO friendships (user_id, friend_id) VALUES (CAST(:user_id AS uuid), CAST(:friend_id AS uuid))"),
        {"user_id": from_user_id, "friend_id": user_id}
    )
    
    # 更新申请状态
    db.execute(
        text("UPDATE friend_requests SET status = 'accepted' WHERE id = CAST(:id AS uuid)"),
        {"id": request_id}
    )
    
    db.commit()
    
    # 获取申请者昵称
    from_user = db.execute(
        text("SELECT nickname FROM users WHERE id = CAST(:id AS uuid)"),
        {"id": from_user_id}
    ).mappings().first()
    nickname = from_user["nickname"] if from_user else "未知用户"
    
    return MessageResponse(message=f"已添加 {nickname} 为好友")


@router.post("/requests/{request_id}/reject", response_model=MessageResponse)
def reject_friend_request(
    request_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    拒绝好友申请
    """
    user_id = str(current_user["id"])
    
    # 查找申请
    request_result = db.execute(
        text("SELECT * FROM friend_requests WHERE id = CAST(:id AS uuid)"),
        {"id": request_id}
    ).mappings().first()
    
    if not request_result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="好友申请不存在"
        )
    
    friend_request = dict(request_result)
    
    # 验证是发给当前用户的
    if str(friend_request["to_user_id"]) != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="无权处理此申请"
        )
    
    # 验证状态
    if friend_request["status"] != "pending":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="该申请已被处理"
        )
    
    # 更新状态为拒绝
    db.execute(
        text("UPDATE friend_requests SET status = 'rejected' WHERE id = CAST(:id AS uuid)"),
        {"id": request_id}
    )
    db.commit()
    
    return MessageResponse(message="已拒绝该好友申请")


@router.get("", response_model=FriendListResponse)
def get_friends(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    获取好友列表
    """
    user_id = str(current_user["id"])
    
    # 获取好友关系
    friendships = db.execute(
        text("SELECT * FROM friendships WHERE user_id = CAST(:user_id AS uuid)"),
        {"user_id": user_id}
    ).mappings().fetchall()
    
    friends = []
    
    for fs in friendships:
        fs = dict(fs)
        # 获取好友信息
        friend_user = db.execute(
            text("SELECT id, user_code, nickname FROM users WHERE id = CAST(:id AS uuid)"),
            {"id": str(fs["friend_id"])}
        ).mappings().first()
        
        if friend_user:
            friend = dict(friend_user)
            friends.append(FriendResponse(
                id=str(fs["id"]),
                user_id=str(friend["id"]),
                user_code=friend["user_code"],
                nickname=friend["nickname"],
                remark=fs.get("remark"),
                created_at=str(fs["created_at"])
            ))
    
    return FriendListResponse(friends=friends, total=len(friends))


@router.put("/{friendship_id}/remark", response_model=FriendResponse)
def update_friend_remark(
    friendship_id: str,
    request: FriendRemarkUpdateRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    修改好友备注
    """
    user_id = str(current_user["id"])
    
    # 查找好友关系
    friendship = db.execute(
        text("SELECT * FROM friendships WHERE id = CAST(:id AS uuid)"),
        {"id": friendship_id}
    ).mappings().first()
    
    if not friendship:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="好友关系不存在"
        )
    
    fs = dict(friendship)
    
    # 验证是当前用户的好友
    if str(fs["user_id"]) != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="无权修改此备注"
        )
    
    # 更新备注
    result = db.execute(
        text("UPDATE friendships SET remark = :remark WHERE id = CAST(:id AS uuid) RETURNING *"),
        {"remark": request.remark, "id": friendship_id}
    ).mappings().first()
    
    db.commit()
    
    updated_fs = dict(result)
    
    # 获取好友信息
    friend_user = db.execute(
        text("SELECT id, user_code, nickname FROM users WHERE id = CAST(:id AS uuid)"),
        {"id": str(updated_fs["friend_id"])}
    ).mappings().first()
    
    friend = dict(friend_user)
    
    return FriendResponse(
        id=str(updated_fs["id"]),
        user_id=str(friend["id"]),
        user_code=friend["user_code"],
        nickname=friend["nickname"],
        remark=updated_fs.get("remark"),
        created_at=str(updated_fs["created_at"])
    )


@router.delete("/{friendship_id}", response_model=MessageResponse)
def delete_friend(
    friendship_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    删除好友
    
    删除双向好友关系
    """
    user_id = str(current_user["id"])
    
    # 查找好友关系
    friendship = db.execute(
        text("SELECT * FROM friendships WHERE id = CAST(:id AS uuid)"),
        {"id": friendship_id}
    ).mappings().first()
    
    if not friendship:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="好友关系不存在"
        )
    
    fs = dict(friendship)
    
    # 验证是当前用户的好友
    if str(fs["user_id"]) != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="无权删除此好友"
        )
    
    friend_id = str(fs["friend_id"])
    
    # 删除双向好友关系
    db.execute(text("DELETE FROM friendships WHERE id = CAST(:id AS uuid)"), {"id": friendship_id})
    
    # 删除对方的好友关系
    db.execute(
        text("DELETE FROM friendships WHERE user_id = CAST(:friend_id AS uuid) AND friend_id = CAST(:user_id AS uuid)"),
        {"friend_id": friend_id, "user_id": user_id}
    )
    
    db.commit()
    
    return MessageResponse(message="已删除好友")
