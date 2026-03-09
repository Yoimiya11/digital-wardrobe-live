import { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useLocation } from 'react-router-dom';
import {
    Shirt, User, Sparkles, Wand2, Camera, Check,
    ChevronLeft, ChevronRight, BookOpen, Save,
    CalendarPlus, Loader2, Download, Image as ImageIcon,
    X, RefreshCw, AlertCircle, ZoomIn, ZoomOut
} from 'lucide-react';
import { DEMO_ITEMS, DEMO_USER } from '../utils/demoData';
import { generateOOTDIllustration } from '../services/ImageGenerationService';
import { hasZhipuKey } from '../services/ZhipuService';
import { submitVirtualTryOn, pollTryOnResult, uploadUserAvatar } from '../services/KlingService';
import { compressImageBase64 } from '../utils/imageUtils';
import { useWardrobe } from '../hooks/useWardrobe';
import { checkAndConsumeQuota } from '../utils/deviceQuota';
import './FittingRoom.css';

const CATEGORIES_ORDER = [
    { key: 'outerwear', label: '外套', emoji: '🧥' },
    { key: 'tops', label: '上衣', emoji: '👕' },
    { key: 'dresses', label: '连衣裙', emoji: '👗' },
    { key: 'bottoms', label: '下装', emoji: '👖' },
    { key: 'shoes', label: '鞋履', emoji: '👟' },
    { key: 'bags', label: '包包', emoji: '👜' },
    { key: 'accessories', label: '配饰', emoji: '💍' },
];

