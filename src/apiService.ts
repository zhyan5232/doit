/**
 * API 服务层
 * 封装所有后端 API 请求
 */

// 后端 API 基础地址
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

// 获取存储的 token
const getToken = (): string | null => {
    return localStorage.getItem('ganleme_token');
};

// 保存 token
export const setToken = (token: string): void => {
    localStorage.setItem('ganleme_token', token);
};

// 清除 token
export const clearToken = (): void => {
    localStorage.removeItem('ganleme_token');
};

// 通用请求方法
async function request<T>(
    endpoint: string,
    options: RequestInit = {}
): Promise<T> {
    const token = getToken();

    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(options.headers as Record<string, string>),
    };

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers,
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({ detail: '请求失败' }));
        throw new Error(error.detail || '请求失败');
    }

    return response.json();
}

// ============ 类型定义 ============

export interface RingtoneData {
    name: string;
    url: string;
    type: 'default' | 'custom';
}

export interface UserData {
    id: string;
    user_code: string;
    nickname: string;
    contact?: string;
    avatar?: string;
    ringtone?: RingtoneData;
    created_at?: string;
}

export interface LoginResponse {
    access_token: string;
    token_type: string;
    user: UserData;
}

export interface TaskData {
    id: string;
    content: string;
    reminder_time: string;
    is_completed: boolean;
    is_notified: boolean;
    category: 'work' | 'personal' | 'urgent' | 'entertainment' | 'other';
    status?: 'pending' | 'in_progress' | 'completed' | 'verified' | 'rejected';
    rejected_reason?: string;
    is_recurring_hourly: boolean;
    sender_id: string;
    sender_name: string;
    receiver_ids: string[];
    created_at: string;
}

export interface FriendData {
    id: string;
    user_id: string;
    user_code: string;
    nickname: string;
    remark?: string;
    created_at: string;
}

export interface FriendRequestData {
    id: string;
    from_id: string;
    from_nickname: string;
    to_id: string;
    to_nickname: string;
    status: 'pending' | 'accepted' | 'rejected';
    direction: 'incoming' | 'outgoing';
    created_at: string;
}

// ============ 认证 API ============

export const authApi = {
    /**
     * 用户注册
     */
    register: async (nickname: string, contact: string, password: string): Promise<LoginResponse> => {
        return request<LoginResponse>('/auth/register', {
            method: 'POST',
            body: JSON.stringify({ nickname, contact, password }),
        });
    },

    /**
     * 用户登录
     */
    login: async (account: string, password: string): Promise<LoginResponse> => {
        return request<LoginResponse>('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ account, password }),
        });
    },
};

// ============ 用户 API ============

export const userApi = {
    /**
     * 获取当前用户信息
     */
    getMe: async (): Promise<UserData> => {
        return request<UserData>('/users/me');
    },

    /**
     * 更新当前用户信息
     */
    updateMe: async (data: {
        nickname?: string;
        avatar?: string;
        ringtone?: RingtoneData;
    }): Promise<UserData> => {
        return request<UserData>('/users/me', {
            method: 'PUT',
            body: JSON.stringify(data),
        });
    },

    /**
     * 搜索用户（通过 user_code）
     */
    search: async (code: string): Promise<{ user_code: string; nickname: string }> => {
        return request<{ user_code: string; nickname: string }>(`/users/search?code=${encodeURIComponent(code)}`);
    },
};

// ============ 任务 API ============

export const taskApi = {
    /**
     * 创建任务
     */
    create: async (data: {
        content: string;
        reminder_time: string;
        category: string;
        receiver_ids?: string[];
        is_recurring_hourly?: boolean;
        id?: string;
    }): Promise<TaskData> => {
        return request<TaskData>('/tasks', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    },

    /**
     * 获取任务列表
     */
    getList: async (params?: {
        category?: string;
        is_completed?: boolean;
        sort_by?: string;
    }): Promise<{ tasks: TaskData[]; total: number }> => {
        const searchParams = new URLSearchParams();
        if (params?.category) searchParams.set('category', params.category);
        if (params?.is_completed !== undefined) searchParams.set('is_completed', String(params.is_completed));
        if (params?.sort_by) searchParams.set('sort_by', params.sort_by);

        const query = searchParams.toString();
        return request<{ tasks: TaskData[]; total: number }>(`/tasks${query ? `?${query}` : ''}`);
    },

    /**
     * 更新任务
     */
    update: async (taskId: string, data: {
        content?: string;
        reminder_time?: string;
        category?: string;
        is_completed?: boolean;
        is_notified?: boolean;
        status?: string;
        rejected_reason?: string;
    }): Promise<TaskData> => {
        return request<TaskData>(`/tasks/${taskId}`, {
            method: 'PUT',
            body: JSON.stringify(data),
        });
    },

    /**
     * 删除任务
     */
    delete: async (taskId: string): Promise<{ message: string; success: boolean }> => {
        return request<{ message: string; success: boolean }>(`/tasks/${taskId}`, {
            method: 'DELETE',
        });
    },
};

// ============ 好友 API ============

export const friendApi = {
    /**
     * 发送好友申请
     */
    sendRequest: async (targetUserCode: string): Promise<{ message: string; success: boolean }> => {
        return request<{ message: string; success: boolean }>('/friends/request', {
            method: 'POST',
            body: JSON.stringify({ target_user_code: targetUserCode }),
        });
    },

    /**
     * 获取好友申请列表
     */
    getRequests: async (): Promise<{ requests: FriendRequestData[]; total: number }> => {
        return request<{ requests: FriendRequestData[]; total: number }>('/friends/requests');
    },

    /**
     * 接受好友申请
     */
    acceptRequest: async (requestId: string): Promise<{ message: string; success: boolean }> => {
        return request<{ message: string; success: boolean }>(`/friends/requests/${requestId}/accept`, {
            method: 'POST',
            body: JSON.stringify({}),
        });
    },

    /**
     * 拒绝好友申请
     */
    rejectRequest: async (requestId: string): Promise<{ message: string; success: boolean }> => {
        return request<{ message: string; success: boolean }>(`/friends/requests/${requestId}/reject`, {
            method: 'POST',
            body: JSON.stringify({}),
        });
    },

    /**
     * 获取好友列表
     */
    getList: async (): Promise<{ friends: FriendData[]; total: number }> => {
        return request<{ friends: FriendData[]; total: number }>('/friends');
    },

    /**
     * 修改好友备注
     */
    updateRemark: async (friendshipId: string, remark: string): Promise<FriendData> => {
        return request<FriendData>(`/friends/${friendshipId}/remark`, {
            method: 'PUT',
            body: JSON.stringify({ remark }),
        });
    },

    /**
     * 删除好友
     */
    delete: async (friendshipId: string): Promise<{ message: string; success: boolean }> => {
        return request<{ message: string; success: boolean }>(`/friends/${friendshipId}`, {
            method: 'DELETE',
        });
    },
};
