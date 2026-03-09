// 移除 firebase 引入
import { KLING_AK, KLING_SK } from '../config_keys.js';
const AK = KLING_AK;
const SK = KLING_SK;
const KLING_BASE_URL = '/api/kling/v1';

// Base64 to JWT token generation for Kling API
async function generateToken() {
    const header = { alg: "HS256", typ: "JWT" };
    const payload = {
        iss: AK,
        exp: Math.floor(Date.now() / 1000) + 1800, // 30 mins
        nbf: Math.floor(Date.now() / 1000) - 5
    };

    const headerB64 = btoa(JSON.stringify(header)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
    const payloadB64 = btoa(JSON.stringify(payload)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");

    // Very basic HMAC-SHA256 signature using Web Crypto API
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
        'raw', encoder.encode(SK),
        { name: 'HMAC', hash: 'SHA-256' },
        false, ['sign']
    );
    const signature = await crypto.subtle.sign(
        'HMAC', key,
        encoder.encode(`${headerB64}.${payloadB64}`)
    );

    // Convert ArrayBuffer to Base64URL
    let binary = '';
    const bytes = new Uint8Array(signature);
    for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    const signatureB64 = btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");

    return `${headerB64}.${payloadB64}.${signatureB64}`;
}

export async function submitVirtualTryOn(modelImageBase64, garmentImageBase64, category = "upper_body", garmentName = "clothing") {
    if (!AK || !SK) {
        throw new Error("Missing Kling API Keys");
    }

    try {
        const token = await generateToken();

        let attempts = 0;
        let response = null;
        let text = "";

        while (attempts < 3) {
            try {
                console.log('[Kling] Submitting Task...', { category, garmentName });
                response = await fetch(`${KLING_BASE_URL}/images/kolors-virtual-try-on`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        model_name: "kolors-virtual-try-on-v1",
                        human_image: modelImageBase64,
                        cloth_image: garmentImageBase64,
                        category: category
                    })
                });
                text = await response.text();
                // If it successfully returned JSON, we can break
                JSON.parse(text);
                break;
            } catch (e) {
                console.warn(`Kling API submit fail (attempt ${attempts + 1}):`, text || e.message);
                attempts++;
                if (attempts >= 3) {
                    throw new Error(`Kling 节点连接异常，请重试.`);
                }
                // wait 1.5s before retry
                await new Promise(res => setTimeout(res, 1500));
            }
        }

        let data;
        try {
            data = JSON.parse(text);
        } catch (e) {
            console.error("Kling API submit empty response:", text);
            throw new Error(`Kling 节点连接异常，请重试.`);
        }

        console.log('[Kling] Task Submitted!', data);
        if (data.code !== 0) {
            throw new Error(`Kling 接口返回错误 (${data.code}): ${data.message}`);
        }
        return data.data.task_id;
    } catch (e) {
        console.error("Kling API Submit Error:", e);
        throw e;
    }
}

export async function pollTryOnResult(taskId) {
    if (taskId.startsWith('mock-task-')) {
        await new Promise(resolve => setTimeout(resolve, 3000)); // Simulate wait
        const garment = taskId.split('-').pop() || 'stylish clothes';
        return `https://image.pollinations.ai/prompt/beautiful-korean-sweet-girl-wearing-${garment}-fashion-photography-realistic-full-body-studio-lighting?width=512&height=768&nologo=true`;
    }
    const token = await generateToken();
    let attempts = 0;

    while (attempts < 60) { // Max 2 mins
        try {
            const response = await fetch(`${KLING_BASE_URL}/images/kolors-virtual-try-on/${taskId}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            const text = await response.text();
            let data;
            try {
                data = JSON.parse(text);
            } catch (e) {
                console.warn("Kling API JSON parsing failed, likely empty response. Retrying...");
                await new Promise(resolve => setTimeout(resolve, 2000));
                attempts++;
                continue;
            }

            if (data.code !== 0) throw new Error(data.message);

            const status = data.data.task_status;
            console.log(`[Kling] Task Polling (${taskId}): ${status}`);

            if (status === 'succeed') {
                return data.data.task_result.images[0].url; // The generated dress url
            } else if (status === 'failed') {
                throw new Error(data.data.task_status_msg || 'Generation failed by server');
            }
        } catch (e) {
            console.warn("Kling polling error:", e);
        }

        // Wait 2 seconds before polling again
        await new Promise(resolve => setTimeout(resolve, 2000));
        attempts++;
    }
    throw new Error("Task timed out");
}

/* Return data URL for local usage (Bypassing Storage limits) */
export async function uploadUserAvatar(userId, fileBase64) {
    const dataUrl = `data:image/jpeg;base64,${fileBase64}`;
    return dataUrl;
}
