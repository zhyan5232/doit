/**
 * 阿里云通义千问 AI 服务
 * 替代 Google Gemini，用于自然语言任务解析
 */

// 通义千问 API 配置
const DASHSCOPE_API_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';

/**
 * 调用通义千问 API 解析自然语言任务
 * @param input 用户输入的自然语言描述
 * @param dateContext 可选的日期上下文
 * @returns 解析后的任务信息
 */
export const parseTaskFromNaturalLanguage = async (input: string, dateContext?: string) => {
    const apiKey = import.meta.env.VITE_DASHSCOPE_API_KEY;

    if (!apiKey) {
        throw new Error('请配置 VITE_DASHSCOPE_API_KEY 环境变量');
    }

    const now = new Date();
    const currentTimeStr = now.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' });

    const systemPrompt = `你是一个智能任务管理助手。用户的输入是口语化的任务描述。
你的任务是提取：
1. 具体的任务内容 (task)
2. 提醒的具体时间 (time)，必须转换为 ISO 8601 格式的字符串。
   - 如果用户说"16号"，而当前是14号，请计算出正确的年月。
   - **重要默认规则**：如果用户提到了日期（如"明天"、"后天"、"周五"）但**没有明确指出具体几点**：
     - 如果语境或词汇涉及"上午"，时间强制设为该日期的 08:00:00。
     - 如果语境或词汇涉及"下午"或"晚上"，时间强制设为该日期的 14:00:00。
     - 如果完全没有指明上下午（如只说"明天开会"），默认强制设为该日期的 08:00:00。
3. 任务分类 (category): 从 [work, personal, urgent, entertainment, other] 中选一个。
4. 是否有明确的时间描述 (isTimeExplicit): 
   - 如果用户输入包含具体的点位（如"3点"、"15:30"）或具体的日期，则为 true。

当前系统时间为: ${currentTimeStr}。
${dateContext ? `UI界面当前预选的日期为: ${dateContext}。` : ''}

必须只返回 JSON 格式数据，不要有任何其他文字。返回格式如下：
{"task": "任务内容", "time": "2026-01-20T08:00:00", "category": "work", "isTimeExplicit": true}`;

    try {
        const response = await fetch(DASHSCOPE_API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
                model: 'qwen-turbo',
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: input }
                ],
                response_format: { type: 'json_object' }
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.message || `API 请求失败: ${response.status}`);
        }

        const data = await response.json();
        const content = data.choices?.[0]?.message?.content;

        if (!content) {
            throw new Error('AI 返回内容为空');
        }

        // 解析 JSON 响应
        const result = JSON.parse(content.trim());

        // 验证必要字段
        if (!result.task || !result.time || !result.category) {
            throw new Error('AI 返回数据格式不完整');
        }

        return {
            task: result.task,
            time: result.time,
            category: result.category,
            isTimeExplicit: result.isTimeExplicit ?? false
        };
    } catch (error) {
        console.error('通义千问 API 调用失败:', error);
        throw error;
    }
};
