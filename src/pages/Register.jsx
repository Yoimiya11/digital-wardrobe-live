import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { Shirt, Mail, Lock, User, ArrowRight, Eye, EyeOff } from 'lucide-react';
import './Auth.css';

export default function Register() {
    const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
    const [showPw, setShowPw] = useState(false);
    const [loading, setLoading] = useState(false);
    const { register } = useAuth();
    const { success, error } = useToast();
    const navigate = useNavigate();

    const handleChange = (e) => setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (form.password !== form.confirm) { error('两次密码输入不一致！'); return; }
        if (form.password.length < 6) { error('密码长度至少 6 位'); return; }
        setLoading(true);
        try {
            await register(form.email, form.password, form.name);
            success(`欢迎，${form.name}！你的数字衣橱已准备好了 ✨`);
            navigate('/wardrobe');
        } catch (err) {
            console.error("Registration error:", err);
            if (err.code === 'auth/email-already-in-use') error('该邮箱已被注册');
            else if (err.code === 'auth/invalid-email') error('邮箱格式不正确');
            else if (err.code === 'auth/operation-not-allowed') error('注册功能未开启，请检查 Firebase 后台设置 (Email/Password Provider)');
            else if (err.code === 'auth/weak-password') error('密码太简单了，请尝试更复杂的密码');
            else error(`注册失败: ${err.code || '请稍后再试'}`);
        } finally {
            setLoading(false);
        }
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
                    <h1 className="auth-title text-display">创建你的数字衣橱</h1>
                    <p className="auth-subtitle text-muted">开始管理你的时尚帝国</p>
                </div>

                <form onSubmit={handleSubmit} className="auth-form">
                    {/* Name */}
                    <div className="input-group">
                        <label className="input-label">昵称</label>
                        <div className="input-wrapper">
                            <User size={16} className="input-icon" />
                            <input
                                className="input-field input-with-icon"
                                type="text"
                                name="name"
                                placeholder="你喜欢的名字"
                                value={form.name}
                                onChange={handleChange}
                                required
                            />
                        </div>
                    </div>

                    {/* Email */}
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

                    {/* Password */}
                    <div className="input-group">
                        <label className="input-label">密码</label>
                        <div className="input-wrapper">
                            <Lock size={16} className="input-icon" />
                            <input
                                className="input-field input-with-icon"
                                type={showPw ? 'text' : 'password'}
                                name="password"
                                placeholder="至少 6 位"
                                value={form.password}
                                onChange={handleChange}
                                required
                            />
                            <button type="button" className="input-eye" onClick={() => setShowPw(!showPw)}>
                                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                        </div>
                    </div>

                    {/* Confirm Password */}
                    <div className="input-group">
                        <label className="input-label">确认密码</label>
                        <div className="input-wrapper">
                            <Lock size={16} className="input-icon" />
                            <input
                                className="input-field input-with-icon"
                                type={showPw ? 'text' : 'password'}
                                name="confirm"
                                placeholder="再次输入密码"
                                value={form.confirm}
                                onChange={handleChange}
                                required
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="btn btn-primary auth-submit"
                        disabled={loading}
                    >
                        {loading ? <span className="spinner" style={{ width: 18, height: 18, borderWidth: 2 }} /> : (
                            <> 开始使用 <ArrowRight size={16} /> </>
                        )}
                    </button>
                </form>

                <p className="auth-switch">
                    已有账号？ <Link to="/login" className="auth-link">立即登录</Link>
                </p>
            </div>
        </div>
    );
}
