/**
 * deviceQuota.js
 * 按设备指纹控制功能限额
 * - 当前设备（开发设备）不受限制
 * - 其他设备：每项功能最多使用 2 次
 *
 * 设备指纹通过本地 LocalStorage 唯一标识存储
 * 开发设备指纹通过 VITE_DEV_DEVICE_ID 环境变量或 localStorage.devDeviceId 识别
 */

// ───────────────────────────────────────────────
// 获取 / 生成设备唯一ID
// ───────────────────────────────────────────────
function getDeviceId() {
    let id = localStorage.getItem('__device_id__');
    if (!id) {
        id = 'dev_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10);
        localStorage.setItem('__device_id__', id);
    }
    return id;
}

// ───────────────────────────────────────────────
// 判断是否是「开发设备」（不受限制）
// 开发设备标识：在当前设备上 localStorage 中设置 '__is_dev_device__' = '1'
// 或者 hostname 是 localhost / 127.0.0.1
// ───────────────────────────────────────────────
function isDevDevice() {
    // 本地 dev 标记（我们在此处自动标记 localhost 为 dev 设备）
    if (typeof window !== 'undefined') {
        const hostname = window.location.hostname;
        if (hostname === 'localhost' || hostname === '127.0.0.1') {
            return true;
        }
        if (localStorage.getItem('__is_dev_device__') === '1') {
            return true;
        }
    }
    return false;
}

/**
 * 获取某功能的已使用次数
 * @param {string} featureKey - 功能标识，如 'tryon' | 'illustration'
 */
function getUsageCount(featureKey) {
    const raw = localStorage.getItem(`__quota_${featureKey}__`);
    return raw ? parseInt(raw, 10) : 0;
}

/**
 * 增加某功能的使用计数
 * @param {string} featureKey
 */
function incrementUsage(featureKey) {
    const cur = getUsageCount(featureKey);
    localStorage.setItem(`__quota_${featureKey}__`, String(cur + 1));
}

// ───────────────────────────────────────────────
// 对外接口
// ───────────────────────────────────────────────

const QUOTA_LIMIT = 2; // 非开发设备的免费次数

/**
 * 检查是否还有配额，并自动消耗一次
 * @param {string} featureKey - 功能标识
 * @returns {{ allowed: boolean, remaining: number, isDev: boolean }}
 */
export function checkAndConsumeQuota(featureKey) {
    if (isDevDevice()) {
        return { allowed: true, remaining: Infinity, isDev: true };
    }

    const used = getUsageCount(featureKey);
    if (used >= QUOTA_LIMIT) {
        return { allowed: false, remaining: 0, isDev: false };
    }

    incrementUsage(featureKey);
    return { allowed: true, remaining: QUOTA_LIMIT - used - 1, isDev: false };
}

/**
 * 查询当前剩余配额（不消耗）
 * @param {string} featureKey
 */
export function getRemainingQuota(featureKey) {
    if (isDevDevice()) return Infinity;
    return Math.max(0, QUOTA_LIMIT - getUsageCount(featureKey));
}
