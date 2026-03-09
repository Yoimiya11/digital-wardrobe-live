import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { db } from '../firebase';
// 移除 firebase 相关引入
// 移除 Firebase Storage
import {
    Plus, X, Trash2, Filter, Search, Shirt, Eye,
    Upload, CheckCircle, SlidersHorizontal, Sparkles, Brain, Link2
} from 'lucide-react';
import {
    CATEGORIES, SEASONS, STYLES, COLORS, OCCASIONS, MATERIALS
} from '../utils/constants';
import { analyzeClothingImage, hasZhipuKey } from '../services/ZhipuService';
import { useWardrobe } from '../hooks/useWardrobe';
import { compressImageToBlob } from '../utils/imageUtils';
import { DEMO_ITEMS } from '../utils/demoData';
import './Wardrobe.css';

/* ── Upload Modal ── */
function UploadModal({ onClose, onSuccess, userId, uploadItem }) {
    const { success, error: toastError } = useToast();
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState(null);
    const [progress, setProgress] = useState(0);
    const [uploading, setUploading] = useState(false);
    const [uploadMode, setUploadMode] = useState('local');
    const [importUrl, setImportUrl] = useState('');
    const inputRef = useRef();
    const [meta, setMeta] = useState({
        name: '', category: 'tops', season: 'all',
        style: 'casual', color: 'black', brand: '', notes: '',
        material: '棉质', occasion: 'daily'
    });
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [aiStatus, setAiStatus] = useState(''); // 'analyzing' | 'done' | 'fallback'

    // No more background removal library needed here

    const handleImagePipeline = async (f, defaultMeta = {}) => {
        setFile(f);
        setPreview(URL.createObjectURL(f));
        setIsAnalyzing(true);

        try {
            setAiStatus('正在并行处理(压缩+识别)...');

            // Compress original image severely so WASM background removal doesn't choke on 5MB photos
            const compressedInputBlob = await compressImageToBlob(f, 800, false);
            const compressedInputFile = new File([compressedInputBlob], 'temp.jpg', { type: 'image/jpeg' });

            let processedFile = f; // fallback

            // TASK: AI Vision Analysis (No more blocking Background Removal)
            setFile(compressedInputFile);
            setPreview(URL.createObjectURL(compressedInputFile));

            setAiStatus('正在智能识别...');

            const visionTask = (async () => {
                let aiMeta = {};
                if (hasZhipuKey()) {
                    // Use the compressed input for faster vision upload
                    aiMeta = await analyzeClothingImage(compressedInputFile);
                } else {
                    aiMeta = { name: f.name.replace(/\.[^.]+$/, '') };
                }
                return aiMeta;
            })();

            const aiMeta = await visionTask;

            setAiStatus('智能数据打包中...');

            setMeta(p => ({
                ...p,
                ...defaultMeta,
                name: aiMeta.name || defaultMeta.name || p.name,
                category: aiMeta.category || defaultMeta.category || p.category,
                brand: aiMeta.brand || defaultMeta.brand || p.brand,
                color: aiMeta.color || defaultMeta.color || p.color,
                style: aiMeta.style || defaultMeta.style || p.style,
                season: aiMeta.season || defaultMeta.season || p.season,
                occasion: aiMeta.occasion || defaultMeta.occasion || p.occasion,
                material: aiMeta.material || defaultMeta.material || p.material,
            }));
            success('识别完成，可手动微调后入库 ✨');
        } catch (error) {
            toastError('智能识别失败，请检查网络或配置');
        } finally {
            setIsAnalyzing(false);
            setAiStatus('');
        }
    };

    const handleFile = (e) => {
        const f = e.target.files[0];
        if (!f) return;
        if (f.size > 10 * 1024 * 1024) { toastError('图片不能超过 10MB'); return; }
        handleImagePipeline(f, { name: f.name.replace(/\.[^.]+$/, '') });
    };

    const handleDrop = (e) => {
        e.preventDefault();
        const f = e.dataTransfer.files[0];
        if (f) handleFile({ target: { files: [f] } });
    };



    const handleUrlImport = async () => {
        if (!importUrl) return;
        setIsAnalyzing(true);
        setAiStatus('正在抓取商品图片...');
        try {
            // Real Scraper API call
            const res = await fetch('http://localhost:3001/api/scrape', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: importUrl })
            });
            const result = await res.json();

            if (!result.success || !result.imageUrl) {
                throw new Error(result.error || result.warning || '无法找到图片');
            }

            setAiStatus('下载图片至本地...');
            const imgRes = await fetch(result.imageUrl);
            const blob = await imgRes.blob();
            // Default extension
            const ext = blob.type.split('/')[1] || 'jpg';
            const f = new File([blob], `imported_${Date.now()}.${ext}`, { type: blob.type });

            // Run the entire AI pipeline: Background Removal -> AI Analysis
            await handleImagePipeline(f, {
                notes: `来自链接: ${importUrl}`,
                name: result.title || '导入的商品',
            });

            setImportUrl('');

        } catch (error) {
            console.error('Import error:', error);
            setIsAnalyzing(false);
            setAiStatus('');
            toastError('抓取失败，可能遇到防爬虫限制，请使用本地上传。');
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (uploadMode === 'local' && !file) { toastError('📸 请先上传一张衣物照片'); return; }
        if (uploadMode === 'url' && !preview) { toastError('🔗 请先抓取商品详情'); return; }
        if (!meta.name.trim()) { toastError('✍️ 请输入衣物名称'); return; }

        setUploading(true);
        // USE GLOBAL UPLOAD ITEM: TRULY INSTANT 0ms DELAY
        await uploadItem(file, preview, meta, (msg) => {
            onSuccess(msg);
            setUploading(false); // Modal will close anyway via onSuccess -> setShowUpload(false)
        });
    };

    const LabelSelect = ({ label, name, options }) => (
        <div className="upload-field">
            <label className="input-label">{label}</label>
            <select
                className="input-field"
                value={meta[name]}
                onChange={e => setMeta(p => ({ ...p, [name]: e.target.value }))}
            >
                {options.map(o => (
                    <option key={o.value} value={o.value}>{o.emoji} {o.label}</option>
                ))}
            </select>
        </div>
    );

    useEffect(() => {
        return () => {
            if (preview && uploadMode === 'local') URL.revokeObjectURL(preview);
        };
    }, [preview, uploadMode]);

    return (
        <div className="modal-overlay animate-fadeIn" onClick={e => e.target === e.currentTarget && onClose()}>
            <div className="modal-box glass-card animate-fadeInUp" style={{ maxWidth: 650 }}>
                <div className="modal-header">
                    <h2 className="text-display modal-title">添置新衣物</h2>
                    <button className="modal-close btn btn-ghost" onClick={onClose}><X size={18} /></button>
                </div>


                <div className="upload-mode-toggle">
                    <button
                        type="button"
                        className={`btn ${uploadMode === 'local' ? 'btn-primary' : 'btn-ghost'}`}
                        onClick={() => setUploadMode('local')}
                    >
                        <Upload size={16} /> 本地上传
                    </button>
                    <button
                        type="button"
                        className={`btn ${uploadMode === 'url' ? 'btn-primary' : 'btn-ghost'}`}
                        onClick={() => setUploadMode('url')}
                    >
                        <Link2 size={16} /> 链接导入
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="upload-form">
                    {uploadMode === 'local' ? (
                        <div
                            className={`drop-zone ${preview ? 'has-preview' : ''}`}
                            onClick={() => !preview && inputRef.current.click()}
                            onDrop={handleDrop}
                            onDragOver={e => e.preventDefault()}
                        >
                            {preview ? (
                                <div className="drop-preview">
                                    <img src={preview} alt="preview" />
                                    <button
                                        type="button"
                                        className="drop-preview-remove"
                                        onClick={(e) => { e.stopPropagation(); setFile(null); setPreview(null); }}
                                    >
                                        <X size={16} />
                                    </button>
                                </div>
                            ) : (
                                <div className="drop-hint">
                                    <Upload size={32} />
                                    <p>将衣服摊平拍摄，效果更好哦</p>
                                    <span>点击或拖拽图片至此处 (JPG/PNG &lt; 10MB)</span>
                                </div>
                            )}

                            {isAnalyzing && (
                                <div className="ai-processing-overlay">
                                    <Sparkles className="animate-spin-slow" size={24} color="var(--clr-primary)" />
                                    <span>{aiStatus || 'AI 画手中... 正在提炼手绘线稿 ✨'}</span>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="url-import-zone glass-card" style={{ padding: 24, marginBottom: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
                            <div className="upload-field">
                                <label className="input-label">商品链接</label>
                                <div style={{ display: 'flex', gap: 8 }}>
                                    <input
                                        className="input-field"
                                        placeholder="粘贴淘宝/天猫/京东商品链接..."
                                        value={importUrl}
                                        onChange={e => setImportUrl(e.target.value)}
                                    />
                                    <button type="button" className="btn btn-primary" onClick={handleUrlImport} disabled={isAnalyzing}>
                                        {isAnalyzing ? <Sparkles className="animate-spin-slow" size={16} /> : <Link2 size={16} />}
                                    </button>
                                </div>
                            </div>

                            {preview && (
                                <div className="drop-preview" style={{ height: 200, borderRadius: 12 }}>
                                    <img src={preview} alt="imported" />
                                </div>
                            )}
                        </div>
                    )}
                    <input ref={inputRef} type="file" accept="image/*" hidden onChange={handleFile} />

                    <div className="upload-grid">
                        <div className="upload-field upload-field-full">
                            <label className="input-label">手账别名</label>
                            <input
                                className="input-field"
                                type="text"
                                placeholder="给它取个可爱的名字吧，例：初春樱花开衫"
                                value={meta.name}
                                onChange={e => setMeta(p => ({ ...p, name: e.target.value }))}
                                required
                            />
                        </div>

                        <LabelSelect label="小类" name="category" options={CATEGORIES} />
                        <LabelSelect label="季节" name="season" options={SEASONS} />
                        <LabelSelect label="风格 DNA" name="style" options={STYLES} />
                        <LabelSelect label="适用场合" name="occasion" options={OCCASIONS} />
                        <LabelSelect label="材质" name="material" options={MATERIALS} />
                        <div className="upload-field">
                            <label className="input-label">主色调提取</label>
                            <div className="color-dots">
                                {COLORS.map(c => (
                                    <button
                                        key={c.value}
                                        type="button"
                                        className={`color-dot ${meta.color === c.value ? 'active' : ''}`}
                                        style={{ background: c.hex }}
                                        onClick={() => setMeta(p => ({ ...p, color: c.value }))}
                                        title={c.label}
                                    >
                                        {meta.color === c.value && <CheckCircle size={12} />}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* 【修复 #4】删除重复的「适用场合」文本输入框 */}
                        {/* 场合已通过上方 LabelSelect 下拉选择，无需再重复 */}

                        <div className="upload-field upload-field-full">
                            <label className="input-label">手账涂鸦笔记 / 品牌碎片</label>
                            <input
                                className="input-field"
                                type="text"
                                placeholder="面料很舒服，是纯棉的！ / ZARA 买的"
                                value={meta.notes}
                                onChange={e => setMeta(p => ({ ...p, notes: e.target.value }))}
                            />
                        </div>
                    </div>

                    {uploading && (
                        <div className="upload-progress-wrap">
                            <div className="upload-progress-bar" style={{ width: `${progress}%` }} />
                            <span>{progress}%</span>
                        </div>
                    )}

                    <div className="modal-actions" style={{ marginTop: 24 }}>
                        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={uploading}>取消</button>
                        <button type="submit" className="btn btn-primary" disabled={uploading}>
                            {uploading ? '贴入手账本...' : <><Upload size={15} /> 收入衣橱</>}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

/* ── Item Detail Modal ── */
function ItemDetailModal({ item, onClose, onDelete }) {
    const cat = CATEGORIES.find(c => c.value === item.category);
    const season = SEASONS.find(s => s.value === item.season);
    const style = STYLES.find(s => s.value === item.style);
    const color = COLORS.find(c => c.value === item.color);

    return (
        <div className="modal-overlay animate-fadeIn" onClick={e => e.target === e.currentTarget && onClose()}>
            <div className="modal-box glass-card animate-fadeInUp" style={{ maxWidth: 480 }}>
                <div className="modal-header">
                    <h2 className="text-display modal-title">{item.name}</h2>
                    <button className="modal-close btn btn-ghost" onClick={onClose}><X size={18} /></button>
                </div>
                <img src={item.imageUrl} alt={item.name} className="detail-img" />

                <div className="detail-tags tags-row" style={{ marginTop: 20 }}>
                    {cat && <span className="badge badge-purple">{cat.emoji} {cat.label}</span>}
                    {season && <span className="badge badge-green">{season.emoji} {season.label}</span>}
                    {style && <span className="badge badge-warm">{style.emoji} {style.label}</span>}
                    {item.occasion && <span className="badge badge-pink">🏷️ {item.occasion}</span>}
                </div>

                {item.notes && (
                    <div className="detail-notes" style={{ marginTop: 20, fontStyle: 'italic', fontFamily: 'var(--font-display)', fontSize: '1.2rem', color: 'var(--clr-text-secondary)' }}>
                        "{item.notes}"
                    </div>
                )}

                <div className="modal-actions" style={{ marginTop: 30 }}>
                    <button className="btn btn-danger" onClick={() => onDelete(item)}>
                        <Trash2 size={15} /> 扔进旧衣篓
                    </button>
                    <button className="btn btn-ghost" onClick={onClose}>关闭</button>
                </div>
            </div>
        </div>
    );
}

/* ── Main Wardrobe Page ── */
export default function Wardrobe() {
    const { user, isDemoMode } = useAuth();
    const { success, error: toastError } = useToast();
    const { items, loading, uploadItem, deleteItem } = useWardrobe();
    const [showUpload, setShowUpload] = useState(false);
    const [selectedItem, setSelectedItem] = useState(null);
    const [search, setSearch] = useState('');
    const [filterCat, setFilterCat] = useState('all');
    const [filterSeason, setFilterSeason] = useState('all');
    const [filterStyle, setFilterStyle] = useState('all');

    const handleUploadSuccess = (msg) => {
        success(msg);
        setShowUpload(false);
    };

    const handleDelete = async (item) => {
        try {
            await deleteItem(item.id);
            // 本地图片/Base64图片无需像云存储那样清理文件
            success('旧衣物已清理');
            setSelectedItem(null);
        } catch {
            // 【修复 #1】使用已导入的 toastError，而不是未定义的 error()
            toastError('清理失败，请重试');
        }
    };

    const filtered = items.filter(item => {
        const matchSearch = !search || item.name?.toLowerCase().includes(search.toLowerCase()) || item.brand?.toLowerCase().includes(search.toLowerCase());
        const matchCat = filterCat === 'all' || item.category === filterCat;
        const matchSeason = filterSeason === 'all' || item.season === filterSeason || item.season === 'all';
        const matchStyle = filterStyle === 'all' || item.style === filterStyle;
        return matchSearch && matchCat && matchSeason && matchStyle;
    });

    const stats = {
        total: items.length,
        categories: [...new Set(items.map(i => i.category))].length,
    };

    return (
        <div className="wardrobe-page">
            <div className="page-container">
                <div className="wardrobe-header animate-fadeInUp">
                    <div>
                        <h1 className="wardrobe-title text-display">
                            我的<span className="text-gradient">治愈系衣橱</span>
                        </h1>
                        <div className="wardrobe-stats">
                            <span className="badge badge-purple">{stats.total} 件宝贝单品</span>
                        </div>
                    </div>
                    <button className="btn btn-primary" onClick={() => setShowUpload(true)}>
                        <Plus size={18} /> 添置新衣物
                    </button>
                </div>

                <div className="wardrobe-filters glass-card animate-fadeInUp">
                    <div className="filter-search" style={{ position: 'relative' }}>
                        <Search size={18} className="input-icon" style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--clr-primary)', pointerEvents: 'none' }} />
                        <input
                            className="input-field"
                            style={{ paddingLeft: 46 }}
                            type="text"
                            placeholder="翻找衣物名字、品牌..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                        />
                    </div>
                    <div className="filter-row">
                        <SlidersHorizontal size={16} style={{ color: 'var(--clr-primary)', flexShrink: 0 }} />
                        <select className="input-field filter-select" value={filterCat} onChange={e => setFilterCat(e.target.value)}>
                            <option value="all">所有品类</option>
                            {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.emoji} {c.label}</option>)}
                        </select>
                        <select className="input-field filter-select" value={filterSeason} onChange={e => setFilterSeason(e.target.value)}>
                            <option value="all">全季节</option>
                            {SEASONS.map(s => <option key={s.value} value={s.value}>{s.emoji} {s.label}</option>)}
                        </select>
                        <select className="input-field filter-select" value={filterStyle} onChange={e => setFilterStyle(e.target.value)}>
                            <option value="all">全风格</option>
                            {STYLES.map(s => <option key={s.value} value={s.value}>{s.emoji} {s.label}</option>)}
                        </select>
                    </div>
                </div>

                {loading && items.length === 0 ? (
                    <div className="wardrobe-empty">
                        <div className="spinner" style={{ width: 50, height: 50 }} />
                        <p style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', marginTop: 16 }}>正在翻开手账本...</p>
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="wardrobe-empty animate-fadeInUp">
                        <Shirt size={64} style={{ color: 'var(--clr-primary)', opacity: 0.5, marginBottom: 16 }} />
                        <h3 className="text-display" style={{ fontSize: '2rem' }}>{items.length === 0 ? '手账本还是空白的哦' : '找不到这件衣服呢'}</h3>
                        <p className="text-muted" style={{ marginTop: 8 }}>
                            {items.length === 0 ? '快把你的漂亮衣服“贴”进来吧！' : '换个关键词寻找看看？'}
                        </p>
                        {items.length === 0 && (
                            <button className="btn btn-primary" onClick={() => setShowUpload(true)} style={{ marginTop: 24 }}>
                                <Plus size={16} /> 第一件宝贝
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="wardrobe-grid animate-fadeIn">
                        {filtered.map((item, idx) => {
                            const cat = CATEGORIES.find(c => c.value === item.category);
                            return (
                                <div
                                    key={item.id}
                                    className={`wardrobe-item glass-card ${item.isPending ? 'uploading-pulse' : ''}`}
                                    style={{ animationDelay: `${idx * 50}ms`, padding: 8, position: 'relative' }}
                                    onClick={() => !item.isPending && setSelectedItem(item)}
                                >
                                    {item.isPending && (
                                        <div style={{ position: 'absolute', top: 10, right: 10, zIndex: 10, background: 'rgba(0,0,0,0.6)', color: 'white', padding: '4px 8px', borderRadius: 20, fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: 4 }}>
                                            <div className="spinner" style={{ width: 10, height: 10, borderTopColor: 'white' }}></div>
                                            同步中...
                                        </div>
                                    )}
                                    <div className="wardrobe-item-img-wrap" style={{ borderRadius: 'var(--radius-sketch-alt)', background: 'var(--clr-bg-mid)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        {item.imageUrl ? (
                                            <img src={item.imageUrl} alt={item.name} className="wardrobe-item-img" />
                                        ) : (
                                            <div className="spinner" style={{ width: 30, height: 30 }} />
                                        )}
                                        <div className="wardrobe-item-overlay">
                                            <Eye size={24} />
                                        </div>
                                    </div>
                                    <div className="wardrobe-item-info" style={{ padding: '12px 4px 4px', textAlign: 'center' }}>
                                        <h4 className="wardrobe-item-name" style={{ fontFamily: 'var(--font-display)', fontSize: '1.4rem', color: 'var(--clr-text-primary)' }}>{item.name}</h4>
                                        <div className="tags-row" style={{ marginTop: 6, justifyContent: 'center' }}>
                                            {cat && <span style={{ fontSize: '0.8rem', color: 'var(--clr-text-secondary)', background: 'var(--clr-bg-mid)', padding: '2px 8px', borderRadius: 20 }}>{cat.label}</span>}
                                            {item.occasion && <span style={{ fontSize: '0.8rem', color: 'var(--clr-text-secondary)', background: 'var(--clr-bg-mid)', padding: '2px 8px', borderRadius: 20 }}>{item.occasion}</span>}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {showUpload && (
                <UploadModal
                    onClose={() => setShowUpload(false)}
                    onSuccess={handleUploadSuccess}
                    userId={user?.uid}
                    uploadItem={uploadItem}
                />
            )}
            {selectedItem && (
                <ItemDetailModal
                    item={selectedItem}
                    onClose={() => setSelectedItem(null)}
                    onDelete={handleDelete}
                />
            )}
        </div>
    );
}
