/**
 * BackgroundRemovalService.js
 * Uses @imgly/background-removal (runs locally in browser via WASM/WebGL)
 * No API key required - completely free and unlimited
 */

let removeBackgroundFn = null;

async function loadLib() {
    if (removeBackgroundFn) return removeBackgroundFn;
    const mod = await import('@imgly/background-removal');
    removeBackgroundFn = mod.removeBackground;
    return removeBackgroundFn;
}

/**
 * Remove background from an image file
 * @param {File|Blob} file - Image file
 * @returns {Promise<string>} - Object URL of the transparent PNG
 */
export async function removeBackground(file, onProgress) {
    const removeBg = await loadLib();

    const config = {
        publicPath: 'https://fastly.jsdelivr.net/npm/@imgly/background-removal@1.4.5/dist/',
        model: 'small',
        progress: (key, current, total) => {
            if (onProgress) onProgress(Math.round((current / total) * 100));
        },
        output: { format: 'image/png', quality: 0.8 }
    };

    const resultBlob = await removeBg(file, config);
    return URL.createObjectURL(resultBlob);
}

/**
 * Convert an image file to a transparent-ready blob URL without processing
 * (Fallback for when @imgly is unavailable - just returns original)
 */
export async function getImagePreviewUrl(file) {
    return URL.createObjectURL(file);
}

/**
 * Check if background removal is supported in current browser
 */
export function isBgRemovalSupported() {
    return typeof WebAssembly !== 'undefined';
}
