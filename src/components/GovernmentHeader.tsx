import React, { useState } from 'react';
import { User } from '../types';
import { Shield, UserCheck, Key, LogOut, Bell, FlaskConical, ChevronDown, Menu, X, Languages, Globe } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface Props {
  user: User | null;
  page?: string;
  onLogout?: () => void;
  onChangePasswordClick?: () => void;
  onOpenNotifications?: () => void;
  onNavigateHome?: () => void;
  onNavigateLogin?: () => void;
  unreadCount?: number;
}

export const GovernmentHeader: React.FC<Props> = ({
  user,
  page,
  onLogout,
  onChangePasswordClick,
  onOpenNotifications,
  onNavigateHome,
  onNavigateLogin,
  unreadCount = 0
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { language, setLanguage, t } = useLanguage();

  const showNotifications = Boolean(user && page !== 'home');

  const getRoleBadge = (role?: string) => {
    switch (role) {
      case 'Admin':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F1F8E9] text-[#1B3012] border border-[#aed581]">
            <Shield className="w-3 h-3 text-[#33691E]" /> {t.adminRole}
          </span>
        );
      case 'Storekeeper':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F1F8E9] text-[#1B3012] border border-[#aed581]">
            <UserCheck className="w-3 h-3 text-[#33691E]" /> {t.storekeeperRole}
          </span>
        );
      case 'Researcher':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-100 text-sky-900 border border-sky-300">
            <FlaskConical className="w-3 h-3 text-sky-700" /> {t.researcherRole}
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#DCEDC8] text-[#1B3012] shadow-sm border-b-2 border-[#aed581]">
      {/* Top Banner Notice */}
      <div className="bg-[#F1F8E9] px-4 py-1 text-[11px] text-[#2E4620] flex justify-between items-center border-b border-[#c5e1a5]">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#7CB342] animate-pulse"></span>
          <span>{t.officialBadge}</span>
        </div>
        <div className="hidden sm:block text-[#2E4620] font-medium">
          {t.deptTitle}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo + Title */}
          <div 
            className="flex items-center gap-3 cursor-pointer group"
            onClick={onNavigateHome}
          >
            <div className="w-10 h-10 rounded-full bg-[#F1F8E9] p-2 shadow-sm border border-[#aed581] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <FlaskConical className="w-5 h-5 text-[#33691E]" />
            </div>
            <div>
              <div className="text-base sm:text-lg font-bold tracking-tight text-[#1B3012] flex items-center gap-2">
                CIMS <span className="text-xs font-medium text-[#2E4620] hidden md:inline">| {t.systemTitle}</span>
              </div>
              <p className="text-[11px] text-[#2E4620] leading-tight">
                {t.systemSubtitle}
              </p>
            </div>
          </div>

          {/* Right Action Menu */}
          <div className="hidden md:flex items-center gap-3">
            {/* Language Switcher */}
            <div className="flex items-center bg-[#F1F8E9] rounded-lg p-0.5 border border-[#aed581] text-xs font-bold shadow-xs">
              <button
                onClick={() => setLanguage('en')}
                className={`px-2.5 py-1 rounded-md transition-all flex items-center gap-1 ${
                  language === 'en'
                    ? 'bg-[#2E4620] text-white shadow-xs'
                    : 'text-[#1B3012] hover:bg-white/60'
                }`}
                title="Switch to English"
              >
                <span>English</span>
              </button>
              <button
                onClick={() => setLanguage('am')}
                className={`px-2.5 py-1 rounded-md transition-all flex items-center gap-1 ${
                  language === 'am'
                    ? 'bg-[#2E4620] text-white shadow-xs'
                    : 'text-[#1B3012] hover:bg-white/60'
                }`}
                title="ወደ አማርኛ ቀይር"
              >
                <span>አማርኛ</span>
              </button>
            </div>

            <button
              onClick={onNavigateHome}
              className="text-sm font-bold text-[#1B3012] hover:bg-[#F1F8E9] px-3 py-1.5 rounded-md transition-colors"
            >
              {t.home}
            </button>

            {user ? (
              <>
                {showNotifications && (
                  <button
                    onClick={onOpenNotifications}
                    className="relative p-2 text-[#1B3012] hover:bg-[#F1F8E9] rounded-full transition-colors"
                    title={t.notificationsAndLogs}
                  >
                    <Bell className="w-5 h-5" />
                    {unreadCount > 0 && (
                      <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-amber-500 border border-[#DCEDC8] animate-ping"></span>
                    )}
                  </button>
                )}

                <div className="relative">
                  <button
                    onClick={() => setDropdownOpen(!dropdownOpen)}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F1F8E9] hover:bg-white border border-[#aed581] transition-colors"
                  >
                    <div className="text-left">
                      <div className="text-xs font-bold text-[#1B3012] leading-tight">{user.fullName || user.username}</div>
                      <div className="mt-0.5">{getRoleBadge(user.role)}</div>
                    </div>
                    <ChevronDown className="w-4 h-4 text-[#2E4620] ml-1" />
                  </button>

                  {/* Account Dropdown Menu */}
                  {dropdownOpen && (
                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-lg shadow-xl py-1 border border-[#aed581] text-slate-800 z-50">
                      <div className="px-4 py-2 border-b border-slate-100 bg-[#F1F8E9]">
                        <p className="text-xs text-slate-500">Signed in as</p>
                        <p className="text-sm font-bold text-[#1B3012] truncate">{user.email || user.username}</p>
                      </div>

                      <button
                        onClick={() => { setDropdownOpen(false); onChangePasswordClick?.(); }}
                        className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-[#F1F8E9] flex items-center gap-2 font-medium"
                      >
                        <Key className="w-4 h-4 text-[#33691E]" />
                        {t.changePassword}
                      </button>

                      <div className="border-t border-slate-100 my-1"></div>

                      <button
                        onClick={() => { setDropdownOpen(false); onLogout?.(); }}
                        className="w-full text-left px-4 py-2 text-sm text-rose-600 hover:bg-rose-50 flex items-center gap-2 font-bold"
                      >
                        <LogOut className="w-4 h-4 text-rose-500" />
                        {t.signOut}
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <button
                onClick={onNavigateLogin}
                className="bg-[#2E4620] hover:bg-[#1B3012] text-[#F1F8E9] font-bold text-sm px-5 py-2 rounded-lg shadow-sm hover:shadow transition-all flex items-center gap-2 border border-[#1B3012]"
              >
                {t.loginToPortal}
              </button>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="md:hidden flex items-center gap-2">
            {/* Language toggle on mobile */}
            <button
              onClick={() => setLanguage(language === 'en' ? 'am' : 'en')}
              className="px-2 py-1 bg-[#F1F8E9] border border-[#aed581] rounded text-xs font-bold text-[#1B3012]"
            >
              {language === 'en' ? 'አማርኛ' : 'EN'}
            </button>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 text-[#1B3012] hover:bg-[#F1F8E9] rounded-lg"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-[#F1F8E9] border-t border-[#aed581] px-4 py-3 space-y-3">
          <button
            onClick={() => { setMobileMenuOpen(false); onNavigateHome?.(); }}
            className="block w-full text-left px-3 py-2 text-sm font-bold text-[#1B3012] hover:bg-[#DCEDC8] rounded-md"
          >
            {t.home}
          </button>
          {user ? (
            <>
              <div className="px-3 py-2 bg-[#DCEDC8] rounded-md">
                <p className="text-xs font-bold text-[#1B3012]">{user.fullName}</p>
                <div className="mt-1">{getRoleBadge(user.role)}</div>
              </div>
              {showNotifications && (
                <button
                  onClick={() => { setMobileMenuOpen(false); onOpenNotifications?.(); }}
                  className="block w-full text-left px-3 py-2 text-sm text-[#1B3012] hover:bg-[#DCEDC8] rounded-md"
                >
                  {t.notificationsAndLogs}
                </button>
              )}
              <button
                onClick={() => { setMobileMenuOpen(false); onChangePasswordClick?.(); }}
                className="block w-full text-left px-3 py-2 text-sm text-[#1B3012] hover:bg-[#DCEDC8] rounded-md"
              >
                {t.changePassword}
              </button>
              <button
                onClick={() => { setMobileMenuOpen(false); onLogout?.(); }}
                className="block w-full text-left px-3 py-2 text-sm text-rose-700 hover:bg-rose-100 rounded-md font-bold"
              >
                {t.signOut}
              </button>
            </>
          ) : (
            <button
              onClick={() => { setMobileMenuOpen(false); onNavigateLogin?.(); }}
              className="w-full bg-[#2E4620] text-white font-bold py-2 rounded-md text-center"
            >
              {t.loginToPortal}
            </button>
          )}
        </div>
      )}
    </header>
  );
};
