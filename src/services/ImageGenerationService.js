/**
 * ImageGenerationService.js
 * Uses Pollinations.ai (completely free, no API key, FLUX model)
 * to generate Korean anime-style OOTD fashion illustrations
 */

import { ZHIPU_KEY } from '../config_keys';
import { checkAndConsumeQuota } from '../utils/deviceQuota';

/**
 * Generate a Korean anime-style OOTD fashion illustration
 * based on selected outfit items using Zhipu Cogview-3-Plus
 */
export async function generateOOTDIllustration(items, scene = '', characterDesc = '') {
    // 设备配额检查：非本机设备最多使用2次
    const quota = checkAndConsumeQuota('illustration');
    if (!quota.allowed) {
        throw new Error('您的手账插画生成次数已达上限（2次）😊\n如需无限使用，请联系开发者获取授权。');
    }
    const now = new Date();
    const dateTag = `${now.getMonth() + 1}${String(now.getDate()).padStart(2, '0')}`;

    const outfitParts = [];
    const outerwear = items.find(i => i.category === 'outerwear');
    const tops = items.find(i => i.category === 'tops' || i.category === 'dresses');
    const bottoms = items.find(i => i.category === 'bottoms');
    const shoes = items.find(i => i.category === 'shoes');
    const bag = items.find(i => i.category === 'bags');

    if (outerwear) outfitParts.push(outerwear.color ? `${outerwear.color} ${outerwear.name}` : outerwear.name);
    if (tops) outfitParts.push(tops.color ? `${tops.color} ${tops.name}` : tops.name);
    if (bottoms) outfitParts.push(bottoms.color ? `${bottoms.color} ${bottoms.name}` : bottoms.name);
    if (shoes) outfitParts.push(shoes.color ? `${shoes.color} ${shoes.name}` : shoes.name);
    if (bag) outfitParts.push(bag.name);

    const outfitDesc = outfitParts.length > 0
        ? outfitParts.join(', ')
        : '精致时尚穿搭';
    const prompt = `动漫水彩高级手账排版设计（参考小红书大热的马克笔手绘穿搭博主风格）。请严格按照以下构图：左侧画一个穿着这套衣服的韩系甜美长卷发女生全身立绘；并在旁边画一个小比例的Q版女生展示内搭；右侧错落有致地单独画出每一件单品（${outfitDesc}）的平铺手绘草图，并在单品旁加上手写体小字标注。画面右上角画一个显眼的深粉色方形色块标签，上面写黑色的 "#OOTD" 及下方写数字 1011。纯白底色，画面大量留白，整体充满精致感和水彩马克笔手绘质感。`;

    const response = await fetch('/api/zhipu/api/paas/v4/images/generations', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${ZHIPU_KEY}`
        },
        body: JSON.stringify({
            model: "glm-image",
            prompt: prompt,
            size: "1280x1280"
        })
    });

    const data = await response.json();
    if (data.data && data.data[0]) {
        return data.data[0].url;
    }
    throw new Error(data.error?.message || "生图失败");
}

/**
 * Generate a simple scene illustration (for Calendar mood board)
 */
export function generateSceneMoodboard(scene, colorPalette = 'soft pink') {
    const prompt = `Korean aesthetic mood board, ${scene}, ${colorPalette} color palette, watercolor illustration, minimalist, white background, cute stickers, fashion elements`;
    return `${POLLINATIONS_BASE}/${encodeURIComponent(prompt)}?width=512&height=512&seed=${Date.now()}&model=flux&nologo=true`;
}
