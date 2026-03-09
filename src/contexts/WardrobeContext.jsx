import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { getItemsDB, addItemDB, deleteItemDB } from '../utils/db';
import { DEMO_ITEMS, DEMO_USER } from '../utils/demoData';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const WardrobeContext = createContext(null);

export function WardrobeProvider({ children }) {
    const { user, isDemoMode } = useAuth();
    const { error: toastError } = useToast();
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [optimisticItems, setOptimisticItems] = useState([]);
    const currentUidRef = useRef(null);

    // Helper: Final robustness for timestamps (Legacy Firestore vs New Number)
    const normalizeItem = useCallback((item) => {
        if (!item) return item;
        let ts = item.createdAt;
        if (typeof ts === 'object' && ts !== null) {
            ts = ts.seconds ? ts.seconds * 1000 : (ts.toMillis ? ts.toMillis() : Date.now());
        }
        return {
            ...item,
            createdAt: Number(ts) || Date.now()
        };
    }, []);

    // Load data from IndexedDB
    const loadItems = useCallback(async () => {
        const targetUid = isDemoMode ? DEMO_USER.uid : user?.uid;

        if (!targetUid) {
            currentUidRef.current = null;
            setItems([]);
            setOptimisticItems([]);
            setLoading(false);
            return;
        }

        if (currentUidRef.current !== targetUid) {
            setItems([]);
            setOptimisticItems([]);
            setLoading(true);
            currentUidRef.current = targetUid;
        }

        try {
            const allDbItems = await getItemsDB();

            // Standardize ALL items from DB
            let userItems = allDbItems
                .filter(doc => doc.userId === targetUid)
                .map(normalizeItem);

            // For demo mode, inject and standardize built-in DEMO_ITEMS
            if (isDemoMode) {
                const normalizedDemoItems = DEMO_ITEMS.map(normalizeItem);
                userItems = [...userItems, ...normalizedDemoItems];
            }

            // High-reliability sort
            userItems.sort((a, b) => b.createdAt - a.createdAt);

            if (currentUidRef.current === targetUid) {
                setItems(userItems);
                setLoading(false);
            }
        } catch (err) {
            console.error('Local DB load error:', err);
            setLoading(false);
        }
    }, [user?.uid, isDemoMode, normalizeItem]);

    useEffect(() => {
        loadItems();
    }, [loadItems]);

    // Local DB Item Deletion
    const deleteItem = useCallback(async (id) => {
        try {
            await deleteItemDB(id);
            setItems(prev => prev.filter(i => i.id !== id));
            return true;
        } catch (e) {
            console.error(e);
            return false;
        }
    }, []);

    const uploadItem = useCallback(async (file, previewUrl, meta, onSuccess) => {
        const targetUid = isDemoMode ? DEMO_USER.uid : user?.uid;
        if (!targetUid) return;

        const tempId = `opt_${Date.now()}`;
        const tempItem = {
            id: tempId,
            userId: targetUid,
            imageUrl: previewUrl,
            isPending: true,
            createdAt: Date.now(),
            ...meta
        };
        setOptimisticItems(prev => [tempItem, ...prev]);

        if (onSuccess) {
            onSuccess(isDemoMode ? '✨ 衣物已添加！（演示模式已存至本地）' : '✨ 衣物已添加！正在后台保存...');
        }

        (async () => {
            try {
                let finalUrl = previewUrl;

                if (file instanceof File || file instanceof Blob) {
                    finalUrl = await new Promise((resolve, reject) => {
                        const reader = new FileReader();
                        reader.onloadend = () => resolve(reader.result);
                        reader.onerror = reject;
                        reader.readAsDataURL(file);
                    });
                }

                const newItem = normalizeItem({
                    id: `local_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
                    userId: targetUid,
                    imageUrl: finalUrl,
                    createdAt: Date.now(),
                    optimisticId: tempId,
                    ...meta
                });

                await addItemDB(newItem);

                // Immediately update local state with normalized item
                setItems(prev => [newItem, ...prev].sort((a, b) => b.createdAt - a.createdAt));
                setOptimisticItems(prev => prev.filter(o => o.id !== tempId));

            } catch (err) {
                console.error('Save failed:', err);
                toastError('本地保存失败：' + err.message);
                setOptimisticItems(prev => prev.filter(o => o.id !== tempId));
            }
        })();
    }, [user?.uid, isDemoMode, toastError]);

    const allItems = useMemo(() => {
        // Linked and standalone items logic
        const enhancedRealItems = items.map(real => {
            if (!real.imageUrl && real.optimisticId) {
                const opt = optimisticItems.find(o => o.id === real.optimisticId);
                if (opt) return { ...real, imageUrl: opt.imageUrl, isPending: true };
            }
            return real;
        });

        const linkedOptIds = new Set(enhancedRealItems.map(r => r.optimisticId).filter(Boolean));
        const standaloneOpts = optimisticItems.filter(opt => !linkedOptIds.has(opt.id));

        const combined = [...standaloneOpts, ...enhancedRealItems];

        // Final sort safety: timestamps are already normalized numbers
        return combined.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }, [items, optimisticItems]);

    return (
        <WardrobeContext.Provider value={{ items: allItems, loading, uploadItem, deleteItem }}>
            {children}
        </WardrobeContext.Provider>
    );
}

export const useWardrobeContext = () => useContext(WardrobeContext);
export const useWardrobe = () => {
    const context = useWardrobeContext();
    if (context === undefined) {
        throw new Error("useWardrobe must be used within a WardrobeProvider");
    }
    return context;
};
