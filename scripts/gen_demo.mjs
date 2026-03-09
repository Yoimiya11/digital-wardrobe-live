import fs from 'fs';
import path from 'path';

// Using Node 18+ built-in fetch
const KEY = "3d40f4d267844061bfa0728955a47c65.mNdUzPJvq5utGfLm";

const ITEMS = [
    { id: 'whiteTee', prompt: "一件纯白底的白色短袖T恤平铺图，逼真高画质摄影，单件，无模特身体，纯白色背景RGB(255,255,255)" },
    { id: 'blackHoodie', prompt: "一件纯白底的黑色连帽卫衣平铺图，逼真高画质摄影，单件，无模特身体，纯白色背景RGB(255,255,255)" },
    { id: 'denimJacket', prompt: "一件纯白底的蓝色牛仔外套平铺图，逼真高画质摄影，单件，无模特身体，纯白色背景RGB(255,255,255)" },
    { id: 'trench', prompt: "一件纯白底的卡其色风衣平铺图，逼真高画质摄影，单件，无模特身体，纯白色背景RGB(255,255,255)" },
    { id: 'blueJeans', prompt: "一条纯白底的浅蓝色直筒牛仔裤平铺图，逼真高画质摄影，单条，无模特身体，纯白色背景RGB(255,255,255)" },
    { id: 'blackTrousers', prompt: "一条纯白底的黑色西装长裤平铺图，逼真高画质摄影，单条，无模特身体，纯白色背景RGB(255,255,255)" },
    { id: 'floralDress', prompt: "一件纯白底的碎花吊带连衣短裙平铺图，逼真高画质摄影，单件，无模特身体，纯白色背景RGB(255,255,255)" },
    { id: 'skirt', prompt: "一条纯白底的格纹A字半身裙平铺图，逼真高画质摄影，单条，无模特身体，纯白色背景RGB(255,255,255)" },
    { id: 'whiteSneakers', prompt: "一双纯白底的白色运动鞋俯视图，逼真高画质摄影，无模特身体，纯白色背景RGB(255,255,255)" },
    { id: 'heels', prompt: "一双纯白底的黑色高跟鞋平面侧视图，逼真高画质摄影，无模特身体，纯白色背景RGB(255,255,255)" },
    { id: 'toteBag', prompt: "一个纯白底的帆布托特包平铺图，逼真高画质摄影，无模特身体，纯白色背景RGB(255,255,255)" },
    { id: 'blouse', prompt: "一件纯白底的白色丝绸衬衫平铺图，逼真高画质摄影，单件，无模特身体，纯白色背景RGB(255,255,255)" }
];

async function generateImage(prompt) {
    const res = await fetch("https://open.bigmodel.cn/api/paas/v4/images/generations", {
        method: 'POST',
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${KEY}`
        },
        body: JSON.stringify({ model: "cogview-3-plus", prompt })
    });
    const data = await res.json();
    if (data.data && data.data[0]) {
        return data.data[0].url;
    }
    throw new Error(JSON.stringify(data));
}

async function delay(ms) {
    return new Promise(res => setTimeout(res, ms));
}

async function main() {
    const pubDir = path.join(process.cwd(), 'public', 'demo');
    if (!fs.existsSync(pubDir)) fs.mkdirSync(pubDir, { recursive: true });

    for (let i = 0; i < ITEMS.length; i++) {
        const item = ITEMS[i];
        console.log(`Generating ${item.id}...`);
        try {
            const url = await generateImage(item.prompt);
            const imgRes = await fetch(url);
            const buffer = await imgRes.arrayBuffer();
            fs.writeFileSync(path.join(pubDir, `${item.id}.jpg`), Buffer.from(buffer));
            console.log(`Saved ${item.id}.jpg`);
            await delay(1000); // polite pause between requests
        } catch (e) {
            console.error(`Failed ${item.id}:`, e.message);
        }
    }
}
main();
