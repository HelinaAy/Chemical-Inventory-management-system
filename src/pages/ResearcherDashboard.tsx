import React, { useState, useEffect } from 'react';
import { 
  FlaskConical, Search, Send, CheckCircle2, AlertTriangle, ArrowRight, 
  MapPin, Calendar, ArrowUpDown, History, Package, RefreshCw, Layers, Clock, AlertCircle,
  XCircle, Ban, CheckCircle
} from 'lucide-react';
import { api } from '../services/api';
import { User, ChemicalRequest, CurrentStockItem, ChemicalState, ContainerType, ChemicalItem } from '../types';
import { SearchAutosuggest } from '../components/SearchAutosuggest';
import { ChemicalLibraryAutocomplete } from '../components/ChemicalLibraryAutocomplete';
import { 
  getLowStockThreshold, isLowStock, getExpiryAnalysis, 
  sortChemicalsByName, inferChemicalState, inferContainerType,
  getContainersForState, getUnitsForContainer 
} from '../utils/chemicalLogic';
import { useLanguage } from '../context/LanguageContext';

interface Props {
  researcherUser: User;
}

export const ResearcherDashboard: React.FC<Props> = ({ researcherUser }) => {
  const { language, t } = useLanguage();

  const [activeTab, setActiveTab] = useState<'stock' | 'requisitions' | 'history'>('stock');
  const [requests, setRequests] = useState<ChemicalRequest[]>([]);
  const [stock, setStock] = useState<CurrentStockItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sortDirection, setSortDirection] = useState<'name_asc' | 'name_desc' | 'qty_desc'>('name_asc');

  // Structured Requisition Form state
  const [chemicalName, setChemicalName] = useState('');
  const [selectedState, setSelectedState] = useState<ChemicalState>('liquid');
  const [selectedContainer, setSelectedContainer] = useState<ContainerType>('Bottle');
  const [selectedUnit, setSelectedUnit] = useState<string>('L');
  const [requestedQuantity, setRequestedQuantity] = useState<number>(1);
  const [purpose, setPurpose] = useState('');
  const [reqFeedback, setReqFeedback] = useState<{ type: 'success' | 'error'; message: string; reqId?: string } | null>(null);
  
  // Real-time Stock Availability Validation State
  const [stockAvailability, setStockAvailability] = useState<{
    checked: boolean;
    inStock: boolean;
    availableQuantity: number;
    unit?: string;
    location?: string;
    message?: string;
  } | null>(null);
  const [checkingAvailability, setCheckingAvailability] = useState(false);

  // Check live stock availability when chemical name changes
  useEffect(() => {
    const cleanName = chemicalName.trim();
    if (!cleanName) {
      setStockAvailability(null);
      return;
    }

    const timer = setTimeout(async () => {
      setCheckingAvailability(true);
      try {
        const res = await api.checkAvailability(cleanName);
        setStockAvailability({
          checked: true,
          inStock: res.inStock,
          availableQuantity: res.availableQuantity,
          unit: res.unit,
          location: res.location,
          message: res.message
        });
        if (res.inStock && res.unit && !selectedUnit) {
          setSelectedUnit(res.unit);
        }
      } catch (err) {
        console.error('Failed to check availability:', err);
      } finally {
        setCheckingAvailability(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [chemicalName]);

  // Update container options when state changes
  useEffect(() => {
    const availableContainers = getContainersForState(selectedState);
    if (!availableContainers.includes(selectedContainer)) {
      const newCont = availableContainers[0] || 'Bottle';
      setSelectedContainer(newCont);
      const units = getUnitsForContainer(newCont);
      if (!units.includes(selectedUnit)) {
        setSelectedUnit(units[0] || 'L');
      }
    }
  }, [selectedState]);

  // Update unit when container changes
  useEffect(() => {
    const availableUnits = getUnitsForContainer(selectedContainer);
    if (!availableUnits.includes(selectedUnit)) {
      setSelectedUnit(availableUnits[0] || 'L');
    }
  }, [selectedContainer]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [rRes, sRes] = await Promise.all([
        api.getRequests(),
        api.getInStockChemicals()
      ]);
      setRequests(rRes.requests || []);
      setStock(sRes.stock || []);
    } catch (err) {
      console.error('Failed to load researcher data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Helper to check if researcher already has a pending request for a chemical
  const isPendingForChemical = (chemName: string) => {
    return requests.some(r => 
      r.status === 'Pending' && 
      r.chemicalName.trim().toLowerCase() === chemName.trim().toLowerCase()
    );
  };

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqFeedback(null);

    const cleanChemName = chemicalName.trim();
    if (!cleanChemName || requestedQuantity <= 0) {
      setReqFeedback({ type: 'error', message: 'Please specify a valid chemical name and quantity.' });
      return;
    }

    // Critical: Stock Availability Check
    if (stockAvailability && stockAvailability.checked && !stockAvailability.inStock) {
      setReqFeedback({
        type: 'error',
        message: `Chemical "${cleanChemName}" is not available in lab stock. Requisitions can only be requested for items currently in inventory.`
      });
      return;
    }

    if (stockAvailability && stockAvailability.inStock && requestedQuantity > stockAvailability.availableQuantity) {
      setReqFeedback({
        type: 'error',
        message: `Requested quantity (${requestedQuantity} ${selectedUnit}) exceeds available inventory (${stockAvailability.availableQuantity} ${stockAvailability.unit || selectedUnit}).`
      });
      return;
    }

    // Critical Client-side Duplicate Request Check
    if (isPendingForChemical(cleanChemName)) {
      setReqFeedback({
        type: 'error',
        message: `${t.requestAlreadyPending} "${cleanChemName}". ${t.cannotReRequest}`
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.createRequest({
        chemicalName: cleanChemName,
        requestedQuantity,
        unit: selectedUnit,
        purpose: purpose.trim() || 'Standard Laboratory Analytical Procedure'
      });

      setReqFeedback({
        type: 'success',
        message: `${t.requestSentSuccess} (${cleanChemName} - ${requestedQuantity} ${selectedUnit})`,
        reqId: res.request.id
      });
      setChemicalName('');
      setRequestedQuantity(1);
      setPurpose('');
      setStockAvailability(null);
      await loadData();
      setActiveTab('history');
    } catch (err: any) {
      setReqFeedback({ type: 'error', message: `${t.requestFailed}: ${err.message}` });
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickRequisition = (item: CurrentStockItem) => {
    const chemState = item.state || inferChemicalState(item);
    const cont = inferContainerType(chemState, item.unit);
    
    setChemicalName(item.chemicalName);
    setSelectedState(chemState);
    setSelectedContainer(cont);
    setSelectedUnit(item.unit || 'L');
    setActiveTab('requisitions');
    window.scrollTo({ top: 350, behavior: 'smooth' });
  };

  const getProcessedStock = () => {
    let list = [...stock];

    if (sortDirection === 'name_asc') {
      list = sortChemicalsByName(list, 'asc');
    } else if (sortDirection === 'name_desc') {
      list = sortChemicalsByName(list, 'desc');
    } else if (sortDirection === 'qty_desc') {
      list.sort((a, b) => b.quantity - a.quantity);
    }

    return list;
  };

  const processedStock = getProcessedStock();
  const availableContainers = getContainersForState(selectedState);
  const availableUnits = getUnitsForContainer(selectedContainer);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl shadow-xs border border-[#aed581] p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#1B3012] text-[#DCEDC8] flex items-center gap-1">
              <FlaskConical className="w-3 h-3 text-[#aed581]" /> {t.researcherPortal}
            </span>
            <span className="text-xs text-slate-400">Restricted Government Lab Access</span>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-1">{t.researcherDashboard}</h1>
          <p className="text-xs text-slate-500">Researcher: {researcherUser.fullName || researcherUser.username} • Authorized Laboratory Requisitions</p>
        </div>

        <button
          onClick={loadData}
          className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors border border-slate-200"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> {t.refreshData}
        </button>
      </div>

      {/* Requisition Notification Feedback */}
      {reqFeedback && (
        <div className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${
          reqFeedback.type === 'success' ? 'bg-[#F1F8E9] border-[#aed581] text-[#1B3012]' : 'bg-rose-50 border-rose-200 text-rose-800'
        }`}>
          <div className="flex items-start gap-2.5">
            {reqFeedback.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-[#33691E] shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="text-xs font-bold">{reqFeedback.message}</p>
              {reqFeedback.reqId && (
                <p className="text-[11px] text-[#2E4620] mt-0.5 font-mono">Reference ID: {reqFeedback.reqId} • Status: Pending Approval</p>
              )}
            </div>
          </div>
          <button onClick={() => setReqFeedback(null)} className="text-slate-400 hover:text-slate-600 text-xs font-bold">✕</button>
        </div>
      )}

      {/* Dynamic Autosuggest Search */}
      <div className="bg-white rounded-2xl border border-[#aed581] p-6 shadow-xs space-y-4">
        <div className="text-center space-y-1">
          <h3 className="font-extrabold text-slate-900 text-lg">Search Government Chemical Inventory</h3>
          <p className="text-xs text-slate-500">Type chemical names to inspect real-time laboratory stock, locations, and prefill requisition forms.</p>
        </div>

        <SearchAutosuggest
          onRequestClick={(name, defaultUnit) => {
            const chemState = inferChemicalState({ chemicalName: name, unit: defaultUnit });
            const cont = inferContainerType(chemState, defaultUnit);
            setChemicalName(name);
            setSelectedState(chemState);
            setSelectedContainer(cont);
            setSelectedUnit(defaultUnit || 'L');
            setActiveTab('requisitions');
            window.scrollTo({ top: 350, behavior: 'smooth' });
          }}
        />
      </div>

      {/* Main Navigation Tabs */}
      <div className="bg-white rounded-2xl shadow-xs border border-[#aed581] p-2 flex flex-wrap gap-2 text-xs font-bold text-slate-600">
        <button
          onClick={() => setActiveTab('stock')}
          className={`px-4 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'stock' ? 'bg-[#1B3012] text-white shadow-xs' : 'hover:bg-[#F1F8E9] text-slate-700'
          }`}
        >
          <Package className="w-3.5 h-3.5" /> {t.availableStockTab} ({stock.length})
        </button>

        <button
          onClick={() => setActiveTab('requisitions')}
          className={`px-4 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'requisitions' ? 'bg-[#1B3012] text-white shadow-xs' : 'hover:bg-[#F1F8E9] text-slate-700'
          }`}
        >
          <Send className="w-3.5 h-3.5" /> {t.submitRequisitionTab}
        </button>

        <button
          onClick={() => setActiveTab('history')}
          className={`px-4 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'history' ? 'bg-[#1B3012] text-white shadow-xs' : 'hover:bg-[#F1F8E9] text-slate-700'
          }`}
        >
          <History className="w-3.5 h-3.5" /> {t.myRequisitionsTab} ({requests.length})
        </button>
      </div>

      {/* TAB 1: AVAILABLE STOCK */}
      {activeTab === 'stock' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-3 bg-white p-4 rounded-xl border border-slate-200">
            <div className="flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-[#33691E]" />
              <h3 className="text-sm font-bold text-slate-800">
                {t.availableStock} <span className="text-xs font-normal text-slate-500">({processedStock.length} items)</span>
              </h3>
            </div>

            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 self-end sm:self-auto">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
              <span>{t.sortBy}:</span>
              <select
                value={sortDirection}
                onChange={(e) => setSortDirection(e.target.value as any)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-slate-50 outline-none font-semibold text-slate-800 focus:ring-2 focus:ring-[#33691E]"
              >
                <option value="name_asc">{t.sortAZ}</option>
                <option value="name_desc">{t.sortZA}</option>
                <option value="qty_desc">{t.sortStockDesc}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {processedStock.map((item) => {
              const threshold = getLowStockThreshold(item);
              const isLow = item.quantity <= threshold;
              const expiry = getExpiryAnalysis(item.expiryDate);
              const state = item.state || inferChemicalState(item);
              const pending = isPendingForChemical(item.chemicalName);

              return (
                <div 
                  key={item.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-[#aed581] hover:shadow-md transition-all space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-extrabold text-slate-900 text-sm leading-tight">{item.chemicalName}</h4>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-700 shrink-0">
                        {state === 'liquid' ? t.liquid : state === 'gas' ? t.gas : t.solid}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${expiry.badgeClass}`}>
                        {expiry.label}
                      </span>
                      {isLow && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                          ⚠️ {t.lowStockBadge}
                        </span>
                      )}
                      {pending && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-blue-100 text-blue-900 border border-blue-300 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {t.pendingRequestBadge}
                        </span>
                      )}
                    </div>

                    <div className="space-y-1 pt-1 text-xs text-slate-600">
                      <div className="flex items-center gap-1 text-[11px] text-slate-500">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" /> {t.location}: <strong className="text-slate-700">{item.location}</strong>
                      </div>
                      <div className="flex items-center gap-1 text-[11px] text-slate-500">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" /> {t.expiryDate}: <strong className="text-slate-700">{item.expiryDate}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">{t.availableStock}</span>
                      <span className="text-lg font-extrabold text-slate-900">{item.quantity} {item.unit}</span>
                    </div>

                    {pending ? (
                      <button
                        disabled
                        title={t.cannotReRequest}
                        className="px-3 py-1.5 bg-slate-100 text-slate-400 text-xs font-bold rounded-xl cursor-not-allowed border border-slate-200 flex items-center gap-1"
                      >
                        <Clock className="w-3.5 h-3.5" /> {t.statusPending}
                      </button>
                    ) : (
                      <button
                        onClick={() => handleQuickRequisition(item)}
                        className="px-3 py-1.5 bg-[#2E4620] hover:bg-[#1B3012] text-white text-xs font-bold rounded-xl flex items-center gap-1 shadow-xs transition-colors"
                      >
                        {t.quickRequisition} <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: STRUCTURED SUBMIT REQUISITION FORM */}
      {activeTab === 'requisitions' && (
        <div className="bg-white rounded-2xl border border-[#aed581] p-6 space-y-6 shadow-xs max-w-2xl mx-auto">
          <div>
            <h3 className="font-extrabold text-slate-900 text-lg flex items-center gap-2">
              <Send className="w-5 h-5 text-[#33691E]" /> {t.submitRequisition}
            </h3>
            <p className="text-xs text-slate-500">Structured chemical requisition system with dynamic unit verification and duplicate request prevention.</p>
          </div>

          <form onSubmit={handleCreateRequest} className="space-y-4">
            {/* Chemical Name with Master Chemical Library Autocomplete */}
            <div>
              <ChemicalLibraryAutocomplete
                id="researcher-chem-autocomplete"
                label={t.chemicalName}
                required
                value={chemicalName}
                onChange={(val) => setChemicalName(val)}
                onSelectChemical={(chem) => {
                  setChemicalName(chem.chemicalName);
                  const st = chem.state || chem.physicalState || inferChemicalState(chem);
                  const cont = inferContainerType(st, chem.unit);
                  setSelectedState(st);
                  setSelectedContainer(cont);
                  if (chem.unit) setSelectedUnit(chem.unit);
                }}
                placeholder="e.g. Hydrochloric Acid 37% or CAS search"
              />

              {/* Real-time Stock Status & Feedback Alerts */}
              {checkingAvailability && (
                <div className="mt-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center gap-2 text-xs text-slate-600 animate-pulse">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#33691E]" />
                  <span>Checking laboratory stock availability...</span>
                </div>
              )}

              {!checkingAvailability && stockAvailability?.checked && (
                <div className="mt-2">
                  {stockAvailability.inStock ? (
                    <div className="p-3 bg-[#F1F8E9] border border-[#aed581] rounded-xl flex items-start gap-2.5 text-xs text-[#1B3012]">
                      <CheckCircle className="w-4 h-4 text-[#33691E] shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <div className="font-bold flex items-center gap-1.5">
                          <span>In Stock: Available for Requisition</span>
                          <span className="bg-[#DCEDC8] px-1.5 py-0.2 rounded font-extrabold text-[#1B3012]">
                            {stockAvailability.availableQuantity} {stockAvailability.unit}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600">
                          Storage Location: <span className="font-semibold text-slate-800">{stockAvailability.location}</span>
                        </p>
                        {requestedQuantity > stockAvailability.availableQuantity && (
                          <p className="text-[11px] text-amber-800 font-bold flex items-center gap-1 pt-1">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            Requested quantity ({requestedQuantity} {selectedUnit}) exceeds available inventory ({stockAvailability.availableQuantity} {stockAvailability.unit}).
                          </p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-xs text-rose-900">
                      <Ban className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <div className="font-bold">Not in Stock — Requisition Unavailable</div>
                        <p className="text-[11px] text-rose-700">
                          This chemical is in the master chemical registry but has zero units in the lab stock. Requisitions are strictly restricted to chemicals currently available in laboratory inventory.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {chemicalName && isPendingForChemical(chemicalName) && (
                <p className="text-[11px] text-amber-700 font-bold mt-1.5 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600" /> {t.requestAlreadyPending}
                </p>
              )}
            </div>

            {/* Structured Input: State, Container, Unit */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wider">
                <Layers className="w-4 h-4 text-[#33691E]" />
                <span>Structured Requisition Units</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Step 1: State */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    1. {t.state}
                  </label>
                  <select
                    value={selectedState}
                    onChange={(e) => setSelectedState(e.target.value as ChemicalState)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-[#33691E]"
                  >
                    <option value="liquid">{t.liquid}</option>
                    <option value="solid">{t.solid}</option>
                    <option value="gas">{t.gas}</option>
                  </select>
                </div>

                {/* Step 2: Container Type */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    2. {t.containerType}
                  </label>
                  <select
                    value={selectedContainer}
                    onChange={(e) => setSelectedContainer(e.target.value as ContainerType)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-[#33691E]"
                  >
                    {availableContainers.map((c) => (
                      <option key={c} value={c}>
                        {c === 'Bottle' ? t.bottle : c === 'Package' ? t.package : t.cylinder}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Step 3: Unit */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    3. {t.unit}
                  </label>
                  <select
                    value={selectedUnit}
                    onChange={(e) => setSelectedUnit(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-[#1B3012] focus:ring-2 focus:ring-[#33691E]"
                  >
                    {availableUnits.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Step 4: Quantity */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  4. {t.quantity} ({selectedUnit}) *
                </label>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="any"
                  value={requestedQuantity}
                  onChange={(e) => setRequestedQuantity(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#33691E] outline-none font-bold bg-white"
                />
              </div>
            </div>

            {/* Purpose */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t.purpose} *</label>
              <textarea
                rows={3}
                required
                placeholder="Specify the testing method, batch ID, or experiment title..."
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#33691E] outline-none resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={
                submitting || 
                checkingAvailability ||
                !chemicalName.trim() || 
                (stockAvailability?.checked && !stockAvailability.inStock) ||
                (stockAvailability?.checked && stockAvailability.inStock && requestedQuantity > stockAvailability.availableQuantity) ||
                (!!chemicalName && isPendingForChemical(chemicalName))
              }
              className="w-full py-2.5 bg-[#2E4620] hover:bg-[#1B3012] disabled:opacity-50 disabled:bg-slate-400 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" /> {t.submittingRequisition}
                </>
              ) : stockAvailability?.checked && !stockAvailability.inStock ? (
                <>
                  <Ban className="w-4 h-4" /> Item Not Available in Lab Stock
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" /> {t.submitRequisition}
                </>
              )}
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: MY REQUISITION HISTORY */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <h3 className="font-bold text-slate-900 text-base">{t.myRequisitionsTab}</h3>
            <p className="text-xs text-slate-500">Track approval statuses and storekeeper dispatch records for your requests.</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-slate-900 border-b border-slate-200 font-bold">
                <tr>
                  <th className="p-3.5">{t.date}</th>
                  <th className="p-3.5">{t.chemicalName}</th>
                  <th className="p-3.5">{t.quantity}</th>
                  <th className="p-3.5">{t.purpose}</th>
                  <th className="p-3.5">{t.status}</th>
                  <th className="p-3.5">{t.remarks}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      No requisition history found for your account.
                    </td>
                  </tr>
                ) : (
                  requests.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="p-3.5 font-mono text-slate-500">{new Date(req.createdAt).toLocaleString()}</td>
                      <td className="p-3.5 font-extrabold text-slate-900">{req.chemicalName}</td>
                      <td className="p-3.5 font-bold text-slate-800">{req.requestedQuantity} {req.unit}</td>
                      <td className="p-3.5 text-slate-600 max-w-xs truncate">{req.purpose}</td>
                      <td className="p-3.5">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                          req.status === 'Approved' ? 'bg-[#DCEDC8] text-[#1B3012] border border-[#aed581]' :
                          req.status === 'Rejected' ? 'bg-rose-100 text-rose-800 border border-rose-200' : 'bg-amber-100 text-amber-900 border border-amber-300'
                        }`}>
                          {req.status === 'Pending' ? t.statusPending : req.status === 'Approved' ? t.statusApproved : t.statusRejected}
                        </span>
                      </td>
                      <td className="p-3.5 text-slate-500 text-[11px]">
                        {req.approvedBy ? (
                          <span>{t.authorizedBy} <strong>{req.approvedBy}</strong></span>
                        ) : req.adminRemark ? (
                          <span className="text-rose-600 font-medium">{req.adminRemark}</span>
                        ) : (
                          <span className="text-slate-400 italic">{t.underReview}</span>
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
    </div>
  );
};
