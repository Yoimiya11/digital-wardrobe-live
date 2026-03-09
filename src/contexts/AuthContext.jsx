import { createContext, useContext, useState, useEffect } from 'react';
import { auth } from '../firebase';
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
    updateProfile,
} from 'firebase/auth';
import { DEMO_USER } from '../utils/demoData';

const AuthContext = createContext(null);

const DEMO_SESSION_KEY = 'dw_demo_mode';

// Check if Firebase is properly configured (not placeholder values)
const isFirebaseConfigured = () => {
    try {
        const apiKey = auth.app.options.apiKey;
        return apiKey && apiKey !== 'YOUR_API_KEY';
    } catch {
        return false;
    }
};

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    // 【修复 P1-1】从 sessionStorage 恢复演示模式，刷新不掉线
    const [isDemoMode, setIsDemoMode] = useState(() => {
        return sessionStorage.getItem(DEMO_SESSION_KEY) === '1';
    });

    useEffect(() => {
        // 如果已是演示模式（刷新恢复），直接设置演示用户
        if (isDemoMode) {
            setUser(DEMO_USER);
            setLoading(false);
            return;
        }

        if (!isFirebaseConfigured()) {
            setLoading(false);
            return;
        }

        const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
            setUser(firebaseUser);
            setLoading(false);
        });
        return unsubscribe;
    }, [isDemoMode]);

    const register = async (email, password, displayName) => {
        if (!isFirebaseConfigured()) {
            throw new Error('Firebase 未配置，请尝试使用演示模式。');
        }
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(cred.user, { displayName });
        return cred.user;
    };

    const login = async (email, password) => {
        if (!isFirebaseConfigured()) {
            throw new Error('Firebase 未配置，请尝试使用演示模式。');
        }
        // 清除演示态
        sessionStorage.removeItem(DEMO_SESSION_KEY);
        setIsDemoMode(false);
        return signInWithEmailAndPassword(auth, email, password);
    };

    const loginDemo = () => {
        // 【修复 P1-1】持久化到 sessionStorage，刷新后仍可恢复
        sessionStorage.setItem(DEMO_SESSION_KEY, '1');
        setIsDemoMode(true);
        setUser(DEMO_USER);
    };

    const logout = async () => {
        sessionStorage.removeItem(DEMO_SESSION_KEY);
        if (isDemoMode) {
            setUser(null);
            setIsDemoMode(false);
            return;
        }
        await signOut(auth);
    };

    return (
        <AuthContext.Provider value={{ user, loading, isDemoMode, register, login, loginDemo, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export const useAuth = () => useContext(AuthContext);
