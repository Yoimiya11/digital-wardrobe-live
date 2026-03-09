import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { Sparkles, RefreshCw, ChevronDown, Cloud, ThermometerSun, Wind } from 'lucide-react';
import { OCCASIONS, STYLES, SEASONS, CATEGORIES, COLORS, getLabel, getEmoji } from '../utils/constants';
import './Recommend.css';

/* ── Outfit Collage Card ── */
function OutfitCollage({ outfit, label }) {
    const slots = [
        { key: 'outerwear', label: '外套', fallback: 'tops' },
        { key: 'tops', label: '上衣' },
        { key: 'bottoms', label: '下装' },
        { key: 'shoes', label: '鞋子' },
        { key: 'bags', label: '包包' },
        { key: 'accessories', label: '配饰' },
    ];

    const present = slots.filter(s => outfit[s.key]);

    return (
        <div className="collage-card glass-card animate-fadeInUp">
            <div className="collage-header">
                <span className="collage-label">{label}</span>
            </div>
            <div className="collage-grid">
                {slots.map(({ key, label: slotLabel, fallback }) => {
                    const item = outfit[key];
                    if (!item && !['tops', 'bottoms', 'shoes'].includes(key)) return null;

                    return (
                        <div key={key} className={`collage-slot ${!item ? 'is-placeholder' : ''}`}>
                            <div className="collage-img-wrap">
                                {item ? (
                                    <img src={item.imageUrl} alt={item.name} className="collage-img" />
                                ) : (
                                    <div className="collage-placeholder">
                                        <Sparkles size={24} style={{ opacity: 0.2 }} />
                                    </div>
                                )}
                            </div>
                            <p className="collage-slot-label">{slotLabel}</p>
                            <p className="collage-slot-name">{item ? item.name : `待添加${slotLabel}`}</p>
                        </div>
                    );
                })}
            </div>
            {present.length === 0 && (
                <div className="collage-empty">
                    <p>该推荐组合暂无匹配单品</p>
                </div>
            )}
        </div>
    );
}

/* ── Recommendation Engine ── */
function generateOutfit(items, { season, occasion, style }) {
    const filterSeasonFn = (item) =>
        item.season === season || item.season === 'all';

    const pool = items.filter(filterSeasonFn);

    const pick = (cat) =>
        pool.filter(i => i.category === cat)
            .sort(() => Math.random() - 0.5)[0] || null;

    // Bias toward style when possible
    const pickStyled = (cat) => {
        const styled = pool.filter(i => i.category === cat && i.style === style);
        const fallback = pool.filter(i => i.category === cat);
        const candidates = styled.length > 0 ? styled : fallback;
        return candidates.sort(() => Math.random() - 0.5)[0] || null;
    };

    const isFormal = occasion === 'work';
    const isSport = occasion === 'sport';

    return {
        outerwear: pick('outerwear'),
        tops: pickStyled('tops'),
        bottoms: isSport ? pick('bottoms') : pickStyled('bottoms'),
        dresses: (!isSport && !isFormal) ? pick('dresses') : null,
        shoes: pick('shoes'),
        bags: pick('bags'),
        accessories: pick('accessories'),
    };
}

/* ── Seasonal Weather Display ── */
const SEASON_WEATHER = {
    spring: { icon: '🌸', temp: '15~22°C', desc: '温暖微风，适合清新穿搭' },
    summer: { icon: '☀️', temp: '28~38°C', desc: '高温炎热，轻薄透气为主' },
    autumn: { icon: '🍂', temp: '10~20°C', desc: '凉爽宜人，叠穿感最佳' },
    winter: { icon: '❄️', temp: '-5~10°C', desc: '寒冷干燥，保暖加厚首选' },
};

