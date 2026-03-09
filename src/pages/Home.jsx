import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Shirt, Sparkles, CalendarDays, Wand2, ChevronRight } from 'lucide-react';
import './Home.css';

const CARDS = [
    {
        title: '数字衣橱',
        desc: '收录你的每一件心爱单品，AI 自动分类整理',
        icon: Shirt,
        path: '/wardrobe',
        emoji: '👗',
        color: '#ffd6e0',
        accent: '#ffb6b9',
    },
    {
        title: '穿搭画板',
        desc: '像写手账一样穿搭，生成你的 OOTD 故事绘图',
        icon: Wand2,
        path: '/fitting-room',
        emoji: '✏️',
        color: '#d6eaff',
        accent: '#bae1ff',
    },
    {
        title: '穿搭日历',
        desc: '规划你的一周高光 OOTD，不再为穿什么发愁',
        icon: CalendarDays,
        path: '/calendar',
        emoji: '📅',
        color: '#d6ffd6',
        accent: '#baffc9',
    },
    {
        title: 'AI 造型顾问',
        desc: '私人 AI 专属搭配顾问，根据你的衣橱量身定制',
        icon: Sparkles,
        path: '/stylist',
        emoji: '✨',
        color: '#f0d6ff',
        accent: '#e8c5ff',
    },
];

export default function Home() {
    const navigate = useNavigate();
    const { user, isDemoMode } = useAuth();

    const greeting = () => {
        const h = new Date().getHours();
        if (h < 6) return '夜深了';
        if (h < 11) return '早上好';
        if (h < 14) return '午安';
        if (h < 18) return '下午好';
        return '晚上好';
    };

    const today = new Date().toLocaleDateString('zh-CN', {
        month: 'long', day: 'numeric', weekday: 'long'
    });

    return (
        <div className="home-page">
            {/* Hero Welcome */}
            <div className="home-hero animate-fadeInUp">
                <div className="home-greeting">
                    <span className="greeting-emoji">🌸</span>
                    <div>
                        <p className="greeting-date">{today}</p>
                        <h1 className="greeting-title">
                            {greeting()}，<span className="text-gradient">{user?.displayName || '时尚达人'}</span>
                            {isDemoMode && <span className="demo-tag">演示模式</span>}
                        </h1>
                        <p className="greeting-subtitle text-muted">今天打算穿什么？让我们一起来搭配吧 ✨</p>
                    </div>
                </div>
            </div>

            {/* Feature Cards Grid */}
            <div className="home-grid">
                {CARDS.map((card, i) => {
                    const Icon = card.icon;
                    return (
                        <div
                            key={card.path}
                            className="home-card glass-card"
                            style={{ '--card-color': card.color, '--card-accent': card.accent, animationDelay: `${i * 0.1}s` }}
                            onClick={() => navigate(card.path)}
                        >
                            <div className="home-card-bg" />
                            <div className="home-card-emoji">{card.emoji}</div>
                            <div className="home-card-icon">
                                <Icon size={28} strokeWidth={1.5} />
                            </div>
                            <h2 className="home-card-title">{card.title}</h2>
                            <p className="home-card-desc text-muted">{card.desc}</p>
                            <div className="home-card-arrow">
                                <ChevronRight size={20} />
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Quick Stats */}
            <div className="home-stats animate-fadeInUp">
                <div className="stat-pill glass-card">
                    <span className="stat-num">14</span>
                    <span className="stat-label">件单品</span>
                </div>
                <div className="stat-pill glass-card">
                    <span className="stat-num">3</span>
                    <span className="stat-label">套穿搭</span>
                </div>
                <div className="stat-pill glass-card">
                    <span className="stat-num">7</span>
                    <span className="stat-label">天日历</span>
                </div>
            </div>
        </div>
    );
}
