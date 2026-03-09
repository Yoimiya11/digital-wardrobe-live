import React, { createContext, useContext, useState, useCallback } from 'react';
import { useToast } from './ToastContext';
import { useGallery } from './GalleryContext';

const TasksContext = createContext(null);

export function TasksProvider({ children }) {
    const [tasks, setTasks] = useState([]); // { id, type: 'tryon'|'illustration', status: 'pending'|'success'|'error', resultUrl: null, error: null, createdAt: number }
    const { success, error: toastError, info } = useToast();
    const { addTryon, addIllust } = useGallery();

    const runTask = useCallback(async (task) => {
        const id = Date.now();
        const newTask = { ...task, id, createdAt: id, status: 'pending' };
        setTasks(prev => [...prev, newTask]);

        info(`开始后台生成${task.type === 'tryon' ? '试穿效果' : '手账插画'}，您可以离开当前页面漫游`);

        try {
            const resultUrl = await task.execute();
            // 成功后自动存入图鉴
            if (task.type === 'tryon') addTryon(resultUrl, task.items);
            if (task.type === 'illustration') addIllust(resultUrl, task.items);

            setTasks(prev => prev.map(t => t.id === id ? { ...t, status: 'success', resultUrl } : t));
            success(`✨ ${task.type === 'tryon' ? '试穿' : '手账'}任务已在后台完成并存入图鉴！`);
        } catch (error) {
            setTasks(prev => prev.map(t => t.id === id ? { ...t, status: 'error', error: error.message } : t));
            toastError('后台任务报错：' + error.message);
        }
    }, [info, success, toastError, addTryon, addIllust]);

    const updateTask = useCallback((id, updates) => {
        setTasks(prev => prev.map(t => t.id === id ? { ...t, ...updates } : t));
    }, []);

    const removeTask = useCallback((id) => {
        setTasks(prev => prev.filter(t => t.id !== id));
    }, []);

    const clearFinishedTasks = useCallback(() => {
        setTasks(prev => prev.filter(t => t.status === 'pending'));
    }, []);

    const resolveTask = useCallback((id, url) => {
        updateTask(id, { status: 'success', resultUrl: url });
        success('✨ 有一份后台生成任务已完成！');
    }, [updateTask, success]);

    const rejectTask = useCallback((id, errMessage) => {
        updateTask(id, { status: 'error', error: errMessage });
        toastError('后台生成任务遇到问题：' + errMessage);
    }, [updateTask, toastError]);

    return (
        <TasksContext.Provider value={{ tasks, runTask, updateTask, removeTask, clearFinishedTasks }}>
            {children}
            {tasks.length > 0 && (
                <div className="fixed bottom-24 right-6 z-50 flex flex-col gap-2 pointer-events-none">
                    {tasks.map(task => (
                        <div key={task.id} className="bg-white p-3 rounded-lg shadow-xl border border-pink-100 w-64 pointer-events-auto transition-all animate-slide-up">
                            <div className="flex justify-between items-center mb-1">
                                <span className="text-sm font-medium text-gray-800">
                                    {task.type === 'tryon' ? '👗 AI 试衣任务' : '🎨 手账插画任务'}
                                </span>
                                {task.status === 'pending' && <span className="animate-spin w-4 h-4 rounded-full border-2 border-pink-500 border-t-transparent"></span>}
                                {task.status === 'success' && <span className="text-green-500 text-xs">完成</span>}
                                {task.status === 'error' && <span className="text-red-500 text-xs text-right truncate max-w-24 border" title={task.error}>失败</span>}
                            </div>
                            <div className="text-xs text-gray-500 truncate">
                                {task.status === 'pending' ? '正在后台排队生成中...' : (task.status === 'success' ? '生成成功，已存入图鉴！' : task.error)}
                            </div>
                            {task.status !== 'pending' && (
                                <button onClick={() => removeTask(task.id)} className="mt-2 text-xs text-pink-500 w-full text-center hover:bg-pink-50 py-1 rounded">
                                    关闭通知
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </TasksContext.Provider>
    );
}

export const useTasks = () => useContext(TasksContext);
