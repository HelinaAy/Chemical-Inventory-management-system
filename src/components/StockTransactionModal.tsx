import React, { useState, useEffect } from 'react';
import { PlusCircle, MinusCircle, AlertCircle, CheckCircle, Package, Layers } from 'lucide-react';
import { api } from '../services/api';
import { ChemicalState, ContainerType } from '../types';
import { getContainersForState, getUnitsForContainer, inferChemicalState, inferContainerType } from '../utils/chemicalLogic';
import { useLanguage } from '../context/LanguageContext';

interface Props {
  chemicalName: string;
  currentQuantity?: number;
  currentQty?: number;
  unit: string;
  state?: ChemicalState;
  containerType?: ContainerType | string;
  isOpen?: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const StockTransactionModal: React.FC<Props> = ({
  chemicalName,
  currentQuantity: rawQty,
  currentQty,
  unit: initialUnit,
  state: initialState,
  containerType: initialContainer,
  isOpen = true,
  onClose,
  onSuccess
}) => {
  const currentQuantity = rawQty !== undefined ? rawQty : (currentQty !== undefined ? currentQty : 0);
  const { t } = useLanguage();
  const [type, setType] = useState<'IN' | 'OUT'>('IN');
  
  // Step 1: State
  const [selectedState, setSelectedState] = useState<ChemicalState>(() => {
    return initialState || inferChemicalState({ chemicalName, unit: initialUnit });
  });

  // Step 2: Container Type
  const [selectedContainer, setSelectedContainer] = useState<ContainerType>(() => {
    return (initialContainer as ContainerType) || inferContainerType(selectedState, initialUnit);
  });

  // Step 3: Unit
  const [selectedUnit, setSelectedUnit] = useState<string>(() => {
    return initialUnit || 'L';
  });

  // Step 4: Quantity
  const [quantity, setQuantity] = useState<number>(1);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Update container options when state changes
  useEffect(() => {
    const availableContainers = getContainersForState(selectedState);
    if (!availableContainers.includes(selectedContainer)) {
      const newContainer = availableContainers[0] || 'Bottle';
      setSelectedContainer(newContainer);
      const units = getUnitsForContainer(newContainer);
      if (!units.includes(selectedUnit)) {
        setSelectedUnit(units[0] || 'L');
      }
    }
  }, [selectedState]);

  // Update units when container changes
  useEffect(() => {
    const availableUnits = getUnitsForContainer(selectedContainer);
    if (!availableUnits.includes(selectedUnit)) {
      setSelectedUnit(availableUnits[0] || 'L');
    }
  }, [selectedContainer]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (quantity <= 0) {
      setError('Quantity must be greater than zero.');
      return;
    }

    if (type === 'OUT' && quantity > currentQuantity) {
      setError(`${t.insufficientStockError} (${quantity} ${selectedUnit} > ${currentQuantity} ${initialUnit})`);
      return;
    }

    setLoading(true);
    try {
      await api.processStockTransaction({
        chemicalName,
        type,
        quantity,
        reason: reason.trim() || (type === 'IN' ? 'Stock Intake' : 'Stock Dispatch')
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Transaction failed.');
    } finally {
      setLoading(false);
    }
  };

  const projectedQuantity = type === 'IN' ? currentQuantity + quantity : currentQuantity - quantity;
  const availableContainers = getContainersForState(selectedState);
  const availableUnits = getUnitsForContainer(selectedContainer);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-[#aed581] max-w-lg w-full overflow-hidden">
        {/* Header */}
        <div className="bg-[#1B3012] text-[#F1F8E9] px-6 py-4 flex items-center gap-3">
          <div className="p-2 bg-[#2E4620] rounded-xl border border-[#aed581]">
            <Package className="w-5 h-5 text-[#aed581]" />
          </div>
          <div>
            <h3 className="font-extrabold text-base">{t.stockTransactionTitle}</h3>
            <p className="text-xs text-[#DCEDC8] font-mono">{chemicalName}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Current Stock Banner */}
          <div className="bg-[#F1F8E9] border border-[#aed581] rounded-xl p-3.5 flex justify-between items-center text-xs">
            <span className="text-[#1B3012] font-bold">{t.currentAvailableStock}:</span>
            <span className="font-extrabold text-[#1B3012] text-sm bg-white px-2.5 py-1 rounded-lg border border-[#aed581]">
              {currentQuantity} {initialUnit}
            </span>
          </div>

          {/* Type Selector Tabs */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              {t.transactionDirection}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setType('IN')}
                className={`py-2.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 border transition-all ${
                  type === 'IN'
                    ? 'bg-[#DCEDC8] border-[#33691E] text-[#1B3012] shadow-xs ring-2 ring-[#33691E]'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <PlusCircle className="w-4 h-4 text-[#33691E]" /> {t.stockInIncrease}
              </button>
              <button
                type="button"
                onClick={() => setType('OUT')}
                className={`py-2.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 border transition-all ${
                  type === 'OUT'
                    ? 'bg-amber-100 border-amber-500 text-amber-900 shadow-xs ring-2 ring-amber-500'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <MinusCircle className="w-4 h-4 text-amber-600" /> {t.stockOutDecrease}
              </button>
            </div>
          </div>

          {/* Structured Cascading Input Section */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wider">
              <Layers className="w-4 h-4 text-[#33691E]" />
              <span>Structured Chemical Units</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {/* Step 1: Select State */}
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

              {/* Step 2: Select Container */}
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

              {/* Step 3: Select Unit */}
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

            {/* Step 4: Enter Quantity */}
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                4. {t.quantity} ({selectedUnit})
              </label>
              <input
                type="number"
                min="0.1"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(Math.max(0, parseFloat(e.target.value) || 0))}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-[#33691E] font-bold text-slate-900 bg-white"
              />
            </div>
          </div>

          {/* Projected Balance Preview */}
          <div className="p-3 bg-[#F1F8E9] border border-[#aed581] rounded-xl flex justify-between items-center text-xs text-[#1B3012]">
            <span className="font-semibold">{t.projectedBalance}:</span>
            <span className={`font-extrabold text-sm ${projectedQuantity < 0 ? 'text-rose-600' : 'text-[#1B3012]'}`}>
              {projectedQuantity} {selectedUnit}
            </span>
          </div>

          {/* Reason Input */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              {t.reason}
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t.auditReasonPlaceholder}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-[#33691E]"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 bg-[#2E4620] hover:bg-[#1B3012] text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
            >
              <CheckCircle className="w-4 h-4" /> {t.confirm} {type === 'IN' ? 'Stock IN' : 'Stock OUT'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
