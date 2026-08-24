import React, { useState, useEffect, useRef } from 'react';
import { Search, FlaskConical, MapPin, AlertTriangle, CheckCircle, Package, ArrowRight, XCircle, Ban } from 'lucide-react';
import { api } from '../services/api';
import { ChemicalItem, CurrentStockItem } from '../types';
import { useLanguage } from '../context/LanguageContext';

interface Props {
  onSelectChemical?: (item: { chemicalName: string; quantity: number; unit: string; location: string; inStock: boolean }) => void;
  onRequestClick?: (chemicalName: string, unit: string) => void;
}

export const SearchAutosuggest: React.FC<Props> = ({ onSelectChemical, onRequestClick }) => {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<{ library: ChemicalItem[]; stock: CurrentStockItem[] }>({
    library: [],
    stock: []
  });
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!query.trim()) {
      setSuggestions({ library: [], stock: [] });
      setIsOpen(false);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.searchChemicals(query);
        setSuggestions(res);
        setIsOpen(true);
      } catch (err) {
        console.error('Search error:', err);
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query]);

  const combinedItems = React.useMemo(() => {
    const map = new Map<string, {
      name: string;
      category?: string;
      quantity: number;
      unit: string;
      location: string;
      expiryDate?: string;
      hazardClass?: string;
      inStock: boolean;
      casNumber?: string;
      chemicalFormula?: string;
    }>();

    // First map actual in-stock items
    suggestions.stock.forEach(s => {
      const hasStock = typeof s.quantity === 'number' && s.quantity > 0;
      map.set(s.chemicalName.toLowerCase(), {
        name: s.chemicalName,
        quantity: s.quantity,
        unit: s.unit || 'L',
        location: s.location || 'Main Chemical Store',
        expiryDate: s.expiryDate,
        inStock: hasStock,
        casNumber: s.casNumber,
        chemicalFormula: s.chemicalFormula
      });
    });

    // Next map library items (registry reference data)
    suggestions.library.forEach(l => {
      const key = l.chemicalName.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          name: l.chemicalName,
          category: l.category,
          quantity: 0,
          unit: 'L',
          location: 'Not in stock',
          expiryDate: undefined,
          hazardClass: l.hazardClass,
          inStock: false,
          casNumber: l.casNumber,
          chemicalFormula: l.chemicalFormula
        });
      } else {
        const existing = map.get(key)!;
        existing.category = l.category;
        existing.hazardClass = l.hazardClass;
        if (!existing.casNumber) existing.casNumber = l.casNumber;
        if (!existing.chemicalFormula) existing.chemicalFormula = l.chemicalFormula;
      }
    });

    return Array.from(map.values());
  }, [suggestions]);

  return (
    <div className="relative w-full max-w-2xl mx-auto" ref={dropdownRef}>
      <div className="relative flex items-center">
        <Search className="absolute left-4 w-5 h-5 text-[#33691E] pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => query.trim() && setIsOpen(true)}
          placeholder={t.searchPlaceholder}
          className="w-full pl-11 pr-10 py-3 bg-white border-2 border-[#aed581] focus:border-[#33691E] focus:ring-4 focus:ring-[#DCEDC8]/50 rounded-xl text-slate-800 placeholder-slate-400 font-medium text-sm sm:text-base shadow-xs transition-all outline-none"
        />
        {loading && (
          <div className="absolute right-3.5 w-5 h-5 border-2 border-[#33691E] border-t-transparent rounded-full animate-spin"></div>
        )}
      </div>

      {/* Auto-suggest Dropdown */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl shadow-2xl border border-[#aed581] overflow-hidden z-50 max-h-96 overflow-y-auto">
          <div className="bg-[#F1F8E9] px-4 py-2 border-b border-[#aed581] flex justify-between items-center text-xs font-semibold text-[#1B3012]">
            <span>Chemical Inventory & Registry ({combinedItems.length})</span>
            <span className="text-[11px] text-[#2E4620]">Live Stock Status</span>
          </div>

          {combinedItems.length === 0 ? (
            <div className="p-6 text-center text-slate-500">
              <Package className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-medium">No matching chemicals found in master registry or stock.</p>
              <p className="text-xs text-slate-400 mt-1">
                Chemical requisitions require active lab inventory.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {combinedItems.map((item, idx) => {
                const isLow = item.inStock && item.quantity <= 10;
                return (
                  <li
                    key={idx}
                    className={`p-3.5 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      item.inStock ? 'hover:bg-[#F1F8E9] cursor-pointer' : 'bg-slate-50/70 hover:bg-slate-100/70'
                    }`}
                    onClick={() => {
                      if (item.inStock) {
                        setIsOpen(false);
                        onSelectChemical?.({
                          chemicalName: item.name,
                          quantity: item.quantity,
                          unit: item.unit,
                          location: item.location,
                          inStock: item.inStock
                        });
                      }
                    }}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <FlaskConical className={`w-4 h-4 shrink-0 ${item.inStock ? 'text-[#33691E]' : 'text-slate-400'}`} />
                        <span className="font-bold text-slate-900 text-sm">{item.name}</span>
                        {item.chemicalFormula && (
                          <span className="text-[10px] font-mono font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                            {item.chemicalFormula}
                          </span>
                        )}
                        {item.category && (
                          <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                            {item.category}
                          </span>
                        )}
                        {item.hazardClass && (
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            item.hazardClass === 'Corrosive' || item.hazardClass === 'Toxic'
                              ? 'bg-rose-100 text-rose-800 border border-rose-200'
                              : item.hazardClass === 'Flammable'
                              ? 'bg-amber-100 text-amber-800 border border-amber-200'
                              : 'bg-[#DCEDC8] text-[#1B3012] border border-[#aed581]'
                          }`}>
                            {item.hazardClass}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-4 text-xs text-slate-500">
                        {item.inStock ? (
                          <>
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-slate-400" /> {t.location}: {item.location}
                            </span>
                            {item.expiryDate && (
                              <span>{t.expiryDate}: <strong className="text-slate-700">{item.expiryDate}</strong></span>
                            )}
                          </>
                        ) : (
                          <span className="text-rose-600 font-medium flex items-center gap-1 text-[11px]">
                            <XCircle className="w-3.5 h-3.5" /> Registry master record (Not in active lab stock)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                      <div className="text-right">
                        <div className="text-xs text-slate-500">{t.availableStock}</div>
                        {item.inStock ? (
                          <div className={`text-sm font-extrabold flex items-center justify-end gap-1 ${
                            isLow ? 'text-amber-600' : 'text-[#1B3012]'
                          }`}>
                            {isLow ? <AlertTriangle className="w-3.5 h-3.5" /> : <CheckCircle className="w-3.5 h-3.5" />}
                            {item.quantity} {item.unit}
                          </div>
                        ) : (
                          <div className="text-xs font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 flex items-center gap-1">
                            <Ban className="w-3 h-3" /> Not in Stock
                          </div>
                        )}
                      </div>

                      {onRequestClick && item.inStock ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsOpen(false);
                            onRequestClick(item.name, item.unit);
                          }}
                          className="px-2.5 py-1 bg-[#2E4620] hover:bg-[#1B3012] text-white rounded text-xs font-bold transition-colors shadow-xs"
                        >
                          {t.quickRequisition}
                        </button>
                      ) : (
                        <button
                          disabled
                          title="Chemical must be in inventory stock to submit a requisition"
                          className="px-2.5 py-1 bg-slate-100 text-slate-400 rounded text-xs font-bold border border-slate-200 cursor-not-allowed"
                        >
                          Unavailable
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
