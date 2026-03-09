import { useWardrobeContext } from '../contexts/WardrobeContext';

export function useWardrobe() {
    const context = useWardrobeContext();
    if (!context) {
        throw new Error('useWardrobe must be used within a WardrobeProvider');
    }
    return {
        items: context.items,
        loading: context.loading,
        uploadItem: context.uploadItem,
        deleteItem: context.deleteItem,
        refetch: () => { }
    };
}
