import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { Shirt, Sparkles, LayoutGrid, LogOut, User, Menu, X, Wand2, CalendarDays, Home, Zap, Settings } from 'lucide-react';
import './Navbar.css';

const NAV_LINKS = [
    { to: '/', label: '主页', icon: Home, exact: true },
    { to: '/wardrobe', label: '数字衣橱', icon: LayoutGrid },
    { to: '/fitting-room', label: '穿搭画板', icon: Wand2 },
    { to: '/calendar', label: '穿搭日历', icon: CalendarDays },
    { to: '/stylist', label: 'AI 顾问', icon: Sparkles },
];

export default function Navbar() {
    const { user, logout, isDemoMode } = useAuth();
    const { success } = useToast();
    const navigate = useNavigate();
    const location = useLocation();
    const [menuOpen, setMenuOpen] = useState(false);

    const handleLogout = async () => {
        await logout();
        success(isDemoMode ? '已退出演示模式' : '已安全退出登录');
        navigate('/login');
    };

    if (!user) return null;

    return (
        <nav className="navbar glass-card">
            <div className="navbar-inner page-container">
                {/* Logo */}
                <Link to="/" className="navbar-logo">
                    <div className="navbar-logo-icon">
                        <Shirt size={20} />
                    </div>
                    <span className="navbar-logo-text text-gradient">Digital Wardrobe</span>
                    {isDemoMode && (
                        <span className="demo-mode-badge">
                            <Zap size={10} />
                            演示
                        </span>
                    )}
                </Link>

                {/* Desktop Nav */}
                <div className="navbar-links">
                    {NAV_LINKS.map(({ to, label, icon: Icon, exact }) => {
                        const isActive = exact ? location.pathname === to : location.pathname.startsWith(to);
                        return (
                            <Link
                                key={to}
                                to={to}
                                className={`navbar-link ${isActive ? 'active' : ''}`}
                            >
                                <Icon size={16} />
                                {label}
                            </Link>
                        );
                    })}
                </div>

                {/* User Section */}
                <div className="navbar-user">
                    <div className="navbar-avatar">
                        {user.displayName?.[0]?.toUpperCase() ?? <User size={16} />}
                    </div>
                    <span className="navbar-username">{user.displayName || user.email}</span>
                    <button className="btn btn-ghost navbar-logout" onClick={handleLogout} title={isDemoMode ? '退出演示' : '退出登录'}>
                        <LogOut size={15} />
                    </button>
                </div>

                {/* Mobile toggle */}
                <button className="navbar-mobile-toggle" onClick={() => setMenuOpen(!menuOpen)}>
                    {menuOpen ? <X size={22} /> : <Menu size={22} />}
                </button>
            </div>

            {/* Mobile Menu */}
            {menuOpen && (
                <div className="navbar-mobile-menu">
                    {NAV_LINKS.map(({ to, label, icon: Icon }) => (
                        <Link
                            key={to}
                            to={to}
                            className={`navbar-mobile-link ${location.pathname.startsWith(to) ? 'active' : ''}`}
                            onClick={() => setMenuOpen(false)}
                        >
                            <Icon size={16} />
                            {label}
                        </Link>
                    ))}
                    <button className="navbar-mobile-link" onClick={handleLogout}>
                        <LogOut size={16} />
                        {isDemoMode ? '退出演示' : '退出登录'}
                    </button>
                </div>
            )}
        </nav>
    );
}
