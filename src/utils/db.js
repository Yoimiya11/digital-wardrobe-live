// IndexedDB wrapper for Digital Wardrobe
export const initDB = () => {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('WardrobeDB', 2); // Upgrade to version 2
        request.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains('wardrobeItems')) {
                db.createObjectStore('wardrobeItems', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('calendarPlans')) {
                db.createObjectStore('calendarPlans', { keyPath: 'userId' });
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
};

export const getItemsDB = async () => {
    const db = await initDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction('wardrobeItems', 'readonly');
        const store = transaction.objectStore('wardrobeItems');
        const request = store.getAll();
        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error);
    });
};

export const addItemDB = async (item) => {
    const db = await initDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction('wardrobeItems', 'readwrite');
        const store = transaction.objectStore('wardrobeItems');
        const request = store.add(item);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
};

export const updateItemDB = async (item) => {
    const db = await initDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction('wardrobeItems', 'readwrite');
        const store = transaction.objectStore('wardrobeItems');
        const request = store.put(item);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
};

export const deleteItemDB = async (id) => {
    const db = await initDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction('wardrobeItems', 'readwrite');
        const store = transaction.objectStore('wardrobeItems');
        const request = store.delete(id);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
};

// Calendar Storage
export const getCalendarDB = async (userId) => {
    const db = await initDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction('calendarPlans', 'readonly');
        const store = transaction.objectStore('calendarPlans');
        const request = store.get(userId);
        request.onsuccess = () => resolve(request.result?.outfitMap || {});
        request.onerror = () => reject(request.error);
    });
};

export const setCalendarDB = async (userId, outfitMap) => {
    const db = await initDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction('calendarPlans', 'readwrite');
        const store = transaction.objectStore('calendarPlans');
        const request = store.put({ userId, outfitMap });
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
};

