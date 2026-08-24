import React, { useState, useEffect, useRef } from 'react';
import { ChemicalItem } from '../types';
import { api } from '../services/api';
import { Search, Loader2, Sparkles, AlertTriangle, Check, FlaskConical, Atom } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface ChemicalLibraryAutocompleteProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  onSelectChemical?: (chemical: ChemicalItem) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  required?: boolean;
  autoFocus?: boolean;
  label?: string;
  showBadgeIndicator?: boolean;
}

export const ChemicalLibraryAutocomplete: React.FC<ChemicalLibraryAutocompleteProps> = ({
  id = 'chemical-library-autocomplete',
  value,
  onChange,
  onSelectChemical,
  placeholder,
  className = '',
  disabled = false,
  required = false,
  autoFocus = false,
  label,
  showBadgeIndicator = true
}) => {
  const { language } = useLanguage();
  const [suggestions, setSuggestions] = useState<ChemicalItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [selectedFromLib, setSelectedFromLib] = useState<ChemicalItem | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced search on value changes (300ms)
  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    const trimmed = value.trim();
    if (!trimmed || trimmed.length < 1) {
      setSuggestions([]);
      setIsLoading(false);
      return;
    }

    // Only fetch if open or user is actively typing
    timerRef.current = setTimeout(async () => {
      setIsLoading(true);
      try {
        const res = await api.searchLibrary(trimmed);
        if (res && Array.isArray(res.chemicals)) {
          setSuggestions(res.chemicals.slice(0, 10));
        } else {
          setSuggestions([]);
        }
      } catch (err) {
        console.error('Failed to search chemical library:', err);
        setSuggestions([]);
      } finally {
        setIsLoading(false);
      }
    }, 300);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [value]);

  const handleSelect = (chem: ChemicalItem) => {
    onChange(chem.chemicalName);
    setSelectedFromLib(chem);
    setIsOpen(false);
    setSuggestions([]);
    if (onSelectChemical) {
      onSelectChemical(chem);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || suggestions.length === 0) {
      if (e.key === 'ArrowDown' && suggestions.length > 0) {
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex(prev => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex(prev => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex >= 0 && highlightedIndex < suggestions.length) {
        handleSelect(suggestions[highlightedIndex]);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const getHazardBadgeClass = (hazard?: string) => {
    const h = (hazard || '').toLowerCase();
    if (h.includes('corrosive') || h.includes('toxic') || h.includes('poison')) {
      return 'bg-red-50 text-red-700 border-red-200';
    }
    if (h.includes('flammable') || h.includes('oxidizer')) {
      return 'bg-amber-50 text-amber-700 border-amber-200';
    }
    if (h.includes('gas')) {
      return 'bg-purple-50 text-purple-700 border-purple-200';
    }
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  };

  const getStateColor = (state?: string) => {
    const s = (state || '').toLowerCase();
    if (s === 'liquid') return 'text-sky-600 bg-sky-50';
    if (s === 'gas') return 'text-purple-600 bg-purple-50';
    if (s === 'powder') return 'text-amber-600 bg-amber-50';
    return 'text-slate-600 bg-slate-100';
  };

  return (
    <div id={`${id}-wrapper`} ref={containerRef} className={`relative ${className}`}>
      {label && (
        <div className="flex items-center justify-between mb-1.5">
          <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
            {label} {required && <span className="text-red-500">*</span>}
          </label>
          {showBadgeIndicator && selectedFromLib && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
              <Sparkles className="w-3 h-3 text-emerald-600" />
              {language === 'am' ? 'ከዋና ቤተ-መጽሐፍት የተገናኘ' : 'Linked to Master Library'}
            </span>
          )}
        </div>
      )}

      <div className="relative">
        <input
          id={id}
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setSelectedFromLib(null);
            setIsOpen(true);
            setHighlightedIndex(-1);
          }}
          onFocus={() => {
            if (value.trim().length > 0) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder || (language === 'am' ? 'የኬሚካል ስም ወይም CAS ቁጥር ፈልግ...' : 'Search chemical name, formula or CAS #...')}
          disabled={disabled}
          required={required}
          autoFocus={autoFocus}
          autoComplete="off"
          className="w-full pl-9 pr-8 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent transition-all shadow-sm"
        />

        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
          <Search className="w-4 h-4" />
        </div>

        <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin text-slate-500" />
          ) : selectedFromLib ? (
            <Check className="w-4 h-4 text-emerald-600" />
          ) : null}
        </div>
      </div>

      {/* Auto-Suggestion Dropdown */}
      {isOpen && (suggestions.length > 0 || (isLoading && value.trim().length > 1)) && (
        <div
          id={`${id}-suggestions-menu`}
          className="absolute z-50 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden max-h-80 overflow-y-auto divide-y divide-slate-100 animate-in fade-in slide-in-from-top-1 duration-150"
        >
          <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-medium">
            <span className="flex items-center gap-1.5">
              <FlaskConical className="w-3.5 h-3.5 text-slate-600" />
              {language === 'am' ? 'የተረጋገጡ የቤተ-መጽሐፍት ኬሚካሎች' : 'Chemical Library Reference (Master Data)'}
            </span>
            <span className="text-[10px] text-slate-400">
              {suggestions.length} {language === 'am' ? 'ተገኝቷል' : 'results'}
            </span>
          </div>

          {suggestions.map((item, idx) => {
            const isHighlighted = idx === highlightedIndex;
            return (
              <div
                key={item.id || idx}
                id={`${id}-item-${idx}`}
                onClick={() => handleSelect(item)}
                onMouseEnter={() => setHighlightedIndex(idx)}
                className={`px-3.5 py-2.5 cursor-pointer transition-colors ${
                  isHighlighted ? 'bg-slate-50' : 'hover:bg-slate-50/70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-slate-900 text-sm">
                        {item.chemicalName}
                      </span>
                      {item.chemicalFormula && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[11px] font-mono font-medium bg-slate-100 text-slate-700 border border-slate-200">
                          <Atom className="w-3 h-3 text-slate-500" />
                          {item.chemicalFormula}
                        </span>
                      )}
                      {item.casNumber && (
                        <span className="inline-flex items-center text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                          CAS: {item.casNumber}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 mt-1 text-xs text-slate-500 flex-wrap">
                      <span className="font-medium text-slate-700">
                        {item.category}
                        {item.subcategory && ` • ${item.subcategory}`}
                      </span>

                      {item.state && (
                        <span className={`px-1.5 py-0.2 text-[10px] font-medium rounded ${getStateColor(item.state)}`}>
                          {item.state.toUpperCase()}
                        </span>
                      )}

                      {item.molecularWeight && (
                        <span className="text-slate-400 text-[11px]">
                          MW: {item.molecularWeight} g/mol
                        </span>
                      )}
                    </div>

                    {item.intendedUse && (
                      <p className="mt-1 text-[11px] text-slate-500 line-clamp-1 italic">
                        🎯 {item.intendedUse}
                      </p>
                    )}
                  </div>

                  {item.hazardClass && (
                    <span className={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${getHazardBadgeClass(item.hazardClass)}`}>
                      {item.hazardClass}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
