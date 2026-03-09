import { Play, BookOpen, Star, Sparkles } from 'lucide-react';
import './Tutorials.css';

const TUTORIALS = [
    {
        title: '如何在不同场合选择职场穿搭',
        desc: '从会议到日常工作，教你如何利用衣橱基础单品打造专业形象。',
        duration: '5 min',
        type: 'video',
        category: '职场时尚'
    },
    {
        title: '胶囊衣橱打造入门',
        desc: '用30件单品解决一年四季的搭配烦恼。',
        duration: '8 min',
        type: 'course',
        category: '极简主义'
    },
    {
        title: '数字人形象展示：2026 春季趋势',
        desc: '观看我们的数字模特展示本季最热门的穿搭组合。',
        duration: '10 min',
        type: 'showcase',
        category: '趋势报告'
    }
];

export default function Tutorials() {
    return (
        <div className="tutorials-page">
            <div className="page-container">
                <header className="tutorials-header animate-fadeInUp">
                    <div className="hero-banner glass-card">
                        <img
                            src="file:///C:/Users/Administrator/.gemini/antigravity/brain/28c3d485-02c2-4b66-9672-f3ddcf525abe/fashion_tutorial_hero_1772617318289.png"
                            alt="Tutorial Hero"
                        />
                        <div className="hero-overlay">
                            <span className="badge badge-purple">New</span>
                            <h1 className="text-display">Style Masterclass</h1>
                            <p>掌握穿搭艺术，释放你的独特魅力</p>
                        </div>
                    </div>
                </header>

                <div className="tutorials-grid">
                    {TUTORIALS.map((t, i) => (
                        <div key={i} className="tutorial-card glass-card animate-fadeInUp" style={{ animationDelay: `${i * 100}ms` }}>
                            <div className="card-media">
                                {t.type === 'video' ? <Play size={24} /> : <BookOpen size={24} />}
                                <div className="media-placeholder" />
                            </div>
                            <div className="card-content">
                                <span className="card-cat">{t.category}</span>
                                <h3>{t.title}</h3>
                                <p className="text-muted">{t.desc}</p>
                                <div className="card-footer">
                                    <span className="duration"><Star size={14} /> {t.duration}</span>
                                    <button className="btn btn-ghost btn-sm">立即学习</button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="showcase-section glass-card animate-fadeInUp">
                    <div className="showcase-text">
                        <Sparkles size={32} className="text-gradient" />
                        <h2 className="text-display">数字穿搭实验室</h2>
                        <p>探索 AI 技术在时尚领域的前沿应用。从 3D 建模到智能推荐，为您提供全方位的数字化体验。</p>
                        <button className="btn btn-primary">进入虚拟实验室</button>
                    </div>
                </div>
            </div>
        </div>
    );
}
