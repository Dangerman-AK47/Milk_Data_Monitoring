import { useRef, useState } from 'react';
import { Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import type { BulkImportSummary, FarmerInput } from '../types/farmer';
import { downloadFarmersTemplateCsv, parseFarmerImportFile } from '../utils/farmerImportParser';

interface FarmerImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (items: FarmerInput[]) => Promise<BulkImportSummary>;
}

export function FarmerImportModal({ isOpen, onClose, onImport }: FarmerImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string>('');
  const [parsedRows, setParsedRows] = useState<FarmerInput[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  if (!isOpen) return null;

  const resetAndClose = () => {
    setFileName('');
    setParsedRows([]);
    setError(null);
    onClose();
  };

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setFileName(file.name);
    try {
      const items = await parseFarmerImportFile(file);
      setParsedRows(items);
    } catch (err) {
      setParsedRows([]);
      setError(err instanceof Error ? err.message : 'Unable to parse file');
    }
  };

  const handleConfirmImport = async () => {
    if (parsedRows.length === 0) return;
    setError(null);
    setImporting(true);
    try {
      await onImport(parsedRows);
      resetAndClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import farmer records');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
      onClick={resetAndClose}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Import Farmer Records
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Upload a CSV or JSON file containing Station ID, Farmer Code, Farmer Name, Mobile Number, and Enable.
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close import modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-sm">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* Dropzone / File Picker */}
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void handleFileChange(e.dataTransfer.files?.[0]);
            }}
            className="group cursor-pointer rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 text-center transition-all duration-150 hover:border-teal-500 hover:bg-teal-50/40 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-teal-500 dark:hover:bg-teal-950/20"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json,.txt"
              className="hidden"
              onChange={(e) => void handleFileChange(e.target.files?.[0])}
            />
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-white text-teal-600 shadow-xs transition-transform duration-150 group-hover:scale-110 dark:bg-slate-800 dark:text-teal-400">
              <Upload className="h-5 w-5" />
            </div>
            <p className="mt-2.5 text-sm font-medium text-slate-800 dark:text-slate-100">
              {fileName ? `Selected: ${fileName}` : 'Click to choose a CSV / JSON file or drag & drop here'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Columns: <span className="font-mono-tabular">Station ID, Farmer Code, Farmer Name, Mobile Number, Enable</span>
            </p>
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={downloadFarmersTemplateCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-all duration-150 hover:-translate-y-0.5 hover:border-teal-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download Sample CSV Template</span>
            </button>

            {parsedRows.length > 0 && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <FileSpreadsheet className="h-4 w-4" />
                <span>{parsedRows.length} rows ready to import</span>
              </span>
            )}
          </div>

          {/* Preview */}
          {parsedRows.length > 0 && (
            <div className="max-h-48 overflow-auto rounded-lg border border-slate-200 dark:border-slate-700">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-slate-100 text-[11px] font-semibold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <tr>
                    <th className="px-3 py-2">Station ID</th>
                    <th className="px-3 py-2">Farmer Code</th>
                    <th className="px-3 py-2">Farmer Name</th>
                    <th className="px-3 py-2">Mobile</th>
                    <th className="px-3 py-2">Enable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {parsedRows.slice(0, 6).map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="px-3 py-1.5 font-mono-tabular">{row.stationId}</td>
                      <td className="px-3 py-1.5 font-mono-tabular">{row.farmerCode}</td>
                      <td className="px-3 py-1.5">{row.farmerName}</td>
                      <td className="px-3 py-1.5 font-mono-tabular">{row.mobileNumber || '—'}</td>
                      <td className="px-3 py-1.5">{row.enable}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {parsedRows.length > 6 && (
                <p className="border-t border-slate-100 bg-slate-50 px-3 py-1.5 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                  + {parsedRows.length - 6} more rows...
                </p>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
            <button
              type="button"
              onClick={resetAndClose}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-all duration-150 hover:-translate-y-0.5 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={parsedRows.length === 0 || importing}
              onClick={() => void handleConfirmImport()}
              className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:bg-rose-700 hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
            >
              {importing ? 'Importing...' : `Import ${parsedRows.length > 0 ? parsedRows.length : ''} Records`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
