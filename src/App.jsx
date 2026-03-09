import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { WardrobeProvider } from './contexts/WardrobeContext';
import { GalleryProvider } from './contexts/GalleryContext';
import { TasksProvider } from './contexts/TasksContext';
import ProtectedRoute from './components/ProtectedRoute';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Wardrobe from './pages/Wardrobe';
import FittingRoom from './pages/FittingRoom';
import Stylist from './pages/Stylist';
import Calendar from './pages/Calendar';
import AppLoader from './components/AppLoader';

function AppContent() {
  const { loading: authLoading } = useAuth();

  return (
    <BrowserRouter>
      <Navbar />
      <main className="app-main page-container">
        {authLoading ? (
          <AppLoader />
        ) : (
          <Routes>
            {/* Public */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* Protected */}
            <Route path="/" element={<ProtectedRoute><Home /></ProtectedRoute>} />
            <Route path="/wardrobe" element={<ProtectedRoute><Wardrobe /></ProtectedRoute>} />
            <Route path="/fitting-room" element={<ProtectedRoute><FittingRoom /></ProtectedRoute>} />
            <Route path="/stylist" element={<ProtectedRoute><Stylist /></ProtectedRoute>} />
            <Route path="/calendar" element={<ProtectedRoute><Calendar /></ProtectedRoute>} />

            {/* Default redirect to Home */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>
    </BrowserRouter>
  );
}

function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <GalleryProvider>
          <TasksProvider>
            <WardrobeProvider>
              <AppContent />
            </WardrobeProvider>
          </TasksProvider>
        </GalleryProvider>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
