import { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import type { MilkRecord } from '../types/record';

interface RecordDetailModalProps {
  record: MilkRecord | null;
  onClose: () => void;
}

export function RecordDetailModal({ record, onClose }: RecordDetailModalProps) {
  const [copied, setCopied] = useState(false);

  if (!record) return null;

  const entries: Array<{ label: string; value: string }> = [
    { label: 'SRNO', value: String(record.SRNO) },
    { label: 'IDNO', value: String(record.IDNO) },
    { label: 'TIME', value: record.TIME },
    { label: 'SHIFT', value: record.SHIFT === 'M' ? 'M (Morning)' : 'E (Evening)' },
    { label: 'Animal', value: record.Animal },
    { label: 'RecordType', value: String(record.RecordType) },
    { label: 'FatVal', value: record.FatVal.toFixed(2) },
    { label: 'FEntry', value: record.FEntry === 'A' ? 'A (Auto)' : 'M (Manual)' },
    { label: 'SnfVal', value: record.SnfVal.toFixed(2) },
    { label: 'ClrVal', value: record.ClrVal.toFixed(2) },
    { label: 'Water', value: String(record.Water) },
    { label: 'Ltr', value: record.Ltr.toFixed(2) },
    { label: 'Rate', value: record.Rate.toFixed(2) },
    { label: 'Rs', value: record.Rs.toFixed(2) },
    { label: 'Protine', value: record.Protine.toFixed(2) },
    { label: 'Lacto', value: record.Lacto.toFixed(2) },
    { label: 'StationID', value: record.StationID },
  ];

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(record, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Record #{record.id} Details
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Received at {new Date(record.receivedAt).toLocaleString()}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-all duration-150 hover:-translate-y-0.5 hover:border-teal-400 hover:bg-teal-50/50 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:bg-slate-700 dark:hover:text-teal-300"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy JSON'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="Close modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 p-5 sm:grid-cols-3">
          {entries.map((item) => (
            <div
              key={item.label}
              className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 transition-all duration-150 hover:-translate-y-0.5 hover:border-teal-300 hover:bg-white hover:shadow-xs dark:border-slate-800 dark:bg-slate-800/60 dark:hover:border-teal-700 dark:hover:bg-slate-800"
            >
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {item.label}
              </p>
              <p className="font-mono-tabular mt-0.5 truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                {item.value}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
