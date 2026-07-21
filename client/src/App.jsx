import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import AuthPage from './pages/AuthPage';
import ChatPage from './pages/ChatPage';
import ProfilePage from './pages/ProfilePage';
import PremiumPage from './pages/PremiumPage';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-screen"><div className="loader"><span className="mars-text">Mars Chat</span><div className="loader-spinner"></div></div></div>;
  if (!user) return <Navigate to="/auth" />;
  return children;
}

function PublicRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-screen"><div className="loader"><span className="mars-text">Mars Chat</span><div className="loader-spinner"></div></div></div>;
  if (user) return <Navigate to="/" />;
  return children;
}

export default function App() {
  const { user } = useAuth();
  const theme = user?.theme || 'light';

  return (
    <div className={`app ${theme === 'dark' ? 'dark-mode' : ''}`}>
      <Routes>
        <Route path="/auth" element={<PublicRoute><AuthPage /></PublicRoute>} />
        <Route path="/" element={<ProtectedRoute><ChatPage /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
        <Route path="/premium" element={<ProtectedRoute><PremiumPage /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </div>
  );
}
