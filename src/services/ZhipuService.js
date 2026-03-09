/**
 * ZhipuService.js
 * 替代 GeminiService，使用智谱AI (GLM-4V) 处理：
 * - 衣物图片识别自动打标签
 * - AI 造型顾问对话（流式）
 */

const ZHIPU_BASE = 'https://open.bigmodel.cn/api/paas/v4';
const API_KEY = import.meta.env.VITE_ZHIPU_API_KEY || '';

// ── 衣物图片识别 ───────────────────────────────────────────────────────
export async function analyzeClothingImage(file) {
    if (!API_KEY) throw new Error('NO_KEY');

    const base64 = await fileToBase64(file);
    const mimeType = file.type || 'image/jpeg';

    const prompt = `你是专业时装分析师。请识别这件衣物，只返回严格的JSON，不要任何其他文字：
{
  "name": "衣物的中文常见名称（如 黑色皮质夹克、高腰牛仔裤）",
  "category": "必须为以下之一: tops/bottoms/outerwear/dresses/shoes/bags/accessories",
  "brand": "品牌名（看得出来才写，不确定写null）",
  "color": "主色调（中文，如 黑色/米白色/深蓝色）",
  "style": "必须为以下之一: casual/formal/sport/elegant/streetwear/vintage/minimalist",
  "season": "必须为以下之一: spring/summer/autumn/winter/all",
  "occasion": "必须为以下之一: daily/work/date/travel/party/sport/homewear",
  "material": "面料描述（如 棉质/真丝/牛仔布）"
}`;

    const resp = await fetch(`${ZHIPU_BASE}/chat/completions`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${API_KEY}`
        },
        body: JSON.stringify({
            model: 'glm-4v-flash',
            messages: [{
                role: 'user',
                content: [
                    { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64}` } },
                    { type: 'text', text: prompt }
                ]
            }],
            max_tokens: 512,
            temperature: 0.05
        })
    });

    if (!resp.ok) {
        const err = await resp.json();
        throw new Error(err.error?.message || '识别失败');
    }

    const data = await resp.json();
    const rawText = data.choices?.[0]?.message?.content || '{}';
    const jsonText = rawText.replace(/^```json\s*|\s*```$/g, '').trim();
    try {
        return JSON.parse(jsonText);
    } catch {
        return {};
    }
}

// ── AI 造型顾问流式对话 ────────────────────────────────────────────────
export async function* chatWithStylistStream(messages, wardrobeItems) {
    if (!API_KEY) throw new Error('NO_KEY');

    // 衣橱数据上下文 - 包含 ID 以便生成套装卡片
    const itemsSummary = wardrobeItems.slice(0, 30).map(
        i => `[ID:${i.id}] ${i.name}（类型:${i.category}, 颜色:${i.color || '未知'}, 风格:${i.style || '未知'}, 场合:${i.occasion || '未知'}）`
    ).join('\n');

    const systemText = `你是一位专业中文时尚造型师，性格温柔亲切，精通现代时尚潮流。
用户的数字衣橱现有以下单品（ID和名称）：
${itemsSummary || '（暂无单品，请引导用户先上传衣物）'}

回答要求：
- 亲切自然，像好朋友给建议，适当使用 emoji
- 当你推荐一套搭配时，必须在回复中包含格式：[OUTFIT: id1, id2, id3]（用衣物ID）
- 每套搭配只输出一个[OUTFIT]标记，可以有多套
- 在[OUTFIT]后面加一句话说明这套搭配的场合和风格
- 只使用用户衣橱中真实存在的衣物（用上面列出的ID）
- 若用户没有足够单品，可以用文字建议补充购买
- 中文回复`;

    const zhipuMessages = [
        { role: 'system', content: systemText },
        ...messages.map(m => ({
            role: m.role === 'user' ? 'user' : 'assistant',
            content: m.content
        }))
    ];

    const resp = await fetch(`${ZHIPU_BASE}/chat/completions`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${API_KEY}`
        },
        body: JSON.stringify({
            model: 'glm-4-flash',
            messages: zhipuMessages,
            stream: true,
            max_tokens: 1024,
            temperature: 0.7
        })
    });

    if (!resp.ok) {
        const err = await resp.json();
        throw new Error(err.error?.message || 'AI 回复失败');
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const jsonStr = line.slice(6).trim();
            if (!jsonStr || jsonStr === '[DONE]') continue;
            try {
                const chunk = JSON.parse(jsonStr);
                const text = chunk.choices?.[0]?.delta?.content;
                if (text) yield text;
            } catch { /* ignore */ }
        }
    }
}

export function hasZhipuKey() {
    return !!API_KEY;
}

// ── Utilities ──────────────────────────────────────────────────────────
function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}
