import { useState, useEffect } from 'react';
import { CalendarDays, Plus, Trash2, ChevronLeft, ChevronRight, X, Shirt, Check } from 'lucide-react';
import { useToast } from '../contexts/ToastContext';
import { useAuth } from '../contexts/AuthContext';
import { useWardrobe } from '../hooks/useWardrobe';
import { getCalendarDB, setCalendarDB } from '../utils/db';
import './Calendar.css';

const DAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

function getWeekDates(offset = 0) {
    const now = new Date();
    const dayOfWeek = now.getDay(); // 0=Sun
    const monday = new Date(now);
    monday.setDate(now.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1) + offset * 7);
    return DAYS.map((_, i) => {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        return d;
    });
}

export default function Calendar() {
    const { user, isDemoMode } = useAuth();
    const { success, info, error: toastError } = useToast();
    const [weekOffset, setWeekOffset] = useState(0);
    const [outfitMap, setOutfitMap] = useState({}); // key: dateString, value: [{items, name}]
    const [showPicker, setShowPicker] = useState(null); // dateString when picker is open
    const [selectedItems, setSelectedItems] = useState([]);
    const [pendingOutfitInfo, setPendingOutfitInfo] = useState(null);
    const [viewOutfit, setViewOutfit] = useState(null); // 【修复 P1-4】大图查看的 outfit 对象

    const weekDates = getWeekDates(weekOffset);
    const { items } = useWardrobe();

    // Setup Local DB for CalendarPlans
    useEffect(() => {
        if (!user?.uid || isDemoMode) return;
        const loadCalendar = async () => {
            try {
                const map = await getCalendarDB(user.uid);
                setOutfitMap(map || {});
            } catch (err) {
                console.error("Calendar load error", err);
            }
        };
        loadCalendar();
    }, [user?.uid, isDemoMode]);

    // Load pending outfits from AI Stylist / FittingRoom
    useEffect(() => {
        const pending = JSON.parse(sessionStorage.getItem('pendingCalendarOutfit') || '[]');
        if (pending.length > 0) {
            sessionStorage.removeItem('pendingCalendarOutfit');
            const latestOutfit = pending[pending.length - 1]; // Take the last added
            if (latestOutfit && latestOutfit.items) {
                setSelectedItems(latestOutfit.items);
                setPendingOutfitInfo({
                    illustrationUrl: latestOutfit.illustrationUrl,
                    realTryOnUrl: latestOutfit.realTryOnUrl
                });
                // Default open for today
                setShowPicker(new Date().toLocaleDateString('zh-CN'));
                info(`AI 推荐的穿搭手账已就绪！请确认日期并保存。`);
            }
        }
    }, []);

    const dateKey = (date) => date.toLocaleDateString('zh-CN');

    const addOutfit = async (date) => {
        if (selectedItems.length === 0) {
            info('请先从衣橱中选择单品！');
            return;
        }
        const outfit = {
            id: Date.now(),
            name: `OOTD ${new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`,
            items: [...selectedItems],
            illustrationUrl: pendingOutfitInfo?.illustrationUrl || null,
            realTryOnUrl: pendingOutfitInfo?.realTryOnUrl || null
        };
        const key = dateKey(date);

        const nextMap = {
            ...outfitMap,
            [key]: [...(outfitMap[key] || []), outfit]
        };

        setOutfitMap(nextMap); // Optimistic UI update
        setSelectedItems([]);
        setPendingOutfitInfo(null);
        setShowPicker(null);
        success(`✅ 穿搭已加入 ${date.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })}！`);

        if (!isDemoMode && user?.uid) {
            try {
                await setCalendarDB(user.uid, nextMap);
            } catch (err) {
                toastError('保存至本地失败');
            }
        }
    };

    const removeOutfit = async (key, outfitId) => {
        const nextMap = {
            ...outfitMap,
            [key]: (outfitMap[key] || []).filter(o => o.id !== outfitId)
        };
        setOutfitMap(nextMap);

        if (!isDemoMode && user?.uid) {
            try {
                await setCalendarDB(user.uid, nextMap);
            } catch (err) {
                toastError('移除失败');
            }
        }
    };

    const toggleItemSelection = (item) => {
        setSelectedItems(prev =>
            prev.find(i => i.id === item.id)
                ? prev.filter(i => i.id !== item.id)
                : [...prev, item]
        );
    };

    const today = new Date().toLocaleDateString('zh-CN');
    const weekLabel = weekOffset === 0 ? '本周'
        : weekOffset === 1 ? '下周'
            : weekOffset === -1 ? '上周'
                : `${weekOffset > 0 ? '+' : ''}${weekOffset}周`;

    return (
        <div className="calendar-page">
            {/* Header */}
            <div className="cal-header animate-fadeInUp">
                <div className="cal-title-group">
                    <CalendarDays size={24} style={{ color: 'var(--clr-primary)' }} />
                    <h1 className="text-display cal-title">
                        穿搭<span className="text-gradient">日历</span>
                    </h1>
                </div>
                <p className="text-muted">规划你的每日 OOTD，不再为穿什么发愁</p>
            </div>

            {/* Week Navigator */}
            <div className="cal-nav glass-card animate-fadeInUp">
                <button className="btn btn-ghost cal-nav-btn" onClick={() => setWeekOffset(v => v - 1)}>
                    <ChevronLeft size={18} />
                </button>
                <div className="cal-week-info">
                    <span className="cal-week-label">{weekLabel}</span>
                    <span className="cal-week-range text-muted">
                        {weekDates[0].toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })} –&nbsp;
                        {weekDates[6].toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}
                    </span>
                </div>
                <button className="btn btn-ghost cal-nav-btn" onClick={() => setWeekOffset(v => v + 1)}>
                    <ChevronRight size={18} />
                </button>
                {weekOffset !== 0 && (
                    <button className="btn btn-ghost cal-today-btn" onClick={() => setWeekOffset(0)}>
                        回到本周
                    </button>
                )}
            </div>

            {/* Week Grid */}
            <div className="cal-grid animate-fadeIn">
                {weekDates.map((date, idx) => {
                    const key = dateKey(date);
                    const outfits = outfitMap[key] || [];
                    const isToday = key === today;
                    const isPast = date < new Date() && !isToday;

                    return (
                        <div key={key} className={`cal-day glass-card ${isToday ? 'is-today' : ''} ${isPast ? 'is-past' : ''}`}>
                            {/* Day Header */}
                            <div className="cal-day-header">
                                <div className="cal-day-label">
                                    <span className="cal-day-name">{DAYS[idx]}</span>
                                    <span className={`cal-day-num ${isToday ? 'today-num' : ''}`}>
                                        {date.getDate()}
                                    </span>
                                </div>
                                {!isPast && (
                                    <button
                                        className="cal-add-btn"
                                        onClick={() => setShowPicker(key === showPicker ? null : key)}
                                        title="添加穿搭"
                                    >
                                        <Plus size={15} />
                                    </button>
                                )}
                            </div>

                            {/* Outfits */}
                            <div className="cal-outfits">
                                {outfits.map(outfit => (
                                    <div key={outfit.id} className="cal-outfit-chip">
                                        <div
                                            className="cal-outfit-imgs"
                                            style={{ cursor: 'pointer' }}
                                            onClick={() => setViewOutfit(outfit)} // 【修复 P1-4】点击查看大图
                                        >
                                            {outfit.illustrationUrl ? (
                                                <img src={outfit.illustrationUrl} className="cal-outfit-illustration" style={{ width: '100%', height: 75, objectFit: 'cover', borderRadius: 'var(--radius-sm)' }} alt="AI 手账插画" />
                                            ) : outfit.realTryOnUrl ? (
                                                <img src={outfit.realTryOnUrl} className="cal-outfit-illustration" style={{ width: 75, height: 75, objectFit: 'cover', borderRadius: 'var(--radius-sm)' }} alt="真人试穿照" />
                                            ) : (
                                                outfit.items.slice(0, 3).map(item => (
                                                    <img key={item.id} src={item.imageUrl} alt={item.name} loading="lazy" />
                                                ))
                                            )}
                                        </div>
                                        <div className="cal-outfit-info" style={{ cursor: 'pointer' }} onClick={() => setViewOutfit(outfit)}>
                                            <span className="cal-outfit-name">{outfit.name}</span>
                                            <span className="cal-outfit-count text-muted">{outfit.items.length}件</span>
                                        </div>
                                        <button
                                            className="cal-outfit-remove"
                                            onClick={() => removeOutfit(key, outfit.id)}
                                        >
                                            <X size={12} />
                                        </button>
                                    </div>
                                ))}
                            </div>

                            {/* Empty hint */}
                            {outfits.length === 0 && !isPast && (
                                <div className="cal-empty-hint">
                                    <Shirt size={20} style={{ opacity: 0.25, color: 'var(--clr-primary)' }} />
                                    <span>还没有计划</span>
                                </div>
                            )}
                            {outfits.length === 0 && isPast && (
                                <div className="cal-empty-hint" style={{ opacity: 0.4 }}>
                                    <span>~</span>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Item Picker Overlay */}
            {showPicker && (
                <div className="cal-picker-overlay" onClick={(e) => e.target === e.currentTarget && setShowPicker(null)}>
                    <div className="cal-picker-panel glass-card animate-fadeInUp">
                        <div className="cal-picker-header">
                            <h3 className="text-display" style={{ fontSize: '1.4rem' }}>选择单品</h3>
                            <button className="btn btn-ghost" onClick={() => setShowPicker(null)}>
                                <X size={18} />
                            </button>
                        </div>
                        <p className="text-muted" style={{ fontSize: '0.9rem', marginBottom: 14 }}>
                            {weekDates.find(d => dateKey(d) === showPicker)?.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })} 的穿搭
                        </p>

                        {/* Item Grid */}
                        <div className="cal-picker-grid">
                            {items.map(item => {
                                const isSelected = selectedItems.find(i => i.id === item.id);
                                return (
                                    <div
                                        key={item.id}
                                        className={`cal-picker-item ${isSelected ? 'selected' : ''}`}
                                        onClick={() => toggleItemSelection(item)}
                                    >
                                        <img src={item.imageUrl} alt={item.name} loading="lazy" />
                                        <span className="cal-picker-name">{item.name}</span>
                                        {isSelected && (
                                            <div className="cal-picker-check"><Check size={12} /></div>
                                        )}
                                    </div>
                                );
                            })}
                            {items.length === 0 && (
                                <p className="text-muted" style={{ gridColumn: '1/-1', textAlign: 'center', padding: '20px 0' }}>
                                    衣橱还没有单品，先去数字衣橱上传吧！
                                </p>
                            )}
                        </div>

                        {/* Selected count & confirm */}
                        <div className="cal-picker-footer">
                            <span className="text-muted">已选 {selectedItems.length} 件</span>
                            <button
                                className="btn btn-primary"
                                onClick={() => addOutfit(weekDates.find(d => dateKey(d) === showPicker))}
                                disabled={selectedItems.length === 0}
                            >
                                <Plus size={16} /> 加入该日
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* 【修复 P1-4】View Outfit (Lightbox) Modal */}
            {viewOutfit && (
                <div className="modal-overlay animate-fadeIn" onClick={(e) => e.target === e.currentTarget && setViewOutfit(null)}>
                    <div className="modal-box glass-card animate-fadeInUp" style={{ maxWidth: 500, padding: 24 }}>
                        <div className="modal-header">
                            <h3 className="text-display" style={{ fontSize: '1.6rem', marginBottom: 0 }}>
                                {viewOutfit.name}
                            </h3>
                            <button className="modal-close btn btn-ghost" onClick={() => setViewOutfit(null)}>
                                <X size={18} />
                            </button>
                        </div>
                        <div className="view-outfit-content" style={{ marginTop: 20 }}>
                            {viewOutfit.illustrationUrl ? (
                                <img src={viewOutfit.illustrationUrl} alt="手账" style={{ width: '100%', borderRadius: 'var(--radius-lg)', objectFit: 'contain', maxHeight: '65vh' }} />
                            ) : viewOutfit.realTryOnUrl ? (
                                <img src={viewOutfit.realTryOnUrl} alt="真人试穿" style={{ width: '100%', borderRadius: 'var(--radius-lg)', objectFit: 'contain', maxHeight: '65vh' }} />
                            ) : (
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                                    {viewOutfit.items.map(item => (
                                        <div key={item.id} style={{
                                            border: '2px dashed var(--clr-border)',
                                            borderRadius: 'var(--radius-md)', padding: 8, textAlign: 'center'
                                        }}>
                                            <img src={item.imageUrl} alt={item.name} style={{ width: '100%', height: 120, objectFit: 'contain' }} />
                                            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--clr-text-secondary)', marginTop: 8, display: 'block' }}>{item.name}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                        <div style={{ marginTop: 20, textAlign: 'right' }}>
                            <button className="btn btn-ghost" onClick={() => setViewOutfit(null)}>关闭</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
