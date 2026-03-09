import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { Shirt, Mail, Lock, ArrowRight, Eye, EyeOff, Sparkles } from 'lucide-react';
import './Auth.css';

export default function Login() {
    const [form, setForm] = useState({ email: '', password: '' });
    const [showPw, setShowPw] = useState(false);
    const [loading, setLoading] = useState(false);
    const [demoLoading, setDemoLoading] = useState(false);
    const { login, loginDemo } = useAuth();
    const { success, error } = useToast();
    const navigate = useNavigate();

    const handleChange = (e) => setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            await login(form.email, form.password);
            success('欢迎回来！✨');
            navigate('/wardrobe');
        } catch (err) {
            if (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential') {
                error('账号或密码不正确');
            } else if (err.message?.includes('Firebase 未配置')) {
                error('Firebase 尚未配置，请使用演示模式体验');
            } else {
                error('登录失败，请稍后再试');
            }
        } finally {
            setLoading(false);
        }
    };

    const handleDemo = () => {
        setDemoLoading(true);
        setTimeout(() => {
            loginDemo();
            success('已进入演示模式，使用预置数据体验完整功能 🎉');
            navigate('/wardrobe');
        }, 600);
    };

    return (
        <div className="auth-page">
            <div className="auth-bg-orb auth-bg-orb-1" />
            <div className="auth-bg-orb auth-bg-orb-2" />

            <div className="auth-card glass-card animate-fadeInUp">
                {/* Header */}
                <div className="auth-header">
                    <div className="auth-logo">
                        <Shirt size={24} />
                    </div>
                    <h1 className="auth-title text-display">欢迎回来</h1>
                    <p className="auth-subtitle text-muted">登录你的数字衣橱</p>
                </div>

                {/* Demo Banner */}
                <div className="demo-banner" onClick={handleDemo}>
                    <Sparkles size={16} />
                    <span>无需注册，立即体验演示模式</span>
                    {demoLoading
                        ? <span className="spinner" style={{ width: 16, height: 16, borderWidth: 2, flexShrink: 0 }} />
                        : <ArrowRight size={16} style={{ flexShrink: 0 }} />
                    }
                </div>

                <div className="auth-divider"><span>或使用账号登录</span></div>

                <form onSubmit={handleSubmit} className="auth-form">
                    <div className="input-group">
                        <label className="input-label">邮箱</label>
                        <div className="input-wrapper">
                            <Mail size={16} className="input-icon" />
                            <input
                                className="input-field input-with-icon"
                                type="email"
                                name="email"
                                placeholder="your@email.com"
                                value={form.email}
                                onChange={handleChange}
                                required
                            />
                        </div>
                    </div>

                    <div className="input-group">
                        <label className="input-label">密码</label>
                        <div className="input-wrapper">
                            <Lock size={16} className="input-icon" />
                            <input
                                className="input-field input-with-icon"
                                type={showPw ? 'text' : 'password'}
                                name="password"
                                placeholder="••••••••"
                                value={form.password}
                                onChange={handleChange}
                                required
                            />
                            <button type="button" className="input-eye" onClick={() => setShowPw(!showPw)}>
                                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="btn btn-primary auth-submit"
                        disabled={loading || demoLoading}
                    >
                        {loading
                            ? <span className="spinner" style={{ width: 18, height: 18, borderWidth: 2 }} />
                            : <> 登录 <ArrowRight size={16} /> </>
                        }
                    </button>
                </form>

                <p className="auth-switch">
                    还没有账号？ <Link to="/register" className="auth-link">免费注册</Link>
                </p>
            </div>
        </div>
    );
}
