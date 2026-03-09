import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function ProtectedRoute({ children }) {
    const { user, loading } = useAuth();

    if (loading) {
        return (
            <div className="page-loader">
                <div className="spinner" />
                <p style={{ color: 'var(--clr-text-secondary)', fontSize: '0.9rem' }}>加载中...</p>
            </div>
        );
    }

    return user ? children : <Navigate to="/login" replace />;
}
