/**
 * Wardrobe category constants
 */
export const CATEGORIES = [
    { value: 'tops', label: '上衣', emoji: '👕' },
    { value: 'bottoms', label: '裤装', emoji: '👖' },
    { value: 'outerwear', label: '外套', emoji: '🧥' },
    { value: 'dresses', label: '连衣裙', emoji: '👗' },
    { value: 'shoes', label: '鞋子', emoji: '👟' },
    { value: 'bags', label: '包包', emoji: '👜' },
    { value: 'accessories', label: '配饰', emoji: '💍' },
];

export const SEASONS = [
    { value: 'spring', label: '春季', emoji: '🌸' },
    { value: 'summer', label: '夏季', emoji: '☀️' },
    { value: 'autumn', label: '秋季', emoji: '🍂' },
    { value: 'winter', label: '冬季', emoji: '❄️' },
    { value: 'all', label: '四季', emoji: '✨' },
];

export const STYLES = [
    { value: 'casual', label: '休闲', emoji: '😊' },
    { value: 'formal', label: '正式', emoji: '💼' },
    { value: 'sport', label: '运动', emoji: '🏃' },
    { value: 'elegant', label: '优雅', emoji: '👑' },
    { value: 'streetwear', label: '街头', emoji: '🔥' },
    { value: 'vintage', label: '复古', emoji: '🕰️' },
    { value: 'minimalist', label: '简约', emoji: '◻️' },
];

export const OCCASIONS = [
    { value: 'daily', label: '日常出行', emoji: '🚶' },
    { value: 'work', label: '职场办公', emoji: '💼' },
    { value: 'date', label: '约会', emoji: '💕' },
    { value: 'travel', label: '旅行', emoji: '✈️' },
    { value: 'party', label: '派对', emoji: '🎉' },
    { value: 'sport', label: '运动健身', emoji: '🏋️' },
    { value: 'homewear', label: '居家', emoji: '🏠' },
];

export const COLORS = [
    { value: 'white', label: '白色', hex: '#f5f5f5' },
    { value: 'black', label: '黑色', hex: '#1a1a1a' },
    { value: 'grey', label: '灰色', hex: '#9ca3af' },
    { value: 'navy', label: '深蓝', hex: '#1e3a5f' },
    { value: 'blue', label: '蓝色', hex: '#3b82f6' },
    { value: 'green', label: '绿色', hex: '#22c55e' },
    { value: 'red', label: '红色', hex: '#ef4444' },
    { value: 'pink', label: '粉色', hex: '#f472b6' },
    { value: 'purple', label: '紫色', hex: '#a855f7' },
    { value: 'yellow', label: '黄色', hex: '#eab308' },
    { value: 'orange', label: '橙色', hex: '#f97316' },
    { value: 'brown', label: '棕色', hex: '#92400e' },
    { value: 'beige', label: '米色', hex: '#d4b896' },
    { value: 'multicolor', label: '多色', hex: 'linear-gradient(135deg,#ef4444,#3b82f6,#22c55e)' },
];

export const MATERIALS = [
    { value: 'cotton', label: '纯棉', emoji: '🧶' },
    { value: 'denim', label: '牛仔', emoji: '👖' },
    { value: 'silk', label: '真丝', emoji: '✨' },
    { value: 'leather', label: '皮质', emoji: '🧥' },
    { value: 'wool', label: '羊毛', emoji: '🐑' },
    { value: 'polyester', label: '聚酯纤维', emoji: '🧪' },
    { value: 'linen', label: '亚麻', emoji: '🌾' },
];

/**
 * Get label by value from a list
 */
export const getLabel = (list, value) =>
    list.find(i => i.value === value)?.label ?? value;

/**
 * Get emoji by value from a list
 */
export const getEmoji = (list, value) =>
    list.find(i => i.value === value)?.emoji ?? '';
