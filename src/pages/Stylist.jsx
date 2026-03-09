import { useState, useRef, useEffect, useMemo } from 'react';
import { Send, User, Bot, Sparkles, ChevronDown, Image as ImageIcon, X, Key } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { DEMO_ITEMS } from '../utils/demoData';
import { chatWithStylistStream, hasZhipuKey } from '../services/ZhipuService';
import { useWardrobe } from '../hooks/useWardrobe';
import { useToast } from '../contexts/ToastContext';
import './Stylist.css';

// Web API removed model selector

const QUICK_PROMPTS = [
    '明天去面试，推荐一套穿搭',
    '周末约会，帮我搭配',
    '今天气温20°C，穿什么好？',
    '我的衣橱缺少哪类单品？',
    '给我推荐一套通勤穿搭',
];

export default function Stylist() {
    const { isDemoMode } = useAuth();
    const navigate = useNavigate();
    const [input, setInput] = useState('');
    const [messages, setMessages] = useState([
        {
            role: 'assistant',
            content: `🌸 你好！我是你的 AI 私人时尚顾问。

${hasZhipuKey()
                    ? `✅ 智谱 AI 已连接，我已读取你的衣橱数据，可以给出基于真实单品的专属建议！`
                    : `⚠️ 当前使用演示模式（未配置 API Key），回复为预设响应。[点击配置真实 AI →](/settings)`
                }

你可以问我：**"明天有重要会议穿什么？"** 或 **"帮我搭配一套约会装"** 🎀`
        }
    ]);
    const [isTyping, setIsTyping] = useState(false);
    const [imgFile, setImgFile] = useState(null);
    const [imgPreview, setImgPreview] = useState(null);
    const scrollRef = useRef();
    const imgInputRef = useRef();

    const { items } = useWardrobe();
    const { success } = useToast();

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages, isTyping]);

    const handleImageSelect = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setImgFile(file);
        setImgPreview(URL.createObjectURL(file));
    };

    const clearImage = () => {
        setImgFile(null);
        setImgPreview(null);
        if (imgInputRef.current) imgInputRef.current.value = '';
    };

    const handleSend = async (msgText) => {
        const userMsg = (msgText || input).trim();
        if ((!userMsg && !imgFile) || isTyping) return;
        setInput('');

        // Build user message object
        let userMsgObj = { role: 'user', content: userMsg || '请分析这张图' };
        if (imgFile) {
            // Convert to base64
            const base64 = await fileToBase64(imgFile);
            userMsgObj.image = base64;
        }

        const displayMsg = {
            ...userMsgObj,
            imagePreview: imgPreview
        };
        setMessages(prev => [...prev, displayMsg]);
        setIsTyping(true);
        clearImage();

        if (!hasZhipuKey()) {
            // Fallback mock response with wardrobe context
            setTimeout(() => {
                const response = getMockResponse(userMsg, items);
                setMessages(prev => [...prev, { role: 'assistant', content: response }]);
                setIsTyping(false);
            }, 1200);
            return;
        }

        // Real streaming Gemini response
        try {
            // Build messages history for Gemini (excluding the initial greeting)
            const history = [...messages.slice(1), userMsgObj];
            let fullResponse = '';
            setMessages(prev => [...prev, { role: 'assistant', content: '' }]);

            for await (const chunk of chatWithStylistStream(history, items)) {
                fullResponse += chunk;
                setMessages(prev => {
                    const updated = [...prev];
                    updated[updated.length - 1] = { role: 'assistant', content: fullResponse };
                    return updated;
                });
            }
        } catch (e) {
            setMessages(prev => {
                const updated = [...prev];
                updated[updated.length - 1] = {
                    role: 'assistant',
                    content: `❌ ${e.message === 'NO_KEY' ? '请先配置 API Key' : e.message}`
                };
                return updated;
            });
        } finally {
            setIsTyping(false);
        }
    };

    // Render content (supports markdown + links + OOTD cards)
    const renderContent = (content) => {
        // Split by [OUTFIT: ...] 
        const parts = content.split(/(\[OUTFIT:[\s\S]*?\])/g);

        return parts.map((part, index) => {
            if (part.startsWith('[OUTFIT:') && part.endsWith(']')) {
                const idsObj = part.match(/\[OUTFIT:(.*?)\]/);
                if (!idsObj) return null;
                const ids = idsObj[1].split(',').map(i => i.trim());
                const outfitItems = ids.map(id => items.find(i => i.id === id)).filter(Boolean);

                if (outfitItems.length === 0) return <div key={index} className="text-muted" style={{ fontSize: '0.8rem' }}>[套装卡片：未找到对应的衣柜单品]</div>;

                return (
                    <div key={index} className="ai-outfit-card animate-fadeInUp">
                        <div className="outfit-imgs">
                            {outfitItems.slice(0, 4).map(it => (
                                <img key={it.id} src={it.imageUrl} alt={it.name} title={it.name} loading="lazy" />
                            ))}
                        </div>
                        <div className="outfit-actions">
                            <button className="btn btn-primary" onClick={() => {
                                // Add to calendar
                                const pending = JSON.parse(sessionStorage.getItem('pendingCalendarOutfit') || '[]');
                                pending.push({ id: Date.now(), name: `AI 推荐搭配`, items: outfitItems });
                                sessionStorage.setItem('pendingCalendarOutfit', JSON.stringify(pending));
                                success('已预备好！跳转日历去挑选日期吧');
                                navigate('/calendar');
                            }}>
                                📅 存入日历
                            </button>
                            <button className="btn" onClick={() => {
                                navigate('/fitting-room', { state: { preSelectOutfit: outfitItems } });
                            }}>
                                🪞 去试衣间
                            </button>
                        </div>
                    </div>
                );
            }

            // Normal text rendering (basic markdown)
            return <span key={index}>{
                part.split(/(\*\*.*?\*\*|\[.*?\]\(.*?\))/g).map((subPart, i) => {
                    if (subPart.startsWith('**') && subPart.endsWith('**')) {
                        return <strong key={i}>{subPart.slice(2, -2)}</strong>;
                    }
                    const linkMatch = subPart.match(/\[(.*?)\]\((.*?)\)/);
                    if (linkMatch) {
                        const [, text, href] = linkMatch;
                        return href.startsWith('/') ? (
                            <button key={i} className="inline-link-btn" onClick={() => navigate(href)}>{text}</button>
                        ) : (
                            <a key={i} href={href} target="_blank" rel="noreferrer" className="inline-link">{text}</a>
                        );
                    }
                    if (subPart.trim() === '') return null;
                    return <span key={i}>{subPart}</span>;
                })
            }</span>;
        });
    };

    return (
        <div className="stylist-page">
            <div className="stylist-container glass-card animate-fadeInUp">
                {/* Header */}
                <header className="stylist-header">
                    <div className="stylist-title-group">
                        <Sparkles size={22} style={{ color: 'var(--clr-primary)', animation: 'float 3s ease-in-out infinite' }} />
                        <h1 className="text-display stylist-title">
                            AI <span className="text-gradient">造型顾问</span>
                        </h1>
                        <span className={`stylist-status-badge ${hasZhipuKey() ? 'active' : 'inactive'}`}>
                            {hasZhipuKey() ? '● 智谱 AI' : '● 演示'}
                        </span>
                    </div>
                    <div className="stylist-header-right">
                        {/* 智谱 AI 4.0 视觉模型集成 */}
                    </div>
                </header>

                {/* Quick Prompts */}
                <div className="quick-prompts">
                    {QUICK_PROMPTS.map(prompt => (
                        <button
                            key={prompt}
                            className="quick-prompt-btn"
                            onClick={() => handleSend(prompt)}
                            disabled={isTyping}
                        >
                            {prompt}
                        </button>
                    ))}
                </div>

                {/* Chat Window */}
                <div className="chat-window" ref={scrollRef}>
                    {messages.map((m, i) => (
                        <div key={i} className={`message-row ${m.role}`}>
                            <div className="message-avatar">
                                {m.role === 'assistant'
                                    ? <Sparkles size={15} />
                                    : <User size={15} />}
                            </div>
                            <div className="message-bubble">
                                {m.imagePreview && (
                                    <img src={m.imagePreview} alt="用户图片" className="msg-image" />
                                )}
                                <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>
                                    {renderContent(m.content || '')}
                                    {i === messages.length - 1 && m.role === 'assistant' && isTyping && (
                                        <span className="typing-cursor">▋</span>
                                    )}
                                </p>
                            </div>
                        </div>
                    ))}
                    {isTyping && messages[messages.length - 1]?.role === 'user' && (
                        <div className="message-row assistant">
                            <div className="message-avatar"><Sparkles size={15} /></div>
                            <div className="message-bubble typing-bubble">
                                <span /><span /><span />
                            </div>
                        </div>
                    )}
                </div>

                {/* Image Preview */}
                {imgPreview && (
                    <div className="img-preview-bar">
                        <img src={imgPreview} alt="待发送图片" />
                        <button className="img-preview-remove" onClick={clearImage}><X size={14} /></button>
                        <span className="text-muted" style={{ fontSize: '0.8rem' }}>图片将随消息发送</span>
                    </div>
                )}

                {/* Input Row */}
                <form className="chat-input-row" onSubmit={(e) => { e.preventDefault(); handleSend(); }}>
                    <button
                        type="button"
                        className="btn btn-ghost img-upload-btn"
                        onClick={() => imgInputRef.current?.click()}
                        title="上传穿搭照片"
                    >
                        <ImageIcon size={18} />
                    </button>
                    <input
                        type="file" ref={imgInputRef} accept="image/*"
                        style={{ display: 'none' }} onChange={handleImageSelect}
                    />
                    <input
                        className="input-field chat-input"
                        type="text"
                        value={input}
                        onChange={e => setInput(e.target.value)}
                        placeholder={hasZhipuKey() ? '描述场合、天气或心情...' : '演示模式：输入问题体验回复'}
                        disabled={isTyping}
                    />
                    <button
                        type="submit"
                        className="btn btn-primary send-btn"
                        disabled={(!input.trim() && !imgFile) || isTyping}
                    >
                        <Send size={16} />
                    </button>
                </form>
            </div>
        </div>
    );
}

