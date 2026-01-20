import React, { useState, useRef } from 'react';
import { CheckCircle, Trash2, XCircle } from 'lucide-react';

interface SwipeableTaskCardProps {
    children: React.ReactNode;
    onComplete: () => void;
    onDelete: () => void;
    isCompleted?: boolean;
}

/**
 * 可滑动任务卡片组件
 * - 向右滑动：完成任务
 * - 向左滑动：显示删除按钮
 */
const SwipeableTaskCard: React.FC<SwipeableTaskCardProps & { actionLeft?: 'delete' | 'reject'; onReject?: () => void; className?: string; onClick?: () => void }> = ({
    children,
    onComplete,
    onDelete,
    onReject,
    actionLeft = 'delete',
    isCompleted = false,
    className = '',
    onClick
}) => {
    const [swipeX, setSwipeX] = useState(0);
    const [isSwiping, setIsSwiping] = useState(false);
    const startXRef = useRef(0);
    const containerRef = useRef<HTMLDivElement>(null);

    // 滑动阈值：超过此值触发操作
    const COMPLETE_THRESHOLD = 80;
    const ACTION_THRESHOLD = -60;

    const handleTouchStart = (e: React.TouchEvent) => {
        startXRef.current = e.touches[0].clientX;
        setIsSwiping(true);
    };

    const handleTouchMove = (e: React.TouchEvent) => {
        if (!isSwiping) return;
        const currentX = e.touches[0].clientX;
        const diff = currentX - startXRef.current;
        // 限制滑动范围
        const limitedDiff = Math.max(-100, Math.min(120, diff));
        setSwipeX(limitedDiff);
    };

    const handleTouchEnd = () => {
        if (!isSwiping) return;
        setIsSwiping(false);

        if (swipeX > COMPLETE_THRESHOLD) {
            // 触发完成
            onComplete();
        } else if (swipeX < ACTION_THRESHOLD) {
            // 左滑操作触发
            if (actionLeft === 'reject' && onReject) {
                // 拒绝：复位并触发回调（通常会打开输入框）
                setSwipeX(0); // 立即复位
                onReject();
                return;
            } else {
                // 删除：保持在显示删除按钮的位置
                setSwipeX(-60);
                return;
            }
        }
        // 复位
        setSwipeX(0);
    };

    const handleDeleteClick = () => {
        onDelete();
        setSwipeX(0);
    };

    const handleRejectClick = () => {
        if (onReject) {
            onReject();
            setSwipeX(0);
        }
    };

    // 点击卡片时复位
    const handleCardClick = () => {
        if (swipeX !== 0) {
            setSwipeX(0);
        } else if (onClick) {
            onClick();
        }
    };

    return (
        <div className="relative overflow-hidden rounded-[28px]" ref={containerRef}>
            {/* 背景层 - 完成提示 */}
            <div
                className={`absolute inset-0 flex items-center justify-start pl-6 rounded-[28px] transition-colors ${swipeX > COMPLETE_THRESHOLD ? 'bg-emerald-500' : 'bg-emerald-400'
                    }`}
            >
                <CheckCircle className="w-8 h-8 text-white" />
                <span className="ml-3 text-white font-black text-sm">完成</span>
            </div>

            {/* 背景层 - 左滑操作 (删除 或 拒绝) */}
            <div className={`absolute inset-0 flex items-center justify-end pr-4 rounded-[28px] ${actionLeft === 'reject' ? 'bg-rose-100' : 'bg-rose-500'}`}>
                {actionLeft === 'reject' ? (
                    <button
                        onClick={handleRejectClick}
                        className="flex items-center gap-2 text-rose-600 font-black text-sm px-4 py-2"
                    >
                        <XCircle className="w-5 h-5" />
                        拒绝
                    </button>
                ) : (
                    <button
                        onClick={handleDeleteClick}
                        className="flex items-center gap-2 text-white font-black text-sm px-4 py-2"
                    >
                        <Trash2 className="w-5 h-5" />
                        删除
                    </button>
                )}
            </div>

            {/* 前景层 - 卡片内容 */}
            <div
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                onClick={handleCardClick}
                style={{
                    transform: `translateX(${swipeX}px)`,
                    transition: isSwiping ? 'none' : 'transform 0.3s ease-out'
                }}
                className={`relative ${className || 'bg-white'} ${isCompleted ? 'opacity-40 grayscale' : ''}`}
            >
                {children}
            </div>
        </div>
    );
};

export default SwipeableTaskCard;
