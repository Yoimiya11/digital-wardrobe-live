import React, { createContext, useContext, useState, useEffect } from 'react';

const GalleryContext = createContext(null);

export function GalleryProvider({ children }) {
    // tryonHistory: [{ id, url, items: [...], createdAt }]
    // illustHistory: [{ id, url, items: [...], createdAt }]
    const [tryonHistory, setTryonHistory] = useState(() => {
        const saved = localStorage.getItem('__gallery_tryon');
        return saved ? JSON.parse(saved) : [];
    });
    const [illustHistory, setIllustHistory] = useState(() => {
        const saved = localStorage.getItem('__gallery_illust');
        return saved ? JSON.parse(saved) : [];
    });
    const [outfits, setOutfits] = useState(() => {
        const saved = localStorage.getItem('__gallery_outfits');
        return saved ? JSON.parse(saved) : [];
    });

    useEffect(() => {
        localStorage.setItem('__gallery_tryon', JSON.stringify(tryonHistory));
    }, [tryonHistory]);

    useEffect(() => {
        localStorage.setItem('__gallery_illust', JSON.stringify(illustHistory));
    }, [illustHistory]);

    useEffect(() => {
        localStorage.setItem('__gallery_outfits', JSON.stringify(outfits));
    }, [outfits]);

    const addTryon = (url, items) => {
        setTryonHistory(prev => [{ id: Date.now(), url, items, createdAt: Date.now() }, ...prev]);
    };

    const addIllust = (url, items) => {
        setIllustHistory(prev => [{ id: Date.now(), url, items, createdAt: Date.now() }, ...prev]);
    };

    const addOutfit = (name, items, illustrationUrl) => {
        setOutfits(prev => [{ id: Date.now(), name, items, illustration: illustrationUrl, createdAt: Date.now() }, ...prev]);
    };

    const removeTryon = (id) => setTryonHistory(prev => prev.filter(i => i.id !== id));
    const removeIllust = (id) => setIllustHistory(prev => prev.filter(i => i.id !== id));
    const removeOutfit = (id) => setOutfits(prev => prev.filter(i => i.id !== id));

    return (
        <GalleryContext.Provider value={{
            tryonHistory, illustHistory, outfits,
            addTryon, addIllust, addOutfit,
            removeTryon, removeIllust, removeOutfit
        }}>
            {children}
        </GalleryContext.Provider>
    );
}

export const useGallery = () => useContext(GalleryContext);
