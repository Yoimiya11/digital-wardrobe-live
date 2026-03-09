/**
 * AI Fashion Processor V2.0 (Girly Sketchbook Edition)
 * Mocks the behavior of background removal, auto-categorization, and e-commerce parsing.
 */

// Simulates background removal, optionally applying a "sketch outline" effect
export const removeBackgroundMock = async (file, applySketchEffect = false) => {
    return new Promise((resolve) => {
        setTimeout(() => {
            // In a real app, if applySketchEffect=true, we'd add drawn borders.
            // Here we just return an objectURL to simulate success.
            resolve(URL.createObjectURL(file));
        }, 1500);
    });
};

// Real backend fetch for E-commerce URL parsing
export const parseEcommerceUrlMock = async (url) => {
    try {
        const response = await fetch('http://localhost:3001/api/scrape', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ url })
        });

        if (!response.ok) {
            throw new Error(`Scraper failed with status: ${response.status}`);
        }

        const data = await response.json();
        return data;
    } catch (e) {
        console.warn("Scraper backend unavailable or failed, using fallback.", e);
        // Fallback simulate extracted data if backend is not running
        return new Promise((resolve) => setTimeout(() => resolve({
            name: "精选复古针织衫 (离线兜底数据)",
            imageUrl: "https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=500&q=80",
            category: "tops",
            style: "vintage",
            season: "winter",
            material: "针织",
            occasion: "日常",
            price: "¥189.00"
        }), 1000));
    }
};

// Advanced auto-tagging
export const categorizeClothingMock = async (fileName) => {
    return new Promise((resolve) => {
        setTimeout(() => {
            const name = fileName.toLowerCase();
            let category = 'tops';
            let style = 'casual';
            let season = 'all';
            let material = '棉质';
            let occasion = '日常';

            if (name.includes('shir') || name.includes('hoodie')) category = 'tops';
            if (name.includes('pant') || name.includes('jean') || name.includes('skirt') || name.includes('裤')) category = 'bottoms';
            if (name.includes('coat') || name.includes('jacket') || name.includes('外套')) category = 'outerwear';
            if (name.includes('shoe') || name.includes('sneaker') || name.includes('鞋')) category = 'shoes';
            if (name.includes('dress') || name.includes('裙')) category = 'dresses';

            if (name.includes('formal') || name.includes('suit') || name.includes('正装')) {
                style = 'formal'; occasion = '职场';
            }
            if (name.includes('sport') || name.includes('run') || name.includes('运动')) {
                style = 'sport'; occasion = '运动'; material = '速干';
            }
            if (name.includes('vintage') || name.includes('复古')) {
                style = 'vintage';
            }

            if (name.includes('winter') || name.includes('snow') || name.includes('冬')) { season = 'winter'; material = '羊毛/抓绒'; }
            if (name.includes('summer') || name.includes('hot') || name.includes('夏')) { season = 'summer'; material = '亚麻/真丝'; }

            resolve({ category, style, season, material, occasion });
        }, 1200);
    });
};