/* ── Main Page ── */
export default function Recommend() {
    const { user } = useAuth();
    const { error } = useToast();
    const { items, loading } = useWardrobeContext();
    const [generating, setGenerating] = useState(false);
    const [outfits, setOutfits] = useState([]);

    // Detect current season automatically
    const month = new Date().getMonth() + 1;
    const autoSeason = month >= 3 && month <= 5 ? 'spring'
        : month >= 6 && month <= 8 ? 'summer'
            : month >= 9 && month <= 11 ? 'autumn' : 'winter';

    const [params, setParams] = useState({
        season: autoSeason,
        occasion: 'daily',
        style: 'casual',
        count: 3,
    });

    // Listen for AI Stylist suggestions
    useEffect(() => {
        const handleAiSuggest = (e) => {
            const { style, occasion, season } = e.detail;
            setParams(p => ({
                ...p,
                style: style || p.style,
                occasion: occasion || p.occasion,
                season: season || p.season
            }));
            // Auto-trigger generation after a short delay
            setTimeout(handleGenerate, 500);
        };
        window.addEventListener('ai-style-suggest', handleAiSuggest);
        return () => window.removeEventListener('ai-style-suggest', handleAiSuggest);
    }, [items]);

    const handleGenerate = () => {
        if (items.length < 2) {
            error('衣橱里的单品太少了，至少需要 2 件才能搭配哦！');
            return;
        }
        setGenerating(true);
        setOutfits([]);
        setTimeout(() => {
            const results = Array.from({ length: params.count }, (_, i) =>
                generateOutfit(items, params)
            );
            setOutfits(results);
            setGenerating(false);
        }, 800);
    };

    const weather = SEASON_WEATHER[params.season];

    const ParamSelect = ({ label, name, options }) => (
        <div className="param-group">
            <label className="input-label">{label}</label>
            <select
                className="input-field"
                value={params[name]}
                onChange={e => setParams(p => ({ ...p, [name]: e.target.value }))}
            >
                {options.map(o => (
                    <option key={o.value} value={o.value}>{o.emoji} {o.label}</option>
                ))}
            </select>
        </div>
    );

    return (
        <div className="recommend-page">
            <div className="page-container">

                {/* Hero */}
                <div className="recommend-hero animate-fadeInUp">
                    <div className="recommend-hero-text">
                        <h1 className="recommend-title text-display">
                            今天穿<span className="text-gradient">什么？</span>
                        </h1>
                        <p className="text-muted recommend-subtitle">
                            告诉我你的场合和风格，AI 为你搭配完美造型
                        </p>
                    </div>

                    {/* Weather Card */}
                    <div className="weather-card glass-card">
                        <div className="weather-icon">{weather.icon}</div>
                        <div className="weather-info">
                            <span className="weather-temp">{weather.temp}</span>
                            <span className="weather-desc">{weather.desc}</span>
                        </div>
                    </div>
                </div>

                {/* Control Panel */}
                <div className="recommend-panel glass-card animate-fadeInUp">
                    <h3 className="panel-title">
                        <Sparkles size={18} />
                        设定穿搭条件
                    </h3>
                    <div className="param-grid">
                        <ParamSelect
                            label="季节"
                            name="season"
                            options={SEASONS.filter(s => s.value !== 'all')}
                        />
                        <ParamSelect label="场合" name="occasion" options={OCCASIONS} />
                        <ParamSelect label="风格偏好" name="style" options={STYLES} />
                        <div className="param-group">
                            <label className="input-label">方案数量</label>
                            <select
                                className="input-field"
                                value={params.count}
                                onChange={e => setParams(p => ({ ...p, count: Number(e.target.value) }))}
                            >
                                <option value={1}>1 套</option>
                                <option value={2}>2 套</option>
                                <option value={3}>3 套</option>
                            </select>
                        </div>
                    </div>

                    <button
                        className="btn btn-primary recommend-btn"
                        onClick={handleGenerate}
                        disabled={generating || loading}
                    >
                        {generating ? (
                            <> <span className="spinner" style={{ width: 18, height: 18, borderWidth: 2 }} /> 搭配中... </>
                        ) : (
                            <> <Sparkles size={18} /> 为我搭配 </>
                        )}
                    </button>
                </div>

                {/* Results */}
                {outfits.length > 0 && (
                    <div className="recommend-results animate-fadeIn">
                        <div className="results-header">
                            <h2 className="text-display results-title">AI 搭配方案</h2>
                            <button className="btn btn-ghost" onClick={handleGenerate}>
                                <RefreshCw size={15} /> 重新搭配
                            </button>
                        </div>
                        <div className="results-grid">
                            {outfits.map((outfit, i) => (
                                <OutfitCollage
                                    key={i}
                                    outfit={outfit}
                                    label={`方案 ${i + 1}`}
                                />
                            ))}
                        </div>
                    </div>
                )}

                {/* Empty wardrobe hint */}
                {!loading && items.length === 0 && (
                    <div className="recommend-empty glass-card animate-fadeInUp">
                        <span style={{ fontSize: '3rem' }}>👗</span>
                        <h3>你的衣橱还没有单品</h3>
                        <p className="text-muted">先去「我的衣橱」上传几件衣服，AI 才能为你进行搭配！</p>
                    </div>
                )}
            </div>
        </div>
    );
}
