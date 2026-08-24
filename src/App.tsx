import React, { useState, useEffect } from 'react';
import { User } from './types';
import { api, getStoredToken, clearStoredToken } from './services/api';
import { LanguageProvider } from './context/LanguageContext';

import { GovernmentHeader } from './components/GovernmentHeader';
import { WatermarkBackground } from './components/WatermarkBackground';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { NotificationCenter } from './components/NotificationCenter';

import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { StorekeeperDashboard } from './pages/StorekeeperDashboard';
import { ResearcherDashboard } from './pages/ResearcherDashboard';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [page, setPage] = useState<'home' | 'login' | 'dashboard'>('home');
  const [loading, setLoading] = useState(true);

  // Modals
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  useEffect(() => {
    const initAuth = async () => {
      const token = getStoredToken();
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const res = await api.getCurrentUser();
        setUser(res.user);
        setPage('dashboard');
      } catch (err) {
        console.warn('Token expired or invalid session:', err);
        clearStoredToken();
      } finally {
        setLoading(false);
      }
    };

    initAuth();
  }, []);

  const handleLoginSuccess = (loggedInUser: User) => {
    setUser(loggedInUser);
    setPage('dashboard');
  };

  const handleLogout = () => {
    clearStoredToken();
    setUser(null);
    setPage('home');
  };

  const handlePasswordChangeSuccess = (updatedUser: User) => {
    setUser(updatedUser);
    setIsChangePasswordOpen(false);
    alert('Username and password updated successfully!');
  };

  return (
    <LanguageProvider>
      <div className="min-h-screen bg-[#F1F8E9] font-sans text-slate-800 relative selection:bg-[#DCEDC8] selection:text-[#1B3012]">
        {/* Global Low-Opacity Watermark Seal */}
        <WatermarkBackground />

        {/* Sticky Government Header */}
        <GovernmentHeader
          user={user}
          page={page}
          onLogout={handleLogout}
          onChangePasswordClick={() => setIsChangePasswordOpen(true)}
          onOpenNotifications={() => setIsNotificationsOpen(true)}
          onNavigateHome={() => setPage('home')}
          onNavigateLogin={() => setPage('login')}
        />

        {/* Main Page Routing */}
        <main className="relative z-10">
          {page === 'home' && (
            <HomePage
              onNavigateLogin={() => {
                if (user) setPage('dashboard');
                else setPage('login');
              }}
            />
          )}

          {page === 'login' && (
            <LoginPage onLoginSuccess={handleLoginSuccess} />
          )}

          {page === 'dashboard' && user && (
            <>
              {user.role === 'Admin' && <AdminDashboard adminUser={user} />}
              {user.role === 'Storekeeper' && <StorekeeperDashboard storekeeperUser={user} />}
              {user.role === 'Researcher' && <ResearcherDashboard researcherUser={user} />}
            </>
          )}
        </main>

        {/* Mandatory / Voluntary Password Change Modal */}
        {(isChangePasswordOpen || (user && user.mustChangePassword)) && (
          <ChangePasswordModal
            currentUsername={user?.username || ''}
            isMandatory={!!(user && user.mustChangePassword)}
            onSuccess={handlePasswordChangeSuccess}
            onClose={() => setIsChangePasswordOpen(false)}
          />
        )}

        {/* Notification Center Modal */}
        <NotificationCenter
          isOpen={isNotificationsOpen}
          onClose={() => setIsNotificationsOpen(false)}
        />

        {/* Footer Notice */}
        <footer className="bg-[#DCEDC8] text-[#1B3012] py-6 text-center text-xs border-t border-[#aed581] relative z-10">
          <div className="max-w-7xl mx-auto px-4 space-y-1">
            <p className="font-extrabold text-[#1B3012]">
              🏛️ Government Chemical Inventory Management System (CIMS) • Version 2.4 Pro
            </p>
            <p className="text-[11px] text-[#2E4620] font-medium">
              Protected by Government Information Security Standards • All transactions logged for audit compliance.
            </p>
          </div>
        </footer>
      </div>
    </LanguageProvider>
  );
}
