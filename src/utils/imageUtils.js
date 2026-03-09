export const compressImageBase64 = async (urlOrBlob, maxWidth = 800) => {
    return new Promise(async (resolve, reject) => {
        try {
            let srcUrl = urlOrBlob;

            // If it's a URL, fetch it to make sure we don't hit CORS issues when drawing
            if (typeof urlOrBlob === 'string' && urlOrBlob.startsWith('http')) {
                const res = await fetch(urlOrBlob);
                const blob = await res.blob();
                srcUrl = URL.createObjectURL(blob);
            } else if (urlOrBlob instanceof Blob || urlOrBlob instanceof File) {
                srcUrl = URL.createObjectURL(urlOrBlob);
            }

            const img = new Image();
            img.crossOrigin = 'Anonymous';

            img.onload = () => {
                const canvas = document.createElement('canvas');
                let { width, height } = img;

                if (width > maxWidth) {
                    height = Math.floor(height * (maxWidth / width));
                    width = maxWidth;
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                // Compress to JPEG with 0.90 quality for balanced speed/sharpness
                const dataUrl = canvas.toDataURL('image/jpeg', 0.90);
                resolve(dataUrl.split(',')[1]); // return just the base64 payload part

                if (srcUrl.startsWith('blob:')) {
                    URL.revokeObjectURL(srcUrl);
                }
            };

            img.onerror = (err) => {
                if (srcUrl.startsWith('blob:')) URL.revokeObjectURL(srcUrl);
                reject(err);
            };

            img.src = srcUrl;
        } catch (error) {
            reject(error);
        }
    });
};

export const compressImageToBlob = async (urlOrBlob, maxWidth = 800, keepTransparency = false) => {
    return new Promise(async (resolve, reject) => {
        try {
            let srcUrl = urlOrBlob;
            if (typeof urlOrBlob === 'string' && urlOrBlob.startsWith('http')) {
                const res = await fetch(urlOrBlob);
                const blob = await res.blob();
                srcUrl = URL.createObjectURL(blob);
            } else if (urlOrBlob instanceof Blob || urlOrBlob instanceof File) {
                srcUrl = URL.createObjectURL(urlOrBlob);
            }

            const img = new Image();
            img.crossOrigin = 'Anonymous';

            img.onload = () => {
                const canvas = document.createElement('canvas');
                let { width, height } = img;

                if (width > maxWidth) {
                    height = Math.floor(height * (maxWidth / width));
                    width = maxWidth;
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                const type = keepTransparency ? 'image/png' : 'image/jpeg';
                const quality = keepTransparency ? undefined : 0.90;

                canvas.toBlob((blob) => {
                    resolve(blob);
                }, type, quality);

                if (srcUrl.startsWith('blob:')) {
                    URL.revokeObjectURL(srcUrl);
                }
            };

            img.onerror = (err) => {
                if (srcUrl.startsWith('blob:')) URL.revokeObjectURL(srcUrl);
                reject(err);
            };

            img.src = srcUrl;
        } catch (error) {
            reject(error);
        }
    });
};
