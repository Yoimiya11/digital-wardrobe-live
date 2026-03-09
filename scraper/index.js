const express = require('express');
const cors = require('cors');
const puppeteer = require('puppeteer');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3001;

// Simple scraping function
async function scrapeProduct(url) {
    let browser;
    try {
        browser = await puppeteer.launch({
            headless: 'new',
            args: ['--no-sandbox', '--disable-setuid-sandbox']
            // For Taobao/JD, sometimes full headless gets blocked easily, but we'll try standard first.
        });
        const page = await browser.newPage();

        // Anti-bot detection mitigation basics
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36');
        await page.setExtraHTTPHeaders({
            'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8'
        });

        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });

        // Extremely basic extraction logic attempting to find a large image
        // Taobao/JD DOM patterns change frequently, this is a heuristic approach
        // Try to handle mobile pages and extract real product image
        const data = await page.evaluate(() => {
            let title = document.title;
            let imageUrl = '';

            // Look for common main image selectors
            const imgSelectors = [
                'img.img-main',      // generic mobile
                '.pic-main img',
                '#spec-n1 img',      // JD
                '[class^="mainPic"] img', // newer taobao/tmall PC
                '[class^="carousel"] img', // newer taobao/tmall Mobile
                'meta[property="og:image"]', // OpenGraph fallback
                '#J_ImgBooth'        // older taobao
            ];

            for (let selector of imgSelectors) {
                const elements = document.querySelectorAll(selector);
                for (let el of elements) {
                    if (el.tagName === 'META') {
                        imageUrl = el.getAttribute('content');
                    } else {
                        // Avoid placeholders
                        const src = el.src || el.getAttribute('data-src') || el.getAttribute('data-ks-lazyload');
                        if (src && !src.includes('placeholder') && !src.includes('loading')) {
                            imageUrl = src;
                            break;
                        }
                    }
                }
                if (imageUrl) break;
            }

            // Fallback: finding the largest image on the page
            if (!imageUrl) {
                const images = Array.from(document.querySelectorAll('img'));
                let maxArea = 0;
                let bestImg = null;
                for (let img of images) {
                    const rect = img.getBoundingClientRect();
                    const area = rect.width * rect.height;
                    const src = img.src || img.getAttribute('data-src');
                    // Usually product images are somewhat square and large
                    if (area > maxArea && rect.width > 200 && rect.height > 200 && src && !src.includes('placeholder')) {
                        maxArea = area;
                        bestImg = img;
                    }
                }
                if (bestImg) imageUrl = bestImg.src || bestImg.getAttribute('data-src');
            }

            // Clean up title
            title = title.replace(/- 淘宝网$/, '').replace(/ - 京东$/, '').trim();

            // Make URL absolute if it lacks protocol (common in Taobao)
            if (imageUrl && imageUrl.startsWith('//')) {
                imageUrl = 'https:' + imageUrl;
            }

            // Some images are scaled down with _500x500q90.jpg suffix, try to get original
            if (imageUrl) {
                imageUrl = imageUrl.replace(/_\d+x\d+[a-zA-Z0-9_]*\.jpg(_.webp)?$/, '');
            }

            return { title, imageUrl };
        });

        return data;

    } catch (error) {
        console.error('Error scraping:', error);
        throw error;
    } finally {
        if (browser) {
            await browser.close();
        }
    }
}

app.post('/api/scrape', async (req, res) => {
    const { url } = req.body;
    if (!url) {
        return res.status(400).json({ error: 'URL is required' });
    }

    try {
        console.log(`Scraping URL: ${url}`);
        const result = await scrapeProduct(url);

        if (!result.imageUrl) {
            // Soft fail fallback
            return res.status(200).json({
                success: true,
                warning: 'Could not automatically find main image',
                title: result.title || '未知商品',
                imageUrl: null
            });
        }

        res.json({
            success: true,
            title: result.title,
            // Prefix with our proxy to avoid canvas/blob CORS issues in the browser
            imageUrl: `http://localhost:3001/api/proxy-image?url=${encodeURIComponent(result.imageUrl)}`
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to scrape product. The site might be blocking us.' });
    }
});

// Proxy endpoint to bypass CORS when frontend tries to download the image blob
app.get('/api/proxy-image', async (req, res) => {
    const { url } = req.query;
    if (!url) return res.status(400).send('URL is required');

    try {
        const response = await fetch(decodeURIComponent(url), {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
                // Many e-commerce CDNs require referer to be empty or matching
                'Referer': ''
            }
        });

        if (!response.ok) throw new Error(`Failed to fetch image: ${response.statusText}`);

        const contentType = response.headers.get('content-type');
        if (contentType) res.setHeader('Content-Type', contentType);

        // Stream the image back
        response.body.pipe(res);
    } catch (error) {
        console.error('Proxy error:', error);
        res.status(500).send('Failed to proxy image');
    }
});

app.listen(PORT, () => {
    console.log(`Scraper service running on port ${PORT}`);
});
