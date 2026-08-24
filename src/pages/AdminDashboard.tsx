import React, { useState, useEffect } from 'react';
import { 
  Users, FlaskConical, Package, FileText, Download, Upload, Plus, 
  ShieldAlert, CheckCircle, XCircle, RefreshCw, AlertTriangle, Search,
  PlusCircle, MinusCircle, Mail, Key, UserCheck, Shield, Printer,
  Filter, ArrowUpDown, Clock, History, FileSpreadsheet, CheckCircle2, ChevronRight
} from 'lucide-react';
import { api } from '../services/api';
import { 
  User, ChemicalItem, CurrentStockItem, ChemicalRequest, 
  DashboardStats, StockTransaction, EmailNotificationLog, ChemicalState
} from '../types';
import { exportToExcel, downloadSampleTemplate } from '../utils/excelUtils';
import { BulkUploadModal } from '../components/BulkUploadModal';
import { StockTransactionModal } from '../components/StockTransactionModal';
import { ChemicalLibraryAutocomplete } from '../components/ChemicalLibraryAutocomplete';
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
  adminUser: User;
}

export const AdminDashboard: React.FC<Props> = ({ adminUser }) => {
  const { language, t } = useLanguage();

  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'library' | 'stock' | 'requests' | 'transactions' | 'reports' | 'emails'>('overview');
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [library, setLibrary] = useState<ChemicalItem[]>([]);
  const [stock, setStock] = useState<CurrentStockItem[]>([]);
  const [requests, setRequests] = useState<ChemicalRequest[]>([]);
  const [transactions, setTransactions] = useState<StockTransaction[]>([]);
  const [emailLogs, setEmailLogs] = useState<EmailNotificationLog[]>([]);
  const [loading, setLoading] = useState(false);

  // Filters & Sorting
  const [stockFilter, setStockFilter] = useState<'all' | 'low_stock' | 'expiring'>('all');
  const [stockSort, setStockSort] = useState<'name_asc' | 'name_desc' | 'qty_asc' | 'qty_desc' | 'expiry'>('name_asc');
  const [stockSearch, setStockSearch] = useState('');

  const [librarySort, setLibrarySort] = useState<'name_asc' | 'name_desc'>('name_asc');
  const [librarySearch, setLibrarySearch] = useState('');

  // Modals state
  const [bulkModalType, setBulkModalType] = useState<'users' | 'library' | 'stock' | null>(null);
  const [stockModalItem, setStockModalItem] = useState<{ name: string; qty: number; unit: string } | null>(null);

  // Form states
  const [newUser, setNewUser] = useState({ fullName: '', email: '', role: 'Researcher' as any });
  const [userMsg, setUserMsg] = useState<string | null>(null);

  const [newChem, setNewChem] = useState<{
    chemicalName: string;
    casNumber: string;
    chemicalFormula: string;
    molecularWeight: string;
    category: string;
    subcategory: string;
    state: ChemicalState;
    hazardClass: string;
    intendedUse: string;
  }>({
    chemicalName: '',
    casNumber: '',
    chemicalFormula: '',
    molecularWeight: '',
    category: 'Acids',
    subcategory: 'Mineral Acids',
    state: 'liquid',
    hazardClass: 'Corrosive',
    intendedUse: ''
  });
  const [chemMsg, setChemMsg] = useState<string | null>(null);
  const [autoFilledBadge, setAutoFilledBadge] = useState(false);

  const handleSelectFromLibrary = (chem: ChemicalItem) => {
    setNewChem(prev => ({
      ...prev,
      chemicalName: chem.chemicalName,
      casNumber: chem.casNumber || prev.casNumber,
      chemicalFormula: chem.chemicalFormula || prev.chemicalFormula,
      molecularWeight: chem.molecularWeight !== undefined ? String(chem.molecularWeight) : prev.molecularWeight,
      category: chem.category || prev.category,
      subcategory: chem.subcategory || prev.subcategory,
      state: chem.state || chem.physicalState || prev.state,
      hazardClass: chem.hazardClass || prev.hazardClass,
      intendedUse: chem.intendedUse || prev.intendedUse
    }));
    setAutoFilledBadge(true);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [sRes, uRes, lRes, stRes, rRes, eRes, txRes] = await Promise.all([
        api.getDashboardStats(),
        api.getUsers(),
        api.getLibrary(),
        api.getCurrentStock(),
        api.getRequests(),
        api.getNotificationLogs(),
        api.getStockTransactions().catch(() => ({ transactions: [] }))
      ]);

      setStats(sRes.stats);
      setUsers(uRes.users);
      setLibrary(lRes.library);
      setStock(stRes.stock);
      setRequests(rRes.requests);
      setEmailLogs(eRes.logs);
      setTransactions(txRes.transactions || []);
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Handlers
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserMsg(null);
    try {
      const res = await api.createUser(newUser);
      setUserMsg(`User "${res.user.fullName}" created. Temp Username: ${res.credentials.generatedUsername}, Temp Pass: ${res.credentials.tempPassword}`);
      setNewUser({ fullName: '', email: '', role: 'Researcher' });
      loadData();
    } catch (err: any) {
      setUserMsg(`Error: ${err.message}`);
    }
  };

  const handleAddChemical = async (e: React.FormEvent) => {
    e.preventDefault();
    setChemMsg(null);
    try {
      const mwNum = newChem.molecularWeight.trim() ? Number(newChem.molecularWeight) : undefined;
      await api.addLibraryChemical({
        chemicalName: newChem.chemicalName,
        casNumber: newChem.casNumber || undefined,
        chemicalFormula: newChem.chemicalFormula || undefined,
        molecularWeight: mwNum,
        category: newChem.category,
        subcategory: newChem.subcategory || undefined,
        state: newChem.state,
        physicalState: newChem.state,
        hazardClass: newChem.hazardClass,
        intendedUse: newChem.intendedUse || undefined
      });
      setChemMsg(`Chemical "${newChem.chemicalName}" successfully registered in Master Chemical Registry.`);
      setAutoFilledBadge(false);
      setNewChem({ 
        chemicalName: '', 
        casNumber: '',
        chemicalFormula: '',
        molecularWeight: '',
        category: 'Acids', 
        subcategory: 'Mineral Acids',
        state: 'liquid',
        hazardClass: 'Corrosive',
        intendedUse: ''
      });
      loadData();
    } catch (err: any) {
      setChemMsg(`Error: ${err.message}`);
    }
  };

  const handleApproveRequest = async (id: string) => {
    try {
      await api.updateRequestStatus(id, 'APPROVE');
      loadData();
    } catch (err: any) {
      alert(`Approval error: ${err.message}`);
    }
  };

  const handleRejectRequest = async (id: string) => {
    const remark = prompt('Enter rejection reason:') || 'Rejected by Admin';
    try {
      await api.updateRequestStatus(id, 'REJECT', remark);
      loadData();
    } catch (err: any) {
      alert(`Rejection error: ${err.message}`);
    }
  };

  const handlePromoteAdmin = async (targetUserId: string) => {
    if (!confirm('Are you sure you want to promote this user to Admin? (Admin Replacement Rule)')) return;
    try {
      await api.changeUserRole(targetUserId, 'Admin');
      loadData();
    } catch (err: any) {
      alert(`Role change failed: ${err.message}`);
    }
  };

  // Export functions
  const handleExportUserCredentials = async () => {
    try {
      const res = await api.getExportCredentials();
      exportToExcel('CIMS_Generated_User_Credentials', res.credentials, 'Credentials');
    } catch (err) {
      alert('Failed to export user credentials.');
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

  const getProcessedLibrary = () => {
    let result = library.filter(item =>
      item.chemicalName.toLowerCase().includes(librarySearch.toLowerCase()) ||
      (item.category && item.category.toLowerCase().includes(librarySearch.toLowerCase())) ||
      (item.location && item.location.toLowerCase().includes(librarySearch.toLowerCase()))
    );

    if (librarySort === 'name_asc') {
      result = sortChemicalsByName(result, 'asc');
    } else {
      result = sortChemicalsByName(result, 'desc');
    }
    return result;
  };

  const processedStock = getProcessedStock();
  const processedLibrary = getProcessedLibrary();

  // Print Handlers
  const handlePrintLowStock = () => {
    const report = generateLowStockReport(stock, language);
    const headers = ['No.', 'Chemical Name', 'Physical State', 'Available Stock', 'Calculated Threshold', 'Deficit Required', 'Location', 'Expiry Date', 'Status'];
    const rows = report.exportData.map(d => [
      d.No, d.Chemical_Name, d.Physical_State, d.Current_Quantity, d.Calculated_Threshold, d.Deficit_Required, d.Location, d.Expiry_Date, d.Status
    ]);
    printFormattedReport(
      'Low Stock Deficit Report',
      'Items requiring urgent procurement based on physical state threshold rules (Liquid 25%, Solid 20%, Gas 30%)',
      headers,
      rows,
      `Total Deficit Items: ${report.items.length}`
    );
  };

  const handlePrintExpiry = () => {
    const report = generateExpiryReport(stock, language);
    const headers = ['No.', 'Chemical Name', 'Quantity', 'Location', 'Expiry Date', 'Days Remaining', 'Status'];
    const rows = report.exportData.map(d => [
      d.No, d.Chemical_Name, d.Quantity, d.Location, d.Expiry_Date, d.Days_Remaining, d.Expiry_Status
    ]);
    printFormattedReport(
      'Chemical Expiration & Shelf-Life Audit',
      'Inventory shelf-life classified by <30 days, <90 days, and expired reagents',
      headers,
      rows,
      `Total Audited Chemicals: ${report.items.length}`
    );
  };

  const handlePrintTransactions = () => {
    const report = generateUsageTransactionsReport(transactions, language);
    const headers = ['No.', 'Date & Time', 'Type', 'Chemical Name', 'Quantity', 'Performed By', 'Role', 'Reason'];
    const rows = report.exportData.map(d => [
      d.No, d.Timestamp, d.Transaction_Type, d.Chemical_Name, d.Quantity, d.Performed_By, d.Role, d.Reason
    ]);
    printFormattedReport(
      'Stock Transactions & Usage History Ledger',
      'Official record of Stock IN intake and Stock OUT dispatches',
      headers,
      rows,
      `Total Logged Transactions: ${report.items.length}`
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Admin Dashboard Header */}
      <div className="bg-white rounded-2xl shadow-xs border border-[#aed581] p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#1B3012] text-[#F1F8E9] flex items-center gap-1">
              <Shield className="w-3 h-3 text-[#aed581]" /> {t.adminPortal}
            </span>
            <span className="text-xs text-slate-400">Government Laboratory CIMS</span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#1B3012] mt-1">{t.labManagerDashboard}</h1>
          <p className="text-xs text-slate-500">Welcome, {adminUser.fullName || adminUser.username} • Full System Administrative Authority</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={loadData}
            className="px-3.5 py-2 bg-[#F1F8E9] hover:bg-[#DCEDC8] text-[#1B3012] text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors border border-[#aed581]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> {t.refreshData}
          </button>
        </div>
      </div>

      {/* Interactive Clickable Overview Stat Cards */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {/* Card 1: Library Total */}
          <div 
            onClick={() => setActiveTab('library')}
            className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs hover:border-[#33691E] hover:shadow-md transition-all cursor-pointer group space-y-1"
            title="Click to view full Chemical Library"
          >
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between">
              <span>{t.libraryTotal}</span>
              <ChevronRight className="w-3 h-3 text-slate-400 group-hover:text-[#33691E] transition-colors" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900">{stats.totalLibraryChemicals}</div>
            <p className="text-[10px] text-slate-400">{t.registeredChemicals}</p>
          </div>

          {/* Card 2: Lab Stock Items */}
          <div 
            onClick={() => { setActiveTab('stock'); setStockFilter('all'); }}
            className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs hover:border-[#33691E] hover:shadow-md transition-all cursor-pointer group space-y-1"
            title="Click to view Current Stock"
          >
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between">
              <span>{t.labStockItems}</span>
              <ChevronRight className="w-3 h-3 text-slate-400 group-hover:text-[#33691E] transition-colors" />
            </div>
            <div className="text-2xl font-extrabold text-[#33691E]">{stats.totalCurrentStockItems}</div>
            <p className="text-[10px] text-[#33691E] font-semibold">{t.inActiveStorage}</p>
          </div>

          {/* Card 3: Low Stock Warning (Clickable Filter) */}
          <div 
            onClick={() => { setActiveTab('stock'); setStockFilter('low_stock'); }}
            className={`p-4 rounded-xl border shadow-xs hover:shadow-md transition-all cursor-pointer group space-y-1 ${
              stats.lowStockAlertsCount > 0 ? 'bg-amber-50 border-amber-300 hover:border-amber-500' : 'bg-white border-slate-200'
            }`}
            title="Click to filter Low Stock items"
          >
            <div className="text-[11px] font-bold text-amber-800 uppercase tracking-wider flex items-center justify-between">
              <span className="flex items-center gap-1">
                <AlertTriangle className="w-3 h-3 text-amber-600" /> {t.lowStock}
              </span>
              <ChevronRight className="w-3 h-3 text-amber-600 group-hover:translate-x-0.5 transition-transform" />
            </div>
            <div className="text-2xl font-extrabold text-amber-900">{stats.lowStockAlertsCount}</div>
            <p className="text-[10px] text-amber-700">{t.lowStockSubtitle}</p>
          </div>

          {/* Card 4: Expiring Soon (Clickable Filter) */}
          <div 
            onClick={() => { setActiveTab('stock'); setStockFilter('expiring'); }}
            className={`p-4 rounded-xl border shadow-xs hover:shadow-md transition-all cursor-pointer group space-y-1 ${
              stats.expiringSoonCount > 0 ? 'bg-rose-50 border-rose-300 hover:border-rose-500' : 'bg-white border-slate-200'
            }`}
            title="Click to filter Expiring Soon items"
          >
            <div className="text-[11px] font-bold text-rose-800 uppercase tracking-wider flex items-center justify-between">
              <span className="flex items-center gap-1">
                <AlertTriangle className="w-3 h-3 text-rose-600" /> {t.expiringSoon}
              </span>
              <ChevronRight className="w-3 h-3 text-rose-600 group-hover:translate-x-0.5 transition-transform" />
            </div>
            <div className="text-2xl font-extrabold text-rose-900">{stats.expiringSoonCount}</div>
            <p className="text-[10px] text-rose-700">{t.expiringSoonSubtitle}</p>
          </div>

          {/* Card 5: Requisitions */}
          <div 
            onClick={() => setActiveTab('requests')}
            className={`p-4 rounded-xl border shadow-xs hover:shadow-md transition-all cursor-pointer group space-y-1 ${
              stats.pendingRequestsCount > 0 ? 'bg-sky-50 border-sky-300 hover:border-sky-500' : 'bg-white border-slate-200'
            }`}
            title="Click to view Requisitions"
          >
            <div className="text-[11px] font-bold text-sky-800 uppercase tracking-wider flex items-center justify-between">
              <span>{t.pendingRequisitions}</span>
              <ChevronRight className="w-3 h-3 text-sky-600 group-hover:translate-x-0.5 transition-transform" />
            </div>
            <div className="text-2xl font-extrabold text-sky-900">{stats.pendingRequestsCount}</div>
            <p className="text-[10px] text-sky-700 font-semibold">{t.awaitingApproval}</p>
          </div>

          {/* Card 6: Active Users */}
          <div 
            onClick={() => setActiveTab('users')}
            className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs hover:border-[#33691E] hover:shadow-md transition-all cursor-pointer group space-y-1"
            title="Click to manage Users"
          >
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between">
              <span>{t.activeUsers}</span>
              <ChevronRight className="w-3 h-3 text-slate-400 group-hover:text-[#33691E] transition-colors" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900">{stats.totalUsersCount}</div>
            <p className="text-[10px] text-slate-400">{t.labPersonnel}</p>
          </div>
        </div>
      )}

      {/* Tabs Navigation */}
      <div className="bg-white rounded-2xl shadow-xs border border-[#aed581] p-2 flex flex-wrap gap-2 text-xs font-bold text-slate-600">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2 rounded-xl transition-all ${
            activeTab === 'overview' ? 'bg-[#1B3012] text-[#F1F8E9] shadow-xs' : 'hover:bg-[#F1F8E9] text-[#1B3012]'
          }`}
        >
          {t.overviewTab}
        </button>

        <button
          onClick={() => setActiveTab('users')}
          className={`px-4 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'users' ? 'bg-[#1B3012] text-[#F1F8E9] shadow-xs' : 'hover:bg-[#F1F8E9] text-[#1B3012]'
          }`}
        >
          <Users className="w-3.5 h-3.5" /> {t.usersTab}
        </button>

        <button
          onClick={() => setActiveTab('library')}
          className={`px-4 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'library' ? 'bg-[#1B3012] text-[#F1F8E9] shadow-xs' : 'hover:bg-[#F1F8E9] text-[#1B3012]'
          }`}
        >
          <FlaskConical className="w-3.5 h-3.5" /> {t.libraryTab}
        </button>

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

        <button
          onClick={() => setActiveTab('emails')}
          className={`px-4 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'emails' ? 'bg-[#1B3012] text-[#F1F8E9] shadow-xs' : 'hover:bg-[#F1F8E9] text-[#1B3012]'
          }`}
        >
          <Mail className="w-3.5 h-3.5" /> {t.emailsTab} ({emailLogs.length})
        </button>
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent Pending Requisitions */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-slate-900 text-base">{t.pendingRequisitions}</h3>
              <button onClick={() => setActiveTab('requests')} className="text-xs font-bold text-[#33691E] hover:underline">
                View All
              </button>
            </div>

            {requests.filter(r => r.status === 'Pending').length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No pending chemical requisitions at this time.</p>
            ) : (
              <div className="space-y-3">
                {requests.filter(r => r.status === 'Pending').slice(0, 3).map(req => (
                  <div key={req.id} className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-slate-900 text-sm">{req.chemicalName}</div>
                      <p className="text-xs text-slate-500">
                        Requested by <strong>{req.researcherName}</strong> • {req.requestedQuantity} {req.unit}
                      </p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={() => handleApproveRequest(req.id)}
                        className="px-3 py-1 bg-[#2E4620] hover:bg-[#1B3012] text-white text-xs font-bold rounded-lg shadow-xs"
                      >
                        {t.approve}
                      </button>
                      <button
                        onClick={() => handleRejectRequest(req.id)}
                        className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg shadow-xs"
                      >
                        {t.reject}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Low Stock & Expiry Alerts Box */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
            <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" /> {t.alertsTab}
            </h3>

            <div className="space-y-3 max-h-64 overflow-y-auto">
              {stock.filter(s => isLowStock(s)).map(item => {
                const threshold = getLowStockThreshold(item);
                const state = item.state || inferChemicalState(item);
                return (
                  <div key={item.id} className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between text-xs text-amber-900">
                    <div>
                      <span className="font-bold block">{item.chemicalName}</span>
                      <span className="text-[11px] text-amber-700">Location: {item.location} • State: {state.toUpperCase()}</span>
                    </div>
                    <div className="font-extrabold text-amber-800 text-right">
                      <div>LOW STOCK: {item.quantity} {item.unit}</div>
                      <div className="text-[10px] font-semibold text-amber-600">Threshold: {threshold} {item.unit}</div>
                    </div>
                  </div>
                );
              })}

              {stock.map(item => {
                const analysis = getExpiryAnalysis(item.expiryDate);
                if (analysis.expiryStatus === 'SAFE') return null;
                return (
                  <div key={`exp-${item.id}`} className={`p-3 border rounded-xl flex items-center justify-between text-xs ${analysis.bgClass} ${analysis.borderClass}`}>
                    <div>
                      <span className={`font-bold block ${analysis.textClass}`}>{item.chemicalName}</span>
                      <span className="text-[11px] text-slate-600">Location: {item.location}</span>
                    </div>
                    <div className={`font-extrabold ${analysis.textClass} text-right`}>
                      <div>{analysis.label}</div>
                      <div className="text-[10px] font-medium text-slate-500">Exp: {item.expiryDate}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: USER MANAGEMENT */}
      {activeTab === 'users' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-2xl border border-slate-200">
            <div>
              <h3 className="font-bold text-slate-900 text-base">{t.usersTab}</h3>
              <p className="text-xs text-slate-500">Create, bulk upload, and administer laboratory personnel accounts.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setBulkModalType('users')}
                className="px-3.5 py-1.5 bg-[#2E4620] hover:bg-[#1B3012] text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" /> {t.bulkUpload}
              </button>
              <button
                onClick={handleExportUserCredentials}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Export Credentials (Excel)
              </button>
            </div>
          </div>

          {/* Create User Form */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
            <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#33691E]" /> {t.createUser}
            </h4>

            {userMsg && (
              <div className="p-3 bg-[#F1F8E9] border border-[#aed581] text-[#1B3012] rounded-xl text-xs font-semibold">
                {userMsg}
              </div>
            )}

            <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. Jane Doe"
                  value={newUser.fullName}
                  onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#33691E] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="jdoe@govlab.chem.gov"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#33691E] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Assigned Role</label>
                <select
                  value={newUser.role}
                  onChange={(e) => setNewUser({ ...newUser, role: e.target.value as any })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#33691E] outline-none"
                >
                  <option value="Researcher">{t.researcherRole}</option>
                  <option value="Storekeeper">{t.storekeeperRole}</option>
                  <option value="Admin">{t.adminRole}</option>
                </select>
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full py-2 bg-[#2E4620] hover:bg-[#1B3012] text-white text-xs font-bold rounded-xl shadow-xs"
                >
                  {t.createUser}
                </button>
              </div>
            </form>
          </div>

          {/* Users Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-slate-900 border-b border-slate-200 font-bold">
                <tr>
                  <th className="p-3.5">Full Name</th>
                  <th className="p-3.5">Username</th>
                  <th className="p-3.5">Email</th>
                  <th className="p-3.5">Role</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="p-3.5 font-bold text-slate-900">{u.fullName}</td>
                    <td className="p-3.5 font-mono text-slate-600">{u.username}</td>
                    <td className="p-3.5 text-slate-600">{u.email}</td>
                    <td className="p-3.5">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        u.role === 'Admin' ? 'bg-[#1B3012] text-[#F1F8E9]' :
                        u.role === 'Storekeeper' ? 'bg-[#DCEDC8] text-[#1B3012]' : 'bg-sky-100 text-sky-900'
                      }`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="p-3.5">
                      {u.mustChangePassword ? (
                        <span className="text-amber-600 font-medium">Pending Initial Login</span>
                      ) : (
                        <span className="text-[#33691E] font-bold">Active</span>
                      )}
                    </td>
                    <td className="p-3.5 text-right">
                      {u.role !== 'Admin' && (
                        <button
                          onClick={() => handlePromoteAdmin(u.id)}
                          className="px-2.5 py-1 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-lg text-[11px] font-bold transition-colors"
                        >
                          {t.promoteToAdmin}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: MASTER CHEMICAL LIBRARY */}
      {activeTab === 'library' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-2xl border border-slate-200">
            <div>
              <h3 className="font-bold text-slate-900 text-base">{t.libraryTab}</h3>
              <p className="text-xs text-slate-500">Official catalog of standardized chemicals and regulatory thresholds.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setBulkModalType('library')}
                className="px-3.5 py-1.5 bg-[#2E4620] hover:bg-[#1B3012] text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" /> {t.bulkUpload}
              </button>
              <button
                onClick={() => downloadSampleTemplate('library')}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Template
              </button>
            </div>
          </div>

          {/* Add Chemical Form - Standardized Chemical Registry Template */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <h4 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[#33691E]" /> {language === 'am' ? 'አዲስ ኬሚካል መመዝገቢያ' : 'Chemical Registry (Standardized Registration)'}
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  {language === 'am'
                    ? 'ከዋና ቤተ-መጽሐፍት ፈልገው በራስ-ሰር ይሙሉ ወይም አዲስ ደረጃውን የጠበቀ ኬሚካል ይመዝግቡ።'
                    : 'Search and auto-fill from the Chemical Library or register a new standardized lab chemical into the Master Registry.'}
                </p>
              </div>

              {autoFilledBadge && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full text-xs font-semibold animate-pulse">
                  <span>✨ Auto-filled from Chemical Library Reference</span>
                </div>
              )}
            </div>

            {chemMsg && (
              <div className="p-3.5 bg-[#F1F8E9] border border-[#aed581] text-[#1B3012] rounded-xl text-xs font-semibold flex items-center justify-between">
                <span>{chemMsg}</span>
                <button onClick={() => setChemMsg(null)} className="text-slate-500 hover:text-slate-800">×</button>
              </div>
            )}

            <form onSubmit={handleAddChemical} className="space-y-6">
              {/* SECTION 1: BASIC IDENTIFICATION */}
              <div className="space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center text-[10px]">1</span>
                  {language === 'am' ? 'መሰረታዊ መረጃ' : 'Basic Identification'}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Chemical Name with Autocomplete */}
                  <div className="md:col-span-1">
                    <ChemicalLibraryAutocomplete
                      id="admin-chem-registry-name"
                      label={t.chemicalName}
                      required
                      value={newChem.chemicalName}
                      onChange={(val) => setNewChem({ ...newChem, chemicalName: val })}
                      onSelectChemical={handleSelectFromLibrary}
                      placeholder="e.g. Hydrochloric Acid 37%"
                    />
                  </div>

                  {/* CAS Number */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                      CAS Number (cas_number)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 7647-01-0"
                      value={newChem.casNumber}
                      onChange={(e) => setNewChem({ ...newChem, casNumber: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 font-mono placeholder:text-slate-400 focus:ring-2 focus:ring-slate-900 outline-none transition-all"
                    />
                  </div>

                  {/* Chemical Formula */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                      Chemical Formula (chemical_formula)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. HCl, H2SO4, NaOH"
                      value={newChem.chemicalFormula}
                      onChange={(e) => setNewChem({ ...newChem, chemicalFormula: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 font-mono placeholder:text-slate-400 focus:ring-2 focus:ring-slate-900 outline-none transition-all"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 2: CLASSIFICATION, PROPERTIES & INTENDED USE */}
              <div className="space-y-3 pt-3 border-t border-slate-100">
                <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center text-[10px]">2</span>
                  {language === 'am' ? 'ምደባ፣ ባህሪያት እና አጠቃቀም' : 'Classification, Properties & Intended Use'}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* Category */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                      {t.category} <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={newChem.category}
                      onChange={(e) => setNewChem({ ...newChem, category: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:ring-2 focus:ring-slate-900 outline-none transition-all"
                    >
                      <option value="Acids">Acids</option>
                      <option value="Bases">Bases</option>
                      <option value="Solvents">Solvents</option>
                      <option value="Gases">Gases</option>
                      <option value="Reagents">Reagents</option>
                      <option value="Indicators">Indicators</option>
                      <option value="Salts">Inorganic Salts</option>
                      <option value="Buffers">Biological Buffers</option>
                    </select>
                  </div>

                  {/* Subcategory */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                      Subcategory (subcategory)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Mineral Acids, Alcohols"
                      value={newChem.subcategory}
                      onChange={(e) => setNewChem({ ...newChem, subcategory: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-slate-900 outline-none transition-all"
                    />
                  </div>

                  {/* Physical State */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                      {t.state} (physical_state) <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={newChem.state}
                      onChange={(e) => setNewChem({ ...newChem, state: e.target.value as ChemicalState })}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:ring-2 focus:ring-slate-900 outline-none transition-all"
                    >
                      <option value="liquid">{t.liquid}</option>
                      <option value="solid">{t.solid}</option>
                      <option value="powder">{t.powder}</option>
                      <option value="gas">{t.gas}</option>
                    </select>
                  </div>

                  {/* Hazard Class */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                      Hazard Class (hazard_class)
                    </label>
                    <select
                      value={newChem.hazardClass}
                      onChange={(e) => setNewChem({ ...newChem, hazardClass: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:ring-2 focus:ring-slate-900 outline-none transition-all"
                    >
                      <option value="Corrosive">Corrosive (Class 8)</option>
                      <option value="Flammable">Flammable (Class 3)</option>
                      <option value="Toxic">Toxic / Poison (Class 6)</option>
                      <option value="Oxidizer">Oxidizer (Class 5.1)</option>
                      <option value="Compressed Gas">Compressed Gas (Class 2)</option>
                      <option value="Explosive">Explosive (Class 1)</option>
                      <option value="Safe">Safe / General Storage</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  {/* Molecular Weight */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                      Molecular Weight (g/mol)
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder="e.g. 36.46"
                      value={newChem.molecularWeight}
                      onChange={(e) => setNewChem({ ...newChem, molecularWeight: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-slate-900 outline-none transition-all"
                    />
                  </div>

                  {/* Intended Use / Protocol */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                      Intended Use / Protocol (intended_use)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Sample digestion, HPLC mobile phase, standard titration"
                      value={newChem.intendedUse}
                      onChange={(e) => setNewChem({ ...newChem, intendedUse: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-slate-900 outline-none transition-all"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-3">
                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-[#2E4620] hover:bg-[#1B3012] text-white text-xs font-bold rounded-lg shadow-sm transition-all flex items-center justify-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    {language === 'am' ? 'ኬሚካል በመዝገብ አስገባ' : 'Register Chemical in Master Library'}
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* Search & Sort Toolbar */}
          <div className="flex flex-col sm:flex-row justify-between items-center gap-3 bg-white p-4 rounded-xl border border-slate-200">
            <div className="relative w-full sm:w-96">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder={language === 'am' ? 'በስም፣ CAS ቁጥር ወይም ቀመር ፈልግ...' : 'Search by name, CAS #, formula, category, hazard...'}
                value={librarySearch}
                onChange={(e) => setLibrarySearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-[#33691E]"
              />
            </div>

            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 self-end sm:self-auto">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
              <span>{t.sortBy}:</span>
              <select
                value={librarySort}
                onChange={(e) => setLibrarySort(e.target.value as any)}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-slate-50 outline-none"
              >
                <option value="name_asc">{t.sortAZ}</option>
                <option value="name_desc">{t.sortZA}</option>
              </select>
            </div>
          </div>

          {/* Library Table with Enriched Metadata */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 text-slate-900 border-b border-slate-200 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="p-3.5">{t.chemicalName} & Formula</th>
                    <th className="p-3.5">CAS Number</th>
                    <th className="p-3.5">Category & Subcategory</th>
                    <th className="p-3.5">{t.state}</th>
                    <th className="p-3.5">Hazard Class</th>
                    <th className="p-3.5">Molecular Weight</th>
                    <th className="p-3.5">Intended Use</th>
                    <th className="p-3.5">Registry Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {processedLibrary.map((chem) => {
                    const state = chem.state || chem.physicalState || inferChemicalState(chem);
                    return (
                      <tr key={chem.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="p-3.5">
                          <div className="font-bold text-slate-900 text-sm">{chem.chemicalName}</div>
                          {chem.chemicalFormula && (
                            <div className="mt-0.5">
                              <span className="font-mono text-[11px] font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200">
                                {chem.chemicalFormula}
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="p-3.5 font-mono text-xs font-medium text-slate-700">
                          {chem.casNumber || '—'}
                        </td>
                        <td className="p-3.5">
                          <div className="font-semibold text-slate-800">{chem.category}</div>
                          {chem.subcategory && (
                            <div className="text-[10px] text-slate-500">{chem.subcategory}</div>
                          )}
                        </td>
                        <td className="p-3.5">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            state === 'liquid' ? 'bg-sky-50 text-sky-700' :
                            state === 'gas' ? 'bg-purple-50 text-purple-700' :
                            state === 'powder' ? 'bg-amber-50 text-amber-700' :
                            'bg-slate-100 text-slate-700'
                          }`}>
                            {state}
                          </span>
                        </td>
                        <td className="p-3.5">
                          {chem.hazardClass ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                              {chem.hazardClass}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="p-3.5 font-mono text-xs text-slate-700">
                          {chem.molecularWeight ? `${chem.molecularWeight} g/mol` : '—'}
                        </td>
                        <td className="p-3.5 text-slate-600 max-w-xs">
                          {chem.intendedUse ? (
                            <span className="text-[11px] italic text-slate-600 line-clamp-2">
                              {chem.intendedUse}
                            </span>
                          ) : (
                            <span className="text-slate-400 text-[11px]">—</span>
                          )}
                        </td>
                        <td className="p-3.5">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            ✓ Master Registered
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: CURRENT STOCK (IN/OUT) */}
      {activeTab === 'stock' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-2xl border border-slate-200">
            <div>
              <h3 className="font-bold text-slate-900 text-base">{t.stockTab}</h3>
              <p className="text-xs text-slate-500">Live storage quantities, dynamic low-stock flags, and expiration indicators.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setBulkModalType('stock')}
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
                            className="px-3 py-1.5 bg-[#F1F8E9] hover:bg-[#DCEDC8] text-[#1B3012] border border-[#aed581] rounded-lg font-bold transition-colors"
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

      {/* TAB 5: REQUISITIONS */}
      {activeTab === 'requests' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-2xl border border-slate-200">
            <div>
              <h3 className="font-bold text-slate-900 text-base">{t.requestsTab}</h3>
              <p className="text-xs text-slate-500">Review and authorize laboratory researcher chemical requests.</p>
            </div>
            <button
              onClick={handlePrintTransactions}
              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" /> Printable Log
            </button>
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
                              className="px-2.5 py-1 bg-[#2E4620] hover:bg-[#1B3012] text-white rounded-lg text-xs font-bold"
                            >
                              {t.approve}
                            </button>
                            <button
                              onClick={() => handleRejectRequest(req.id)}
                              className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold"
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

      {/* TAB 6: USAGE & TRANSACTIONS AUDIT LOG */}
      {activeTab === 'transactions' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-2xl border border-slate-200">
            <div>
              <h3 className="font-bold text-slate-900 text-base">{t.transactionsTab}</h3>
              <p className="text-xs text-slate-500">Immutable ledger of all Stock IN deliveries and Stock OUT dispatches.</p>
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
              <button
                onClick={handlePrintTransactions}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" /> {t.exportPdf}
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

      {/* TAB 7: REPORTS & EXPORTS CENTER */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-2 shadow-xs">
            <h3 className="font-extrabold text-slate-900 text-lg">{t.reportsTitle}</h3>
            <p className="text-xs text-slate-500">{t.reportsSubtitle}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
                <button
                  onClick={handlePrintLowStock}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg"
                >
                  {t.exportPdf}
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
                <button
                  onClick={handlePrintExpiry}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg"
                >
                  {t.exportPdf}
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
                <button
                  onClick={handlePrintTransactions}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg"
                >
                  {t.exportPdf}
                </button>
              </div>
            </div>

            {/* Report 4: Unfulfilled Requests */}
            <div className="bg-white p-6 rounded-2xl border border-sky-200 shadow-xs space-y-4 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-sky-100 text-sky-900 rounded-lg text-xs font-extrabold">
                  <FileText className="w-3.5 h-3.5 text-sky-700" /> {t.requisitionsReport}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{t.requisitionsReportDesc}</p>
              </div>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                <button
                  onClick={async () => {
                    const exportData = requests.map(r => ({
                      ID: r.id,
                      Researcher: r.researcherName,
                      Chemical: r.chemicalName,
                      Quantity: `${r.requestedQuantity} ${r.unit}`,
                      Purpose: r.purpose,
                      Status: r.status,
                      Date: new Date(r.createdAt).toLocaleString()
                    }));
                    exportToExcel('CIMS_Requisitions_Report', exportData, 'Requisitions');
                  }}
                  className="px-3 py-1.5 bg-[#2E4620] hover:bg-[#1B3012] text-white text-xs font-bold rounded-lg shadow-xs"
                >
                  {t.exportExcel}
                </button>
                <button
                  onClick={handlePrintTransactions}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg"
                >
                  {t.exportPdf}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 8: EMAIL AUDIT LOGS */}
      {activeTab === 'emails' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <h3 className="font-bold text-slate-900 text-base">{t.emailsTab}</h3>
            <p className="text-xs text-slate-500">Automated system warning notifications dispatched to lab personnel.</p>
          </div>

          <div className="space-y-3">
            {emailLogs.map((log) => (
              <div key={log.id} className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {log.type.replace('_', ' ')}
                  </span>
                  <span className="text-[11px] text-slate-400">{new Date(log.sentAt).toLocaleString()}</span>
                </div>
                <div className="font-bold text-sm text-slate-900">{log.subject}</div>
                <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100 font-mono whitespace-pre-wrap">
                  {log.body}
                </p>
                <div className="text-[11px] text-slate-400">
                  Recipient: <strong className="text-slate-700">{log.recipientEmail}</strong> • Status: <span className="text-[#33691E] font-bold">{log.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modals */}
      {bulkModalType && (
        <BulkUploadModal
          type={bulkModalType}
          onClose={() => setBulkModalType(null)}
          onSuccess={() => { setBulkModalType(null); loadData(); }}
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
