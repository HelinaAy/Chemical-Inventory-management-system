import React, { useState, useEffect } from 'react';
import { 
  Package, PlusCircle, Download, Upload, AlertTriangle, FileText, 
  RefreshCw, CheckCircle, UserCheck, Search, ArrowUpDown, Clock, 
  Printer, History, FileSpreadsheet, ChevronRight, FlaskConical 
} from 'lucide-react';
import { api } from '../services/api';
import { User, CurrentStockItem, ChemicalItem, ChemicalRequest, DashboardStats, StockTransaction } from '../types';
import { exportToExcel, downloadSampleTemplate } from '../utils/excelUtils';
import { BulkUploadModal } from '../components/BulkUploadModal';
import { StockTransactionModal } from '../components/StockTransactionModal';
import { 
  getLowStockThreshold, isLowStock, getExpiryAnalysis, 
  sortChemicalsByName, inferChemicalState 
} from '../utils/chemicalLogic';
import { 
  generateLowStockReport, generateExpiryReport, 
  generateUsageTransactionsReport, printFormattedReport 
} from '../utils/reportUtils';
import { useLanguage } from '../context/LanguageContext';

interface Props {
  storekeeperUser: User;
}

export const StorekeeperDashboard: React.FC<Props> = ({ storekeeperUser }) => {
  const { language, t } = useLanguage();

  const [activeTab, setActiveTab] = useState<'stock' | 'library' | 'requests' | 'transactions' | 'reports'>('stock');
  const [stock, setStock] = useState<CurrentStockItem[]>([]);
  const [library, setLibrary] = useState<ChemicalItem[]>([]);
  const [requests, setRequests] = useState<ChemicalRequest[]>([]);
  const [transactions, setTransactions] = useState<StockTransaction[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(false);

  // Filters & Sorting
  const [stockFilter, setStockFilter] = useState<'all' | 'low_stock' | 'expiring'>('all');
  const [stockSort, setStockSort] = useState<'name_asc' | 'name_desc' | 'qty_asc' | 'qty_desc' | 'expiry'>('name_asc');
  const [stockSearch, setStockSearch] = useState('');

  const [isBulkUploadOpen, setIsBulkUploadOpen] = useState(false);
  const [stockModalItem, setStockModalItem] = useState<{ name: string; qty: number; unit: string } | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [stRes, lRes, rRes, sRes, txRes] = await Promise.all([
        api.getCurrentStock(),
        api.getLibrary(),
        api.getRequests(),
        api.getDashboardStats(),
        api.getStockTransactions().catch(() => ({ transactions: [] }))
      ]);
      setStock(stRes.stock);
      setLibrary(lRes.library);
      setRequests(rRes.requests);
      setStats(sRes.stats);
      setTransactions(txRes.transactions || []);
    } catch (err) {
      console.error('Failed to load storekeeper data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleApproveRequest = async (id: string) => {
    try {
      await api.updateRequestStatus(id, 'APPROVE');
      loadData();
    } catch (err: any) {
      alert(`Approval error: ${err.message}`);
    }
  };

  const handleRejectRequest = async (id: string) => {
    const remark = prompt('Enter rejection reason:') || 'Rejected by Storekeeper';
    try {
      await api.updateRequestStatus(id, 'REJECT', remark);
      loadData();
    } catch (err: any) {
      alert(`Rejection error: ${err.message}`);
    }
  };

  // Stock Filtering and Sorting
  const getProcessedStock = () => {
    let result = stock.filter(item => {
      const matchesSearch = item.chemicalName.toLowerCase().includes(stockSearch.toLowerCase()) ||
        (item.location && item.location.toLowerCase().includes(stockSearch.toLowerCase()));
      if (!matchesSearch) return false;

      if (stockFilter === 'low_stock') {
        return isLowStock(item);
      }
      if (stockFilter === 'expiring') {
        const analysis = getExpiryAnalysis(item.expiryDate);
        return analysis.expiryStatus !== 'SAFE';
      }
      return true;
    });

    if (stockSort === 'name_asc') {
      result = sortChemicalsByName(result, 'asc');
    } else if (stockSort === 'name_desc') {
      result = sortChemicalsByName(result, 'desc');
    } else if (stockSort === 'qty_asc') {
      result.sort((a, b) => a.quantity - b.quantity);
    } else if (stockSort === 'qty_desc') {
      result.sort((a, b) => b.quantity - a.quantity);
    } else if (stockSort === 'expiry') {
      result.sort((a, b) => new Date(a.expiryDate || '9999').getTime() - new Date(b.expiryDate || '9999').getTime());
    }

    return result;
  };

  const processedStock = getProcessedStock();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl shadow-xs border border-[#aed581] p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#1B3012] text-[#F1F8E9] flex items-center gap-1">
              <UserCheck className="w-3 h-3 text-[#aed581]" /> {t.storekeeperPortal}
            </span>
            <span className="text-xs text-slate-400">Government Chemical Store</span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#1B3012] mt-1">{t.storekeeperDashboard}</h1>
          <p className="text-xs text-slate-500">Storekeeper: {storekeeperUser.fullName || storekeeperUser.username} • Inventory Operations Authority</p>
        </div>

        <button
          onClick={loadData}
          className="px-3.5 py-2 bg-[#F1F8E9] hover:bg-[#DCEDC8] text-[#1B3012] text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors border border-[#aed581]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> {t.refreshData}
        </button>
      </div>

      {/* Stats Cards (Interactive Clickable) */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div 
            onClick={() => { setActiveTab('stock'); setStockFilter('all'); }}
            className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs hover:border-[#33691E] hover:shadow-md transition-all cursor-pointer group space-y-1"
            title="Click to view all stock"
          >
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between">
              <span>{t.labStockItems}</span>
              <ChevronRight className="w-3 h-3 text-slate-400 group-hover:text-[#33691E]" />
            </div>
            <div className="text-2xl font-extrabold text-[#1B3012]">{stats.totalCurrentStockItems}</div>
            <p className="text-[10px] text-slate-400">{t.inActiveStorage}</p>
          </div>

          <div 
            onClick={() => { setActiveTab('stock'); setStockFilter('low_stock'); }}
            className={`p-4 rounded-xl border shadow-xs hover:shadow-md transition-all cursor-pointer group space-y-1 ${
              stats.lowStockAlertsCount > 0 ? 'bg-amber-50 border-amber-300 hover:border-amber-500' : 'bg-white border-slate-200'
            }`}
            title="Click to filter low stock items"
          >
            <div className="text-[11px] font-bold text-amber-800 uppercase tracking-wider flex items-center justify-between">
              <span className="flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" /> {t.lowStock}
              </span>
              <ChevronRight className="w-3 h-3 text-amber-600" />
            </div>
            <div className="text-2xl font-extrabold text-amber-900">{stats.lowStockAlertsCount}</div>
            <p className="text-[10px] text-amber-700">{t.lowStockSubtitle}</p>
          </div>

          <div 
            onClick={() => { setActiveTab('stock'); setStockFilter('expiring'); }}
            className={`p-4 rounded-xl border shadow-xs hover:shadow-md transition-all cursor-pointer group space-y-1 ${
              stats.expiringSoonCount > 0 ? 'bg-rose-50 border-rose-300 hover:border-rose-500' : 'bg-white border-slate-200'
            }`}
            title="Click to filter expiring soon items"
          >
            <div className="text-[11px] font-bold text-rose-800 uppercase tracking-wider flex items-center justify-between">
              <span className="flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" /> {t.expiringSoon}
              </span>
              <ChevronRight className="w-3 h-3 text-rose-600" />
            </div>
            <div className="text-2xl font-extrabold text-rose-900">{stats.expiringSoonCount}</div>
            <p className="text-[10px] text-rose-700">{t.expiringSoonSubtitle}</p>
          </div>

          <div 
            onClick={() => setActiveTab('requests')}
            className={`p-4 rounded-xl border shadow-xs hover:shadow-md transition-all cursor-pointer group space-y-1 ${
              stats.pendingRequestsCount > 0 ? 'bg-sky-50 border-sky-300 hover:border-sky-500' : 'bg-white border-slate-200'
            }`}
            title="Click to view pending requisitions"
          >
            <div className="text-[11px] font-bold text-sky-800 uppercase tracking-wider flex items-center justify-between">
              <span>{t.pendingRequisitions}</span>
              <ChevronRight className="w-3 h-3 text-sky-600" />
            </div>
            <div className="text-2xl font-extrabold text-sky-900">{stats.pendingRequestsCount}</div>
            <p className="text-[10px] text-sky-700">{t.awaitingApproval}</p>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="bg-white rounded-2xl shadow-xs border border-[#aed581] p-2 flex flex-wrap gap-2 text-xs font-bold text-slate-600">
        <button
          onClick={() => setActiveTab('stock')}
          className={`px-4 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'stock' ? 'bg-[#1B3012] text-[#F1F8E9] shadow-xs' : 'hover:bg-[#F1F8E9] text-[#1B3012]'
          }`}
        >
          <Package className="w-3.5 h-3.5" /> {t.stockTab}
        </button>

        <button
          onClick={() => setActiveTab('requests')}
          className={`px-4 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'requests' ? 'bg-[#1B3012] text-[#F1F8E9] shadow-xs' : 'hover:bg-[#F1F8E9] text-[#1B3012]'
          }`}
        >
          <FileText className="w-3.5 h-3.5" /> {t.requestsTab} ({requests.filter(r => r.status === 'Pending').length})
        </button>

        <button
          onClick={() => setActiveTab('transactions')}
          className={`px-4 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'transactions' ? 'bg-[#1B3012] text-[#F1F8E9] shadow-xs' : 'hover:bg-[#F1F8E9] text-[#1B3012]'
          }`}
        >
          <History className="w-3.5 h-3.5" /> {t.transactionsTab} ({transactions.length})
        </button>

        <button
          onClick={() => setActiveTab('reports')}
          className={`px-4 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'reports' ? 'bg-[#1B3012] text-[#F1F8E9] shadow-xs' : 'hover:bg-[#F1F8E9] text-[#1B3012]'
          }`}
        >
          <FileSpreadsheet className="w-3.5 h-3.5" /> {t.reportsTab}
        </button>
      </div>

      {/* TAB 1: CURRENT STOCK */}
      {activeTab === 'stock' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-2xl border border-slate-200">
            <div>
              <h3 className="font-bold text-slate-900 text-base">{t.stockTab}</h3>
              <p className="text-xs text-slate-500">Perform Stock IN intake, Stock OUT dispatches, and bulk Excel updates.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setIsBulkUploadOpen(true)}
                className="px-3.5 py-1.5 bg-[#2E4620] hover:bg-[#1B3012] text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" /> {t.bulkUpload}
              </button>
              <button
                onClick={() => downloadSampleTemplate('stock')}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Template
              </button>
            </div>
          </div>

          {/* Filtering and Search Bar */}
          <div className="flex flex-col sm:flex-row justify-between items-center gap-3 bg-white p-4 rounded-xl border border-slate-200">
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder={t.searchPlaceholder}
                  value={stockSearch}
                  onChange={(e) => setStockSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-[#33691E]"
                />
              </div>

              {/* Filter Pills */}
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs font-bold">
                <button
                  onClick={() => setStockFilter('all')}
                  className={`px-2.5 py-1 rounded-md transition-all ${
                    stockFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.all}
                </button>
                <button
                  onClick={() => setStockFilter('low_stock')}
                  className={`px-2.5 py-1 rounded-md transition-all flex items-center gap-1 ${
                    stockFilter === 'low_stock' ? 'bg-amber-500 text-white shadow-xs' : 'text-amber-800 hover:bg-amber-100'
                  }`}
                >
                  <AlertTriangle className="w-3 h-3" /> {t.lowStock}
                </button>
                <button
                  onClick={() => setStockFilter('expiring')}
                  className={`px-2.5 py-1 rounded-md transition-all flex items-center gap-1 ${
                    stockFilter === 'expiring' ? 'bg-rose-500 text-white shadow-xs' : 'text-rose-800 hover:bg-rose-100'
                  }`}
                >
                  <Clock className="w-3 h-3" /> {t.expiringSoon}
                </button>
              </div>
            </div>

            {/* Sort Dropdown */}
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 self-end sm:self-auto">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
              <span>{t.sortBy}:</span>
              <select
                value={stockSort}
                onChange={(e) => setStockSort(e.target.value as any)}
                className="px-2 py-1 text-xs border border-slate-300 rounded-lg bg-slate-50 outline-none"
              >
                <option value="name_asc">{t.sortAZ}</option>
                <option value="name_desc">{t.sortZA}</option>
                <option value="qty_asc">{t.sortStockAsc}</option>
                <option value="qty_desc">{t.sortStockDesc}</option>
                <option value="expiry">{t.sortExpiry}</option>
              </select>
            </div>
          </div>

          {/* Stock Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-slate-900 border-b border-slate-200 font-bold">
                <tr>
                  <th className="p-3.5">{t.chemicalName}</th>
                  <th className="p-3.5">{t.state}</th>
                  <th className="p-3.5">{t.availableStock}</th>
                  <th className="p-3.5">{t.threshold}</th>
                  <th className="p-3.5">{t.location}</th>
                  <th className="p-3.5">{t.expiryDate}</th>
                  <th className="p-3.5">{t.expiryStatus}</th>
                  <th className="p-3.5 text-right">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {processedStock.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400 font-medium">
                      No chemicals match the active filter criteria.
                    </td>
                  </tr>
                ) : (
                  processedStock.map((item) => {
                    const threshold = getLowStockThreshold(item);
                    const isLow = item.quantity <= threshold;
                    const expiry = getExpiryAnalysis(item.expiryDate);
                    const state = item.state || inferChemicalState(item);

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="p-3.5">
                          <span className="font-bold text-slate-900 block">{item.chemicalName}</span>
                          {isLow && (
                            <span className="inline-block mt-0.5 px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300">
                              ⚠️ {t.lowStockBadge}
                            </span>
                          )}
                        </td>
                        <td className="p-3.5">
                          <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase bg-slate-100 text-slate-700">
                            {state}
                          </span>
                        </td>
                        <td className="p-3.5 font-extrabold text-sm text-slate-900">
                          {item.quantity} <span className="text-xs font-normal text-slate-500">{item.unit}</span>
                        </td>
                        <td className="p-3.5 text-slate-600 font-medium">
                          {threshold} {item.unit}
                        </td>
                        <td className="p-3.5 text-slate-600">{item.location}</td>
                        <td className="p-3.5 text-slate-600">{item.expiryDate}</td>
                        <td className="p-3.5">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${expiry.badgeClass}`}>
                            {expiry.label}
                          </span>
                        </td>
                        <td className="p-3.5 text-right">
                          <button
                            onClick={() => setStockModalItem({ name: item.chemicalName, qty: item.quantity, unit: item.unit })}
                            className="px-3 py-1.5 bg-[#F1F8E9] hover:bg-[#DCEDC8] text-[#1B3012] border border-[#aed581] rounded-lg font-bold transition-colors shadow-xs"
                          >
                            {t.stockInOut}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: REQUISITIONS */}
      {activeTab === 'requests' && (
        <div className="space-y-6">
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <h3 className="font-bold text-slate-900 text-base">{t.requestsTab}</h3>
            <p className="text-xs text-slate-500">Authorize or reject chemical dispatches requested by laboratory researchers.</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-slate-900 border-b border-slate-200 font-bold">
                <tr>
                  <th className="p-3.5">Date</th>
                  <th className="p-3.5">Researcher</th>
                  <th className="p-3.5">{t.chemicalName}</th>
                  <th className="p-3.5">Requested Qty</th>
                  <th className="p-3.5">Purpose / Analysis</th>
                  <th className="p-3.5">{t.status}</th>
                  <th className="p-3.5 text-right">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">No requisitions recorded.</td>
                  </tr>
                ) : (
                  requests.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="p-3.5 text-slate-500 font-mono text-[11px]">
                        {new Date(req.createdAt).toLocaleDateString()}
                      </td>
                      <td className="p-3.5 font-bold text-slate-900">
                        {req.researcherName}
                        <span className="text-[10px] text-slate-400 block font-normal">{req.researcherEmail}</span>
                      </td>
                      <td className="p-3.5 font-extrabold text-slate-900">{req.chemicalName}</td>
                      <td className="p-3.5 font-bold text-slate-800">{req.requestedQuantity} {req.unit}</td>
                      <td className="p-3.5 text-slate-600 max-w-xs truncate">{req.purpose}</td>
                      <td className="p-3.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          req.status === 'Approved' ? 'bg-[#DCEDC8] text-[#1B3012]' :
                          req.status === 'Rejected' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-900'
                        }`}>
                          {req.status}
                        </span>
                      </td>
                      <td className="p-3.5 text-right">
                        {req.status === 'Pending' && (
                          <div className="flex justify-end gap-1.5">
                            <button
                              onClick={() => handleApproveRequest(req.id)}
                              className="px-2.5 py-1 bg-[#2E4620] hover:bg-[#1B3012] text-white rounded-lg text-xs font-bold shadow-xs"
                            >
                              {t.approve}
                            </button>
                            <button
                              onClick={() => handleRejectRequest(req.id)}
                              className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold shadow-xs"
                            >
                              {t.reject}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: TRANSACTIONS LEDGER */}
      {activeTab === 'transactions' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-2xl border border-slate-200">
            <div>
              <h3 className="font-bold text-slate-900 text-base">{t.transactionsTab}</h3>
              <p className="text-xs text-slate-500">Live operational ledger of all Stock IN deliveries and Stock OUT dispatches.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => generateUsageTransactionsReport(transactions, language).downloadExcel()}
                className="px-3.5 py-1.5 bg-[#2E4620] hover:bg-[#1B3012] text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> {t.exportExcel}
              </button>
              <button
                onClick={() => generateUsageTransactionsReport(transactions, language).downloadCSV()}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> {t.exportCsv}
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-slate-900 border-b border-slate-200 font-bold">
                <tr>
                  <th className="p-3.5">Timestamp</th>
                  <th className="p-3.5">Type</th>
                  <th className="p-3.5">{t.chemicalName}</th>
                  <th className="p-3.5">Quantity</th>
                  <th className="p-3.5">Personnel</th>
                  <th className="p-3.5">Reason / Operation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400 font-medium">
                      No stock transactions recorded yet.
                    </td>
                  </tr>
                ) : (
                  transactions.map((txn) => (
                    <tr key={txn.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="p-3.5 font-mono text-[11px] text-slate-500">
                        {new Date(txn.timestamp).toLocaleString()}
                      </td>
                      <td className="p-3.5">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                          txn.type === 'IN' ? 'bg-[#DCEDC8] text-[#1B3012]' : 'bg-rose-100 text-rose-800'
                        }`}>
                          STOCK {txn.type}
                        </span>
                      </td>
                      <td className="p-3.5 font-bold text-slate-900">{txn.chemicalName}</td>
                      <td className="p-3.5 font-extrabold text-slate-900">{txn.quantity} {txn.unit}</td>
                      <td className="p-3.5 text-slate-700">
                        <strong>{txn.performedBy}</strong> <span className="text-[10px] text-slate-400">({txn.performedByRole})</span>
                      </td>
                      <td className="p-3.5 text-slate-600">{txn.reason}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: REPORTS CENTER */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-2 shadow-xs">
            <h3 className="font-extrabold text-slate-900 text-lg">{t.reportsTitle}</h3>
            <p className="text-xs text-slate-500">{t.reportsSubtitle}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Report 1: Low Stock Report */}
            <div className="bg-white p-6 rounded-2xl border border-amber-200 shadow-xs space-y-4 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-100 text-amber-900 rounded-lg text-xs font-extrabold">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-700" /> {t.lowStockReport}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{t.lowStockReportDesc}</p>
              </div>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                <button
                  onClick={() => generateLowStockReport(stock, language).downloadExcel()}
                  className="px-3 py-1.5 bg-[#2E4620] hover:bg-[#1B3012] text-white text-xs font-bold rounded-lg shadow-xs"
                >
                  {t.exportExcel}
                </button>
                <button
                  onClick={() => generateLowStockReport(stock, language).downloadCSV()}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg"
                >
                  {t.exportCsv}
                </button>
              </div>
            </div>

            {/* Report 2: Expiry Report */}
            <div className="bg-white p-6 rounded-2xl border border-rose-200 shadow-xs space-y-4 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-rose-100 text-rose-900 rounded-lg text-xs font-extrabold">
                  <Clock className="w-3.5 h-3.5 text-rose-700" /> {t.expiryReport}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{t.expiryReportDesc}</p>
              </div>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                <button
                  onClick={() => generateExpiryReport(stock, language).downloadExcel()}
                  className="px-3 py-1.5 bg-[#2E4620] hover:bg-[#1B3012] text-white text-xs font-bold rounded-lg shadow-xs"
                >
                  {t.exportExcel}
                </button>
                <button
                  onClick={() => generateExpiryReport(stock, language).downloadCSV()}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg"
                >
                  {t.exportCsv}
                </button>
              </div>
            </div>

            {/* Report 3: Transactions Audit */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-slate-100 text-slate-900 rounded-lg text-xs font-extrabold">
                  <History className="w-3.5 h-3.5 text-slate-700" /> {t.usageReport}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{t.usageReportDesc}</p>
              </div>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                <button
                  onClick={() => generateUsageTransactionsReport(transactions, language).downloadExcel()}
                  className="px-3 py-1.5 bg-[#2E4620] hover:bg-[#1B3012] text-white text-xs font-bold rounded-lg shadow-xs"
                >
                  {t.exportExcel}
                </button>
                <button
                  onClick={() => generateUsageTransactionsReport(transactions, language).downloadCSV()}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg"
                >
                  {t.exportCsv}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {isBulkUploadOpen && (
        <BulkUploadModal
          type="stock"
          onClose={() => setIsBulkUploadOpen(false)}
          onSuccess={() => { setIsBulkUploadOpen(false); loadData(); }}
        />
      )}

      {stockModalItem && (
        <StockTransactionModal
          chemicalName={stockModalItem.name}
          currentQty={stockModalItem.qty}
          unit={stockModalItem.unit}
          onClose={() => setStockModalItem(null)}
          onSuccess={() => { setStockModalItem(null); loadData(); }}
        />
      )}
    </div>
  );
};