export default function FittingRoom() {
    const { user, isDemoMode } = useAuth();
    const { success, error: toastError, info } = useToast();

    // ── State ──────────────────────────────────────────
    const [selectedItems, setSelectedItems] = useState({});
    const [mode, setMode] = useState('tryon'); // 'tryon' | 'story'
    // 【修复 P0-2 & #10】分开保存系统模特URL 和用户自定义URL
    // userPhoto 是当前展示的图片（跟随 avatarMode）
    const [customPhotoUrl, setCustomPhotoUrl] = useState(null);  // 用户上传的照片URL
    const [clothUrls, setClothUrls] = useState({}); // itemId -> transparent png url
    const [removingBg, setRemovingBg] = useState({}); // itemId -> true/false
    const [illustrationUrl, setIllustrationUrl] = useState(null);
    const [generatingIllustration, setGeneratingIllustration] = useState(false);
    const [savedOutfits, setSavedOutfits] = useState([]);
    const [avatarMode, setAvatarMode] = useState('system'); // 'system' | 'custom'

    const [realTryOnUrl, setRealTryOnUrl] = useState(null);
    const [isGeneratingTryOn, setIsGeneratingTryOn] = useState(false);
    const [tryOnStep, setTryOnStep] = useState(''); // text to display

    // 当前显示的照片：根据 avatarMode 决定
    const SYSTEM_AVATAR = '/avatar.png';
    const userPhoto = avatarMode === 'custom' && customPhotoUrl ? customPhotoUrl : SYSTEM_AVATAR;

    const userPhotoInputRef = useRef();

    // Items source
    const { items, loading: wardrobeLoading } = useWardrobe();

    const location = useLocation();

    // Grouped by category
    const groupedItems = useMemo(() => {
        const map = {};
        CATEGORIES_ORDER.forEach(c => { map[c.key] = []; });
        items.forEach(item => {
            if (map[item.category]) map[item.category].push(item);
        });
        return map;
    }, [items]);

    // Pre-select from Stylist routing
    useEffect(() => {
        if (location.state?.preSelectOutfit) {
            const outfit = location.state.preSelectOutfit;
            const newMap = {};
            outfit.forEach(item => {
                newMap[item.category] = item;
                // If the function is defined before this, we could call it. 
                // Wait, processClothBg is defined later. We will call it after initialization.
            });
            setSelectedItems(newMap);
            // clear the state so it doesn't trigger again on reload
            window.history.replaceState({}, document.title);
        }
    }, [location.state]);

    const selectedList = useMemo(
        () => Object.values(selectedItems).filter(Boolean),
        [selectedItems]
    );
    const hasOutfit = selectedList.length > 0;

    useEffect(() => {
        // 【修复 P0-2】恢复用户已保存的自定义照片，但不自动切换模式，让用户自己选
        const uidKey = isDemoMode ? 'demo' : (user?.uid || 'anonymous');
        const savedUrl = localStorage.getItem(`userPhotoUrl_${uidKey}`);
        if (savedUrl) {
            setCustomPhotoUrl(savedUrl);
            // 发现有已保存的照片，默认切到 custom 模式
            setAvatarMode('custom');
        } else {
            setCustomPhotoUrl(null);
            setAvatarMode('system');
        }
        setRealTryOnUrl(null);
    }, [user?.uid, isDemoMode]);

    const handleUserPhoto = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // 1. 【修复 P0-2】立刻设置 customPhotoUrl 并切到 custom 模式
        const localUrl = URL.createObjectURL(file);
        setCustomPhotoUrl(localUrl);
        setAvatarMode('custom');  // 上传后自动切到「我的照片」
        setRealTryOnUrl(null);
        success('👤 数字形象已更新！');

        const uidKey = isDemoMode ? DEMO_USER.uid : (user?.uid || 'anonymous');

        // 2. 后台保存
        const reader = new FileReader();
        reader.onloadend = async () => {
            const b64 = reader.result.split(',')[1];
            const dataUrl = reader.result;
            localStorage.setItem(`userPhotoBase64_${uidKey}`, b64);

            if (user?.uid && !isDemoMode) {
                try {
                    const cdnUrl = await uploadUserAvatar(user.uid, b64);
                    localStorage.setItem(`userPhotoUrl_${uidKey}`, cdnUrl);
                    setCustomPhotoUrl(cdnUrl);
                } catch (e) {
                    console.error('Failed to upload avatar', e);
                    localStorage.setItem(`userPhotoUrl_${uidKey}`, dataUrl);
                }
            } else {
                localStorage.setItem(`userPhotoUrl_${uidKey}`, dataUrl);
            }
        };
        reader.readAsDataURL(file);
    };

    const handleResetAvatar = () => {
        const uidKey = isDemoMode ? DEMO_USER.uid : (user?.uid || 'anonymous');
        localStorage.removeItem(`userPhotoUrl_${uidKey}`);
        localStorage.removeItem(`userPhotoBase64_${uidKey}`);
        // 【修复 P0-2】切系统模特时只改 avatarMode，不清除 customPhotoUrl（保留以备再切回）
        setAvatarMode('system');
        setRealTryOnUrl(null);
        success('已切换为系统默认模特');
    };

    // ── Clothing Selection ──────────────────────
    const toggleItem = (item) => {
        setSelectedItems(prev => {
            const already = prev[item.category]?.id === item.id;
            if (already) {
                const next = { ...prev };
                delete next[item.category];
                return next;
            }
            return { ...prev, [item.category]: item };
        });
        setIllustrationUrl(null);
        setRealTryOnUrl(null);
    };

    // ── Auto trigger Try-On on outfit change ────────────────
    const prevSelectedRef = useRef({});
    const tryOnCache = useRef({});

    // 【修复 #3】用 useCallback 包装 handleRealTryOn，后面 useEffect 引用它
    // 实际函数定义在下方，通过 ref 转发避免循环依赖
    const handleRealTryOnRef = useRef(null);

    useEffect(() => {
        // 【修复】系统模特和自定义照片都可以自动触发换装
        if (!userPhoto) return;

        const actCats = ['outerwear', 'tops', 'dresses', 'bottoms'].map(cat => selectedItems[cat]?.id).filter(Boolean);
        if (actCats.length === 0) {
            setRealTryOnUrl(null);
            return;
        }

        const cacheKey = actCats.sort().join('_');

        const changed = ['outerwear', 'tops', 'dresses', 'bottoms'].some(
            cat => selectedItems[cat]?.id !== prevSelectedRef.current[cat]?.id
        );

        if (changed) {
            prevSelectedRef.current = { ...selectedItems };

            if (tryOnCache.current[cacheKey]) {
                setRealTryOnUrl(tryOnCache.current[cacheKey]);
                return;
            }

            // 800ms debounce，通过 ref 调用，避免闭包陈旧引用
            const timer = setTimeout(() => {
                handleRealTryOnRef.current?.(cacheKey);
            }, 800);
            return () => clearTimeout(timer);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedItems, userPhoto]);

    // ── Navigate items in a category ───────────────────
    const navigateCat = useCallback((catKey, dir) => {
        const catItems = groupedItems[catKey] || [];
        if (catItems.length === 0) return;
        const curr = selectedItems[catKey];
        const idx = curr ? catItems.findIndex(i => i.id === curr.id) : -1;
        const nextIdx = ((idx + dir) + catItems.length) % catItems.length;
        const next = catItems[nextIdx];
        toggleItem(next);
    }, [groupedItems, selectedItems]);

    // ── Real AI Try On (Kling) ──────────────────────────
    const handleRealTryOn = useCallback(async (targetCacheKey) => {
        // 设备配额检查：非本机设备最多换装2次
        const quota = checkAndConsumeQuota('tryon');
        if (!quota.allowed) {
            toastError('您的AI换装次数已达上限（2次）😊 如需无限使用，请联系开发者获取授权。');
            return;
        }

        if (!userPhoto) { info('请先上传照片或使用系统模特！'); return; }

        setIsGeneratingTryOn(true);
        setTryOnStep('准备衣服素材...');

        try {
            const uidKey = isDemoMode ? 'demo' : (user?.uid || 'anonymous');
            let originalModelB64;

            if (avatarMode === 'custom') {
                // 如果是用户自己的照片，优先读取本地保存的base64
                const savedB64 = localStorage.getItem(`userPhotoBase64_${uidKey}`);
                if (savedB64) {
                    originalModelB64 = await compressImageBase64(`data:image/jpeg;base64,${savedB64}`);
                } else {
                    originalModelB64 = await compressImageBase64(userPhoto);
                }
            } else {
                // 如果是系统模特，直接使用系统模特图片
                originalModelB64 = await compressImageBase64(SYSTEM_AVATAR);
            }

            const upperItem = selectedItems['dresses'] || selectedItems['outerwear'] || selectedItems['tops'];
            const bottomItem = selectedItems['bottoms'];

            const topKey = upperItem ? upperItem.id : null;
            const fullKey = targetCacheKey;

            let currentModelB64 = originalModelB64;
            let finalResultUrl = null;

            // Step 1: Upper body or Dress
            if (upperItem) {
                if (tryOnCache.current[topKey]) {
                    finalResultUrl = tryOnCache.current[topKey];
                    if (bottomItem && !selectedItems['dresses']) {
                        currentModelB64 = await compressImageBase64(finalResultUrl);
                    }
                } else {
                    const catStr = selectedItems['dresses'] ? 'dress' : 'upper_body';
                    setTryOnStep(`AI 正在处理${selectedItems['dresses'] ? '连衣裙' : '上装'}... (10~20秒)`);

                    const imageUrl = clothUrls[upperItem.id] || upperItem.imageUrl;
                    if (!imageUrl) { toastError('物品同步中，请稍后试穿 ✨'); return; }
                    const garmentB64 = await compressImageBase64(imageUrl);
                    const taskId = await submitVirtualTryOn(currentModelB64, garmentB64, catStr, upperItem.name);
                    finalResultUrl = await pollTryOnResult(taskId);
                    tryOnCache.current[topKey] = finalResultUrl; // Cache the top alone

                    if (bottomItem && !selectedItems['dresses']) {
                        currentModelB64 = await compressImageBase64(finalResultUrl);
                    }
                }
            }

            // Step 2: Lower body
            if (bottomItem && !selectedItems['dresses']) {
                setTryOnStep('AI 正在融合下装... (10~20秒)');
                const imageUrl = clothUrls[bottomItem.id] || bottomItem.imageUrl;
                if (!imageUrl) { toastError('物品同步中，请稍后试穿 ✨'); return; }
                const garmentB64 = await compressImageBase64(imageUrl);
                const taskId = await submitVirtualTryOn(currentModelB64, garmentB64, 'lower_body', bottomItem.name);
                finalResultUrl = await pollTryOnResult(taskId);
                tryOnCache.current[fullKey] = finalResultUrl; // Cache combination
            } else if (upperItem && !bottomItem) {
                tryOnCache.current[fullKey] = finalResultUrl;
            }

            if (finalResultUrl) {
                setRealTryOnUrl(finalResultUrl);
                success('✨ 合成完毕，完美贴合！');
            }
        } catch (error) {
            console.error(error);
            toastError("换装遇到了一点点问题: " + error.message);
        } finally {
            setIsGeneratingTryOn(false);
            setTryOnStep('');
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user, isDemoMode, selectedItems, clothUrls, userPhoto, tryOnCache]);

    // 【修复 #3】始终保持 ref 和最新函数同步
    useEffect(() => {
        handleRealTryOnRef.current = handleRealTryOn;
    }, [handleRealTryOn]);

    // ── Generate OOTD Illustration ──────────────────────
    const handleGenerateIllustration = async () => {
        if (!hasOutfit) { info('先选择几件单品再生成插画哦！'); return; }
        setGeneratingIllustration(true);
        setMode('story');
        try {
            const scene = '走在城市街道上，阳光明媚';
            const url = await generateOOTDIllustration(selectedList, scene);
            setIllustrationUrl(url);
            success('✨ 手账插画生成成功！');
        } catch (e) {
            toastError("生成失败：" + e.message);
        } finally {
            setGeneratingIllustration(false);
        }
    };

    const handleIllustrationLoad = () => {
        // No longer needed to clear loading flag, handled by async await now
    };

    // ── 【修复 #7】Download Illustration — 用 fetch+blob 实现真正下载 ────
    const handleDownload = async () => {
        if (!illustrationUrl) return;
        try {
            const response = await fetch(illustrationUrl);
            const blob = await response.blob();
            const blobUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = blobUrl;
            a.download = `OOTD_${Date.now()}.jpg`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
            info('图片已下载到本地！');
        } catch (e) {
            // 跨域图片 fallback：新标签打开
            window.open(illustrationUrl, '_blank');
            info('如自动下载失败，请在新标签中右键保存图片');
        }
    };

    // 【修复 P0-2】有自定义照片的判断直接用 customPhotoUrl state
    const hasCustomPhoto = useMemo(() => {
        return !!customPhotoUrl;
    }, [customPhotoUrl]);

    // ── Save Outfit ─────────────────────────────────────
    const handleSave = () => {
        if (!hasOutfit) return;
        const outfit = {
            id: Date.now(),
            name: `穿搭 ${new Date().toLocaleDateString('zh-CN')}`,
            items: selectedList,
            illustration: illustrationUrl,
        };
        setSavedOutfits(prev => [outfit, ...prev]);
        success('💾 套装已保存！');
    };

    // ── Add to Calendar ─────────────────────────────────
    const handleAddToCalendar = async () => {
        if (!hasOutfit) return;

        let finalIllus = illustrationUrl;
        if (!finalIllus) {
            try {
                setGeneratingIllustration(true);
                setMode('story');
                finalIllus = await generateOOTDIllustration(selectedList, '走在城市街道上，阳光明媚');
                setIllustrationUrl(finalIllus);
                success('✨ 手账插画生成成功！');
            } catch (e) {
                toastError("配图生成失败，但仍会加入日历");
            } finally {
                setGeneratingIllustration(false);
            }
        }

        const pending = JSON.parse(sessionStorage.getItem('pendingCalendarOutfit') || '[]');
        pending.push({
            id: Date.now(),
            name: `OOTD ${new Date().toLocaleDateString('zh-CN')}`,
            items: selectedList,
            illustrationUrl: finalIllus,
            realTryOnUrl: realTryOnUrl
        });
        sessionStorage.setItem('pendingCalendarOutfit', JSON.stringify(pending));

        success('📅 已加入穿搭日历！并同步为你生成 OOTD 手账插画');
    };

    const totalCost = useMemo(() =>
        selectedList.reduce((s, i) => s + (parseFloat(i.price) || 0), 0),
        [selectedList]
    );

    return (
        <div className="fitting-room-page">
            {/* Header */}
            <div className="fr-header animate-fadeInUp">
                <div className="fr-title-group">
                    <Wand2 size={24} className="fr-title-icon" />
                    <h1 className="text-display fr-title">
                        穿搭 <span className="text-gradient">画板</span>
                    </h1>
                </div>
                <p className="text-muted fr-subtitle">上传你的全身照，选择单品，生成专属 OOTD 手账插画</p>
            </div>

            <div className="fr-layout">
                {/* ── Left Panel: Item Selector ── */}
                <div className="fr-left glass-card animate-fadeIn">
                    <div className="fr-panel-title">
                        <Shirt size={16} /> 选择单品
                        <span className="fr-item-count">{selectedList.length} 件已选</span>
                    </div>

                    <div className="fr-cat-list">
                        {CATEGORIES_ORDER.map(({ key, label, emoji }) => {
                            const catItems = groupedItems[key] || [];
                            if (catItems.length === 0) return null;
                            const selectedItem = selectedItems[key];

                            return (
                                <div key={key} className="fr-category-section">
                                    <div className="fr-cat-header">
                                        <span>{emoji} {label}</span>
                                        {selectedItem && (
                                            <button
                                                className="fr-cat-clear"
                                                onClick={() => setSelectedItems(prev => {
                                                    const next = { ...prev };
                                                    delete next[key];
                                                    return next;
                                                })}
                                            >
                                                <X size={12} />
                                            </button>
                                        )}
                                    </div>
                                    <div className="fr-items-scroll">
                                        {catItems.map(item => {
                                            const isSelected = selectedItems[key]?.id === item.id;
                                            const isBusy = removingBg[item.id];
                                            return (
                                                <div
                                                    key={item.id}
                                                    className={`fr-item-chip ${isSelected ? 'selected' : ''}`}
                                                    onClick={() => toggleItem(item)}
                                                    title={item.name}
                                                >
                                                    {item.imageUrl || clothUrls[item.id] ? (
                                                        <img
                                                            src={clothUrls[item.id] || item.imageUrl}
                                                            alt={item.name}
                                                            loading="lazy"
                                                        />
                                                    ) : (
                                                        <div className="spinner" style={{ width: 16, height: 16 }} />
                                                    )}
                                                    {isBusy && (
                                                        <div className="fr-chip-loading">
                                                            <Loader2 size={12} className="spin-icon" />
                                                        </div>
                                                    )}
                                                    {isSelected && !isBusy && (
                                                        <div className="fr-chip-check">
                                                            <Check size={11} />
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        })}

                        {items.length === 0 && (
                            <div className="fr-empty">
                                <Shirt size={36} style={{ opacity: 0.2, color: 'var(--clr-primary)' }} />
                                <p className="text-muted">衣橱暂无单品<br />先去数字衣橱上传吧！</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* ── Right Panel: Canvas & Story ── */}
                <div className="fr-right">

                    {/* Mode Tabs */}
                    <div className="fr-mode-tabs glass-card animate-fadeInUp">
                        <button
                            className={`fr-tab ${mode === 'tryon' ? 'active' : ''}`}
                            onClick={() => setMode('tryon')}
                        >
                            <User size={15} /> 试穿预览
                        </button>
                        <button
                            className={`fr-tab ${mode === 'story' ? 'active' : ''}`}
                            onClick={() => mode === 'story' ? null : handleGenerateIllustration()}
                        >
                            <BookOpen size={15} /> 手账插画
                        </button>
                    </div>

                    {mode === 'tryon' ? (
                        /* TRY-ON CANVAS */
                        <div className="fr-canvas glass-card animate-fadeIn">
                            {/* User Photo Zone */}
                            <div className="tryon-stage" style={{ position: 'relative' }}>
                                {/* 【修复 #5】导航箭头只切换第一个有内容的已选分类 */}
                                <button className="nav-arrow-btn nav-prev" onClick={() => {
                                    const firstCat = CATEGORIES_ORDER.find(c => (groupedItems[c.key] || []).length > 0);
                                    if (firstCat) navigateCat(firstCat.key, -1);
                                }}>
                                    <ChevronLeft size={18} />
                                </button>

                                <div className="avatar-frame">
                                    {isGeneratingTryOn ? (
                                        <div className="tryon-spinner glass-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '24px', background: 'rgba(255,255,255,0.85)', zIndex: 50, position: 'absolute', inset: 0, borderRadius: '16px' }}>
                                            <Wand2 className="animate-pulse" size={48} style={{ color: 'var(--clr-primary)', marginBottom: '16px' }} />
                                            <span style={{ color: 'var(--clr-text-main)', fontSize: '1.05rem', fontWeight: 'bold', marginBottom: '12px' }}>AI 正在量体裁衣...</span>
                                            <div style={{ width: '80%', height: '6px', background: '#eee', borderRadius: '3px', overflow: 'hidden', position: 'relative' }}>
                                                <div style={{
                                                    position: 'absolute', top: 0, left: 0, height: '100%',
                                                    background: 'linear-gradient(90deg, var(--clr-primary), var(--clr-secondary))',
                                                    animation: 'progress-fill 15s ease-out forwards'
                                                }}></div>
                                            </div>
                                            <style>{`
                                                @keyframes progress-fill {
                                                    0% { width: 5%; }
                                                    20% { width: 40%; }
                                                    60% { width: 75%; }
                                                    90% { width: 95%; }
                                                    100% { width: 99%; }
                                                }
                                            `}</style>
                                            <span style={{ color: 'var(--clr-text-secondary)', fontSize: '0.8rem', marginTop: '12px' }}>预计需要 10-15 秒，请稍候</span>
                                        </div>
                                    ) : null}

                                    {realTryOnUrl ? (
                                        <img
                                            src={realTryOnUrl}
                                            alt="真人上身效果"
                                            className="avatar-user-photo"
                                            style={{ zIndex: 10, position: 'relative' }}
                                        />
                                    ) : userPhoto && userPhoto !== SYSTEM_AVATAR ? (
                                        <img
                                            src={userPhoto}
                                            alt="数字形象"
                                            className="avatar-user-photo"
                                        />
                                    ) : avatarMode === 'custom' && !customPhotoUrl ? (
                                        // 「我的照片」tab 但还没上传时——空白 + 引导提示
                                        <div
                                            className="avatar-upload-hint"
                                            onClick={() => userPhotoInputRef.current?.click()}
                                            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 12, cursor: 'pointer', padding: '24px' }}
                                        >
                                            <Camera size={40} style={{ color: 'var(--clr-primary)', opacity: 0.5 }} />
                                            <p style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--clr-text-main)', margin: 0 }}>点击上传你的照片</p>
                                            <span style={{ fontSize: '0.8rem', color: 'var(--clr-text-secondary)', textAlign: 'center', lineHeight: 1.5 }}>
                                                建议使用站立全身照<br />AI 将为你精准试穿换装 ✨
                                            </span>
                                        </div>
                                    ) : (
                                        // 系统模特
                                        <img
                                            src={SYSTEM_AVATAR}
                                            alt="系统模特"
                                            className="avatar-user-photo"
                                        />
                                    )}
                                </div>

                                <button className="nav-arrow-btn nav-next" onClick={() => {
                                    const firstCat = CATEGORIES_ORDER.find(c => (groupedItems[c.key] || []).length > 0);
                                    if (firstCat) navigateCat(firstCat.key, 1);
                                }}>
                                    <ChevronRight size={18} />
                                </button>


                                {realTryOnUrl && (
                                    <button
                                        className="btn btn-secondary btn-sm"
                                        style={{ position: 'absolute', top: '10px', right: '10px', zIndex: 100, borderRadius: '20px', padding: '4px 12px', fontSize: '0.75rem', backgroundColor: 'rgba(255,255,255,0.8)', border: '1px solid #ddd' }}
                                        onClick={() => setRealTryOnUrl(null)}
                                    >
                                        返回缩略预览
                                    </button>
                                )}
                            </div>

                            {/* Upload / Change Photo / Mode Switch */}
                            <div className="avatar-photo-bar" style={{ display: 'flex', gap: '10px', flexWrap: 'nowrap', justifyContent: 'center', background: 'var(--clr-bg-mid)', padding: '10px', borderRadius: '12px', width: '100%' }}>
                                <div className="fr-mode-tabs" style={{ background: '#fff', padding: '4px', gap: '4px', borderRadius: '10px', border: '1px solid var(--clr-border)', flex: 1 }}>
                                    <button
                                        className={`fr-tab ${avatarMode === 'system' ? 'active' : ''}`}
                                        onClick={() => {
                                            // 【修复 P0-2】切系统模特：只改 mode，不丢失 customPhoto
                                            setAvatarMode('system');
                                            setRealTryOnUrl(null);
                                        }}
                                        style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                                    >
                                        <Sparkles size={13} /> 系统模特
                                    </button>
                                    <button
                                        className={`fr-tab ${avatarMode === 'custom' ? 'active' : ''}`}
                                        onClick={() => {
                                            setAvatarMode('custom');
                                            setRealTryOnUrl(null);
                                        }}
                                        style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                                    >
                                        <User size={13} /> 我的照片
                                    </button>
                                </div>

                                <button
                                    className="btn btn-primary avatar-photo-btn"
                                    onClick={() => userPhotoInputRef.current?.click()}
                                    style={{ padding: '8px 16px', borderRadius: '10px', fontSize: '0.85rem' }}
                                >
                                    <Camera size={16} />
                                    {hasCustomPhoto ? '更换照片' : '上传形象照'}
                                </button>

                                <input
                                    type="file"
                                    ref={userPhotoInputRef}
                                    accept="image/*"
                                    style={{ display: 'none' }}
                                    onChange={handleUserPhoto}
                                />
                            </div>

                            {/* Cost & Tags */}
                            <div className="fr-info-bar">
                                <div className="fr-cost">
                                    <span className="fr-cost-label">今日穿搭约</span>
                                    <span className="fr-cost-value">
                                        {hasOutfit ? `¥${totalCost}` : '—'}
                                    </span>
                                </div>
                                <div className="fr-tags">
                                    {selectedList.map(i => (
                                        <span key={i.id} className="selection-tag">{i.name}</span>
                                    ))}
                                </div>
                            </div>
                        </div>
                    ) : (
                        /* STORY ILLUSTRATION */
                        <div className="story-card glass-card animate-fadeInUp">
                            {generatingIllustration && (
                                <div className="story-loading">
                                    <div className="story-loading-animation">
                                        <Loader2 size={36} className="spin-icon" style={{ color: 'var(--clr-primary)' }} />
                                        <div className="story-loading-dots">
                                            <span>✦</span><span>✦</span><span>✦</span>
                                        </div>
                                    </div>
                                    <p className="story-loading-text">正在为你绘制 OOTD 手账插画...</p>
                                    <p className="text-muted" style={{ fontSize: '0.82rem' }}>
                                        正在调用智谱 Cogview-3-Plus 大模型生成（约 10-20s）
                                    </p>
                                </div>
                            )}

                            {illustrationUrl && (
                                <>
                                    <div className="story-img-wrap">
                                        <img
                                            src={illustrationUrl}
                                            alt="OOTD 手账插画"
                                            className="story-illustration"
                                            onError={() => {
                                                toastError('插画加载失败，请检查网络');
                                            }}
                                        />
                                        <div className="story-ootd-tag">
                                            <span>#OOTD</span>
                                            <span>{new Date().toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }).replace('/', '')}</span>
                                        </div>
                                        {/* Item labels */}
                                        <div className="story-outfit-labels">
                                            {selectedList.map(item => (
                                                <div key={item.id} className="story-label-chip">
                                                    <img src={item.imageUrl} alt={item.name} loading="lazy" />
                                                    <div>
                                                        <span className="story-label-cat">
                                                            {CATEGORIES_ORDER.find(c => c.key === item.category)?.label}
                                                        </span>
                                                        <span className="story-label-name">{item.name}</span>
                                                        {item.brand && <span className="story-label-brand">{item.brand}</span>}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="story-actions">
                                        <button
                                            className="btn"
                                            onClick={handleGenerateIllustration}
                                        >
                                            <RefreshCw size={15} /> 重新生成
                                        </button>
                                        <button className="btn btn-primary" onClick={handleDownload}>
                                            <Download size={15} /> 保存插画
                                        </button>
                                    </div>
                                </>
                            )}

                            {!illustrationUrl && !generatingIllustration && (
                                <div className="story-empty">
                                    <BookOpen size={48} style={{ color: 'var(--clr-primary)', opacity: 0.3 }} />
                                    {!hasOutfit ? (
                                        <p>还没有生成插画</p>
                                    ) : (
                                        <button
                                            className="btn btn-primary"
                                            onClick={handleGenerateIllustration}
                                            disabled={!hasOutfit}
                                        >
                                            <Sparkles size={16} /> 生成手账插画
                                        </button>
                                    )}
                                    {!hasOutfit && (
                                        <p className="text-muted" style={{ fontSize: '0.8rem' }}>先在左侧选择单品</p>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Action Bar */}
                    <div className="fr-actions animate-fadeInUp">
                        <button
                            className="btn fr-action-btn"
                            onClick={handleGenerateIllustration}
                            disabled={!hasOutfit || generatingIllustration}
                        >
                            {generatingIllustration
                                ? <><Loader2 size={15} className="spin-icon" /> 生成中...</>
                                : <><Sparkles size={15} /> 生成手账插画</>
                            }
                        </button>
                        <button
                            className="btn btn-primary fr-action-btn"
                            onClick={handleAddToCalendar}
                            disabled={!hasOutfit}
                        >
                            <CalendarPlus size={15} /> 加入日历
                        </button>
                        <button
                            className="btn fr-action-btn"
                            onClick={handleSave}
                            disabled={!hasOutfit}
                        >
                            <Save size={15} /> 存为套装
                        </button>
                    </div>
                </div>
            </div>

            {/* Saved Outfits */}
            {savedOutfits.length > 0 && (
                <div className="fr-saved-section animate-fadeInUp">
                    <h3 className="text-display" style={{ fontSize: '1.6rem', marginBottom: 14 }}>💾 我的套装</h3>
                    <div className="fr-saved-grid">
                        {savedOutfits.map(outfit => (
                            <div key={outfit.id} className="fr-saved-card glass-card">
                                {outfit.illustration ? (
                                    <img src={outfit.illustration} alt={outfit.name} className="fr-saved-illus" loading="lazy" />
                                ) : (
                                    <div className="fr-saved-imgs">
                                        {outfit.items.slice(0, 4).map(item => (
                                            <img key={item.id} src={item.imageUrl} alt={item.name} loading="lazy" />
                                        ))}
                                    </div>
                                )}
                                <p className="fr-saved-name">{outfit.name}</p>
                                <p className="text-muted" style={{ fontSize: '0.78rem' }}>{outfit.items.length} 件单品</p>
                                <button
                                    className="btn fr-saved-load-btn"
                                    onClick={() => {
                                        const next = {};
                                        outfit.items.forEach(i => { next[i.category] = i; });
                                        setSelectedItems(next);
                                        success('套装已载入！');
                                    }}
                                >
                                    载入编辑
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
