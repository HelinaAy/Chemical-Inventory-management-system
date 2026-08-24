import React, { useState } from 'react';
import { Upload, FileSpreadsheet, Download, X, AlertCircle, CheckCircle, AlertTriangle, Sparkles } from 'lucide-react';
import { parseExcelOrCSVFile, downloadSampleTemplate } from '../utils/excelUtils';
import { normalizeAndValidateBulkRow } from '../utils/chemicalLogic';
import { mapToStandardSchema } from '../utils/fieldMapping';
import { useLanguage } from '../context/LanguageContext';

interface Props {
  type: 'users' | 'library' | 'stock';
  isOpen?: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const BulkUploadModal: React.FC<Props> = ({
  type,
  isOpen = true,
  onClose,
  onSuccess
}) => {
  const { t } = useLanguage();
  const [file, setFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<any[]>([]);
  const [validatedData, setValidatedData] = useState<any[]>([]);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [validationWarnings, setValidationWarnings] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploadResult, setUploadResult] = useState<{ success: boolean; message: string; errors?: string[] } | null>(null);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      setFile(selected);
      setUploadResult(null);
      setValidationErrors([]);
      setValidationWarnings([]);
      try {
        const rawRows = await parseExcelOrCSVFile(selected);
        setParsedRows(rawRows);

        if (type === 'library') {
          // Master Chemical Registry mapping & validation
          const allValidated: any[] = [];
          const allErrors: string[] = [];
          const allWarnings: string[] = [];

          rawRows.forEach((row, idx) => {
            const std = mapToStandardSchema(row);
            if (!std.chemical_name) {
              allErrors.push(`Row ${idx + 1}: Missing "chemical_name" (Chemical Name).`);
            } else {
              allValidated.push({
                chemical_name: std.chemical_name,
                cas_number: std.cas_number || '',
                chemical_formula: std.chemical_formula || '',
                molecular_weight: std.molecular_weight ?? '',
                category: std.category,
                subcategory: std.subcategory || '',
                physical_state: std.physical_state,
                hazard_class: std.hazard_class,
                intended_use: std.intended_use || ''
              });
            }
          });

          setValidatedData(allValidated);
          setValidationErrors(allErrors);
          setValidationWarnings(allWarnings);
        } else if (type === 'stock') {
          // Perform auto column mapping & row validation for stock items
          const allValidated: any[] = [];
          const allErrors: string[] = [];
          const allWarnings: string[] = [];

          rawRows.forEach((row, idx) => {
            const { data, errors, warnings } = normalizeAndValidateBulkRow(row, idx);
            allValidated.push(data);
            if (errors.length > 0) allErrors.push(...errors);
            if (warnings.length > 0) allWarnings.push(...warnings);
          });

          setValidatedData(allValidated);
          setValidationErrors(allErrors);
          setValidationWarnings(allWarnings);
        } else {
          // Users upload
          setValidatedData(rawRows);
        }
      } catch (err) {
        console.error('File parsing error:', err);
        setUploadResult({ success: false, message: 'Failed to parse Excel/CSV file format.' });
      }
    }
  };

  const handleUploadSubmit = async () => {
    if (parsedRows.length === 0) return;

    if (validationErrors.length > 0) {
      if (!confirm(`There are ${validationErrors.length} validation errors found in the file. Do you want to proceed importing the valid records?`)) {
        return;
      }
    }

    setLoading(true);
    setUploadResult(null);
    try {
      let endpoint = '/api/chemicals/stock/bulk';
      if (type === 'library') endpoint = '/api/chemicals/library/bulk';
      if (type === 'users') endpoint = '/api/users/bulk';

      const token = localStorage.getItem('cims_auth_token');
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(type === 'users' ? { users: validatedData } : { items: validatedData })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Bulk upload failed on server.');
      }

      setUploadResult({
        success: true,
        message: type === 'users' 
          ? `Successfully processed ${data.createdCount || validatedData.length} user accounts.`
          : `Successfully imported / updated ${data.inserted || data.updated || validatedData.length} chemical items.`
      });

      setTimeout(() => {
        onSuccess();
      }, 1200);
    } catch (err: any) {
      setUploadResult({ success: false, message: err.message || 'Bulk upload failed.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-[#aed581] max-w-3xl w-full overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-[#1B3012] text-[#F1F8E9] px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[#2E4620] rounded-xl border border-[#aed581]">
              <FileSpreadsheet className="w-5 h-5 text-[#aed581]" />
            </div>
            <div>
              <h3 className="font-extrabold text-base">{t.bulkUploadTitle}</h3>
              <p className="text-xs text-[#DCEDC8]">{t.bulkUploadSubtitle}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-[#2E4620] rounded-lg text-[#DCEDC8] hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          {/* Template Download Banner */}
          <div className="p-3.5 bg-[#F1F8E9] border border-[#aed581] rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#33691E] shrink-0" />
              <div>
                <span className="text-xs font-bold text-[#1B3012] block">
                  {t.autoMappingActive}
                </span>
                <span className="text-[11px] text-[#2E4620]">
                  {t.autoMappingDesc}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => downloadSampleTemplate(type)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#2E4620] hover:bg-[#1B3012] text-white rounded-lg text-xs font-bold shadow-xs transition-colors shrink-0"
            >
              <Download className="w-3.5 h-3.5" /> {t.downloadTemplate}
            </button>
          </div>

          {/* Result Alert */}
          {uploadResult && (
            <div className={`p-4 rounded-xl text-xs flex items-start gap-3 ${
              uploadResult.success ? 'bg-[#F1F8E9] border border-[#aed581] text-[#1B3012]' : 'bg-rose-50 border border-rose-200 text-rose-800'
            }`}>
              {uploadResult.success ? <CheckCircle className="w-5 h-5 text-[#33691E] shrink-0 mt-0.5" /> : <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />}
              <div className="space-y-1">
                <p className="font-bold">{uploadResult.message}</p>
                {uploadResult.errors && uploadResult.errors.length > 0 && (
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                    {uploadResult.errors.slice(0, 5).map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* File Select Area */}
          <div className="border-2 border-dashed border-[#aed581] hover:border-[#33691E] rounded-2xl p-6 text-center bg-[#F1F8E9]/40 hover:bg-[#F1F8E9] transition-colors cursor-pointer relative">
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            <Upload className="w-10 h-10 text-[#33691E] mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-800">
              {file ? file.name : t.dropFileText}
            </p>
            <p className="text-xs text-slate-500 mt-1">Supports Excel (.xlsx, .xls) and CSV</p>
          </div>

          {/* Validation Warnings/Errors */}
          {validationErrors.length > 0 && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-rose-900">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{t.validationErrors} ({validationErrors.length})</span>
              </div>
              <ul className="list-disc pl-5 text-[11px] text-rose-800 space-y-0.5 max-h-28 overflow-y-auto">
                {validationErrors.slice(0, 6).map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
                {validationErrors.length > 6 && (
                  <li className="font-semibold italic">...and {validationErrors.length - 6} more rows</li>
                )}
              </ul>
            </div>
          )}

          {validationWarnings.length > 0 && validationErrors.length === 0 && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Auto-Mapping & Normalization Notices ({validationWarnings.length})</span>
              </div>
              <ul className="list-disc pl-5 text-[11px] text-amber-800 space-y-0.5 max-h-20 overflow-y-auto">
                {validationWarnings.slice(0, 3).map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Data Preview */}
          {validatedData.length > 0 && (
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  {t.recordsFound}: {validatedData.length}
                </span>
                <span className="text-xs text-[#33691E] font-bold">{t.readyForImport}</span>
              </div>
              <div className="border border-slate-200 rounded-xl overflow-hidden max-h-48 overflow-y-auto text-xs">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-100 text-slate-700 font-bold sticky top-0">
                    <tr>
                      {Object.keys(validatedData[0] || {}).map((col, idx) => (
                        <th key={idx} className="p-2 border-b border-slate-200 capitalize">{col.replace('_', ' ')}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white font-mono text-[11px]">
                    {validatedData.slice(0, 5).map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-slate-50">
                        {Object.values(row).map((val: any, cIdx) => (
                          <td key={cIdx} className="p-2 text-slate-800 truncate max-w-[150px]">{String(val)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {validatedData.length > 5 && (
                <p className="text-[11px] text-slate-400 mt-1 text-right">
                  Showing first 5 of {validatedData.length} records...
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 border-t border-slate-200 px-6 py-3 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-colors"
          >
            {t.close}
          </button>
          <button
            type="button"
            disabled={loading || validatedData.length === 0}
            onClick={handleUploadSubmit}
            className="px-5 py-2 bg-[#2E4620] hover:bg-[#1B3012] disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
          >
            {loading ? t.processingUpload : `${t.importRecords} (${validatedData.length})`}
          </button>
        </div>
      </div>
    </div>
  );
};