// ── Fallback mock (no API key) ─────────────────────────────────────────────
function getMockResponse(msg, items) {
    const m = msg.toLowerCase();
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const tops = items.filter(i => i.category === 'tops');
    const bottoms = items.filter(i => i.category === 'bottoms');
    const shoes = items.filter(i => i.category === 'shoes');
    const t = pick(tops)?.name || '白色衬衫';
    const b = pick(bottoms)?.name || '黑色西装裤';
    const s = pick(shoes)?.name || '皮鞋';

    if (m.includes('面试') || m.includes('工作')) {
        return `💼 **职场穿搭推荐**\n\n建议：**${t}** + **${b}** + **${s}**\n\n干练知性，第一印象极佳！颜色控制在3种以内更显专业~\n\n⚠️ *配置智谱 API Key 后可获得基于你真实衣橱的个性化建议*`;
    }
    if (m.includes('约会')) {
        return `💕 **约会造型推荐**\n\n建议：选择衣橱中最有女人味/男人味的单品。法式连衣裙或优雅衬衫都是约会必备！\n\n记得香水和少量首饰加分满满 ✨`;
    }
    return `✨ 根据你的衣橱，我建议：**${t}** + **${b}**，简约有型！\n\n配置智谱 API Key 后，我可以基于你的真实衣橱给出更精准的个性化建议哦~ 🌸`;
}

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}
