import React, { useState, useEffect } from 'react';
import { Mail, AlertTriangle, Clock, X, RefreshCw, Send, CheckCircle2 } from 'lucide-react';
import { api } from '../services/api';
import { EmailNotificationLog } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const NotificationCenter: React.FC<Props> = ({ isOpen, onClose }) => {
  const [logs, setLogs] = useState<EmailNotificationLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'emails' | 'triggers'>('emails');

  const loadLogs = async () => {
    setLoading(true);
    try {
      const res = await api.getNotificationLogs();
      setLogs(res.logs || []);
    } catch (err) {
      console.error('Failed to load email logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadLogs();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-[#aed581] max-w-2xl w-full overflow-hidden flex flex-col h-[80vh]">
        {/* Header */}
        <div className="bg-[#DCEDC8] text-[#1B3012] px-6 py-4 flex items-center justify-between border-b border-[#aed581]">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[#F1F8E9] rounded-lg border border-[#aed581]">
              <Mail className="w-5 h-5 text-[#33691E]" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-[#1B3012]">Simulated Email Notifications & Alerts</h3>
              <p className="text-xs text-[#2E4620] font-medium">System Notification Dispatcher & Audit Log</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={loadLogs}
              className="p-1.5 hover:bg-[#F1F8E9] rounded-lg text-[#1B3012] transition-colors"
              title="Refresh Logs"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button onClick={onClose} className="p-1 hover:bg-[#F1F8E9] rounded-lg text-[#1B3012]">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="bg-[#F1F8E9] px-6 py-2 border-b border-[#aed581] flex gap-4 text-xs font-bold text-slate-700">
          <button
            onClick={() => setActiveTab('emails')}
            className={`pb-2 border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'emails' ? 'border-[#33691E] text-[#1B3012]' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Send className="w-3.5 h-3.5" /> Dispatched Email Logs ({logs.length})
          </button>
          <button
            onClick={() => setActiveTab('triggers')}
            className={`pb-2 border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'triggers' ? 'border-[#33691E] text-[#1B3012]' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" /> Automated Rules & Triggers
          </button>
        </div>

        {/* Body Content */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {activeTab === 'emails' ? (
            logs.length === 0 ? (
              <div className="text-center py-12 text-slate-400">
                <Mail className="w-10 h-10 mx-auto mb-2 opacity-50" />
                <p className="text-sm font-semibold">No notification emails logged yet.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white transition-colors shadow-sm space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded ${
                        log.type === 'LOW_STOCK'
                          ? 'bg-amber-100 text-amber-800 border border-amber-200'
                          : log.type === 'EXPIRING_SOON'
                          ? 'bg-rose-100 text-rose-800 border border-rose-200'
                          : 'bg-[#DCEDC8] text-[#1B3012] border border-[#aed581]'
                      }`}>
                        {log.type.replace('_', ' ')}
                      </span>
                      <span className="text-[11px] text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {new Date(log.sentAt).toLocaleString()}
                      </span>
                    </div>

                    <div className="font-bold text-sm text-slate-900">{log.subject}</div>

                    <p className="text-xs text-slate-600 bg-white p-2.5 rounded-lg border border-slate-100 font-mono whitespace-pre-wrap">
                      {log.body}
                    </p>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                      <span>To: <strong className="text-slate-700">{log.recipientEmail}</strong></span>
                      <span className="text-[#33691E] font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> {log.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            <div className="space-y-4 text-xs text-slate-700">
              <div className="p-4 bg-[#F1F8E9] border border-[#aed581] rounded-xl space-y-2">
                <h4 className="font-bold text-[#1B3012] flex items-center gap-2 text-sm">
                  <AlertTriangle className="w-4 h-4 text-[#33691E]" /> Automated Trigger Specifications
                </h4>
                <p className="text-[#2E4620]">
                  The CIMS backend continuously monitors inventory levels and chemical shelf-life. Simulated emails are triggered under the following rules:
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl space-y-1">
                  <span className="font-bold text-amber-900 text-xs">Rule #1: Low Stock Warning</span>
                  <p className="text-[11px] text-amber-800">
                    Triggers when available stock quantity falls to or below the minimum threshold (e.g. ≤ 10 units). Sends alert to Storekeeper.
                  </p>
                </div>

                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl space-y-1">
                  <span className="font-bold text-rose-900 text-xs">Rule #2: Expiring Soon Alert</span>
                  <p className="text-[11px] text-rose-800">
                    Triggers when a chemical's expiration date is within 30 days of the current date. Sends notice to Lab Manager.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-[#F1F8E9] border-t border-[#aed581] px-6 py-3 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-[#1B3012] hover:bg-[#DCEDC8] rounded-lg transition-colors border border-[#aed581]"
          >
            Close Panel
          </button>
        </div>
      </div>
    </div>
  );
};
