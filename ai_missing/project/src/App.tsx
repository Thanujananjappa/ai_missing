import { useState } from 'react';
import { useAuth } from './contexts/AuthContext';
import { Login } from './components/auth/Login';
import { Signup } from './components/auth/Signup';
import { Sidebar } from './components/layout/Sidebar';
import { Dashboard } from './components/dashboard/Dashboard';
import { MissingPersonsList } from './components/missing-persons/MissingPersonsList';
import { VideoAnalysis } from './components/videos/VideoAnalysis';
import { AlertsList } from './components/alerts/AlertsList';
import { PhoneCameraScanner } from './components/camera/PhoneCameraScanner';

function App() {
  const { user, loading } = useAuth();
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [currentView, setCurrentView] = useState('dashboard');

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-gray-600 text-lg">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return authMode === 'login' ? (
      <Login onToggleMode={() => setAuthMode('signup')} />
    ) : (
      <Signup onToggleMode={() => setAuthMode('login')} />
    );
  }

  return (
    <div className="flex h-screen bg-gray-100">
      <Sidebar currentView={currentView} onViewChange={setCurrentView} />
      <div className="flex-1 overflow-y-auto">
        {currentView === 'dashboard' && <Dashboard />}
        {currentView === 'missing-persons' && <MissingPersonsList />}
        {currentView === 'phone-camera' && <PhoneCameraScanner />}
        {currentView === 'videos' && <VideoAnalysis />}
        {currentView === 'alerts' && <AlertsList />}
      </div>
    </div>
  );
}

export default App;
