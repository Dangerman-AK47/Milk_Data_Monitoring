import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { EnableStatus, Farmer, FarmerInput } from '../types/farmer';

interface FarmerFormModalProps {
  isOpen: boolean;
  editingFarmer: Farmer | null;
  stations: string[];
  onClose: () => void;
  onSubmit: (input: FarmerInput) => Promise<void>;
}

export function FarmerFormModal({
  isOpen,
  editingFarmer,
  stations,
  onClose,
  onSubmit,
}: FarmerFormModalProps) {
  const [stationId, setStationId] = useState('');
  const [farmerCode, setFarmerCode] = useState('');
  const [farmerName, setFarmerName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [enable, setEnable] = useState<EnableStatus>('Yes');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingFarmer) {
      setStationId(editingFarmer.stationId);
      setFarmerCode(editingFarmer.farmerCode);
      setFarmerName(editingFarmer.farmerName);
      setMobileNumber(editingFarmer.mobileNumber);
      setEnable(editingFarmer.enable);
    } else {
      setStationId(stations[0] ?? '');
      setFarmerCode('');
      setFarmerName('');
      setMobileNumber('');
      setEnable('Yes');
    }
  }, [isOpen, editingFarmer, stations]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({
        stationId: stationId.trim(),
        farmerCode: farmerCode.trim(),
        farmerName: farmerName.trim(),
        mobileNumber: mobileNumber.trim(),
        enable,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save farmer record');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {editingFarmer ? 'Edit Farmer Record' : 'Create Farmer Record'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {editingFarmer ? `Updating farmer #${editingFarmer.id}` : 'Add a new farmer to the master directory'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5 text-sm">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="farmer-station-id" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Station ID <span className="text-rose-500">*</span>
            </label>
            <input
              id="farmer-station-id"
              list="station-id-suggestions"
              type="text"
              required
              maxLength={40}
              value={stationId}
              onChange={(e) => setStationId(e.target.value)}
              placeholder="e.g. STATION_001"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-sm text-slate-900 outline-none transition hover:border-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-600"
            />
            <datalist id="station-id-suggestions">
              {stations.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="farmer-code" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Farmer Code <span className="text-rose-500">*</span>
              </label>
              <input
                id="farmer-code"
                type="text"
                required
                maxLength={20}
                value={farmerCode}
                onChange={(e) => setFarmerCode(e.target.value)}
                placeholder="e.g. 1100"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-sm text-slate-900 outline-none transition hover:border-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-600"
              />
            </div>

            <div>
              <label htmlFor="farmer-enable" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Enable
              </label>
              <select
                id="farmer-enable"
                value={enable}
                onChange={(e) => setEnable(e.target.value as EnableStatus)}
                className="w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition hover:border-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-600"
              >
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="farmer-name" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Farmer Name <span className="text-rose-500">*</span>
            </label>
            <input
              id="farmer-name"
              type="text"
              required
              maxLength={100}
              value={farmerName}
              onChange={(e) => setFarmerName(e.target.value)}
              placeholder="e.g. Ramesh Patel"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition hover:border-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-600"
            />
          </div>

          <div>
            <label htmlFor="farmer-mobile" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Mobile Number
            </label>
            <input
              id="farmer-mobile"
              type="tel"
              maxLength={20}
              value={mobileNumber}
              onChange={(e) => setMobileNumber(e.target.value)}
              placeholder="e.g. 9876543210"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-sm text-slate-900 outline-none transition hover:border-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-600"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-all duration-150 hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-sm disabled:opacity-60 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              {submitting ? 'Saving...' : editingFarmer ? 'Save Changes' : 'Create Farmer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
