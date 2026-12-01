import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ChittiLogo from './ChittiLogo';

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="h-screen w-full chitti-canvas-bg flex flex-col items-center justify-center gap-3">
        <ChittiLogo size={52} />
        <p className="text-sm font-medium text-[#6C6A88] animate-pulse">Loading Chitti AI...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
