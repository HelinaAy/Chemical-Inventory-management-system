import React, { useState } from 'react';
import { Lock, User, Shield, UserCheck, FlaskConical, AlertCircle, ArrowRight } from 'lucide-react';
import { api, setStoredToken } from '../services/api';
import { User as UserType } from '../types';

interface Props {
  onLoginSuccess: (user: UserType) => void;
}

export const LoginPage: React.FC<Props> = ({ onLoginSuccess }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!username.trim() || !password) {
      setError('Please enter both username and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.login(username.trim(), password);
      setStoredToken(res.token);
      onLoginSuccess(res.user);
    } catch (err: any) {
      setError(err.message || 'Invalid login credentials.');
    } finally {
      setLoading(false);
    }
  };

  const fillQuickDemo = (user: string, pass: string) => {
    setUsername(user);
    setPassword(pass);
    setError(null);
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12 bg-[#F1F8E9]">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-lg border border-[#aed581] overflow-hidden">
        {/* Header Banner */}
        <div className="bg-[#DCEDC8] text-[#1B3012] p-6 text-center relative overflow-hidden border-b border-[#aed581]">
          <div className="w-14 h-14 rounded-full bg-[#F1F8E9] p-2 mx-auto mb-3 shadow-sm border border-[#aed581] flex items-center justify-center">
            <FlaskConical className="w-7 h-7 text-[#33691E]" />
          </div>
          <h2 className="text-xl font-extrabold tracking-tight text-[#1B3012]">Government Laboratory CIMS</h2>
          <p className="text-xs text-[#2E4620] mt-1 font-medium">Chemical Inventory Management System Portal</p>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
          {error && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Username
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
                required
                className="w-full pl-10 pr-4 py-2.5 bg-[#F1F8E9]/50 border border-slate-300 rounded-xl text-sm font-medium focus:ring-2 focus:ring-[#7CB342] focus:bg-white transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                required
                className="w-full pl-10 pr-4 py-2.5 bg-[#F1F8E9]/50 border border-slate-300 rounded-xl text-sm font-medium focus:ring-2 focus:ring-[#7CB342] focus:bg-white transition-colors"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-[#2E4620] hover:bg-[#1B3012] text-white font-bold text-sm rounded-xl shadow transition-all flex items-center justify-center gap-2"
          >
            {loading ? 'Authenticating...' : <>Login to Dashboard <ArrowRight className="w-4 h-4" /></>}
          </button>

          {/* Demo Account Shortcuts for Evaluators */}
          <div className="pt-4 border-t border-slate-100 space-y-2">
            <p className="text-[11px] font-bold text-slate-500 text-center uppercase tracking-wider">
              Evaluator Quick Access Accounts
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => fillQuickDemo('admin', 'admin123')}
                className="p-2 bg-[#F1F8E9] hover:bg-[#DCEDC8] border border-[#aed581] rounded-lg text-[#1B3012] text-[11px] font-bold text-center flex flex-col items-center gap-1 transition-colors"
              >
                <Shield className="w-3.5 h-3.5 text-[#33691E]" />
                Admin
              </button>
              <button
                type="button"
                onClick={() => fillQuickDemo('storekeeper', 'storekeeper123')}
                className="p-2 bg-[#F1F8E9] hover:bg-[#DCEDC8] border border-[#aed581] rounded-lg text-[#1B3012] text-[11px] font-bold text-center flex flex-col items-center gap-1 transition-colors"
              >
                <UserCheck className="w-3.5 h-3.5 text-[#33691E]" />
                Storekeeper
              </button>
              <button
                type="button"
                onClick={() => fillQuickDemo('researcher', 'researcher123')}
                className="p-2 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg text-sky-900 text-[11px] font-bold text-center flex flex-col items-center gap-1 transition-colors"
              >
                <FlaskConical className="w-3.5 h-3.5 text-sky-700" />
                Researcher
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
