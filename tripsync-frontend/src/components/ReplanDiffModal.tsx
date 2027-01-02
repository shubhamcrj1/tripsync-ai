import { ArrowRight, CheckCircle2, Lock, MinusCircle, PlusCircle, Sparkles, X } from 'lucide-react';
import type { ReplanPreview } from '../types';

interface Props {
  preview: ReplanPreview;
  title: string;
  committing: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ReplanDiffModal({ preview, title, committing, onConfirm, onCancel }: Props) {
  const deltaPositive = preview.budgetDeltaInr > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              AI Re-Plan Diff Preview
            </div>
            <h3 className="text-lg font-bold text-slate-900">{title}</h3>
            <p className="text-xs text-slate-500">{preview.reason}</p>
          </div>
          <button
            onClick={onCancel}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[65vh] overflow-y-auto">
          {/* Summary delta strip */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-slate-50 p-3.5 border border-slate-200/70">
              <div className="text-[11px] font-medium text-slate-500">Current Est.</div>
              <div className="text-base font-bold text-slate-900 mt-0.5">
                ₹{Math.round(preview.currentCostInr).toLocaleString()}
              </div>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3.5 border border-slate-200/70">
              <div className="text-[11px] font-medium text-slate-500">Proposed Est.</div>
              <div className="text-base font-bold text-slate-900 mt-0.5 flex items-center gap-1.5">
                ₹{Math.round(preview.proposedCostInr).toLocaleString()}
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
              </div>
            </div>
            <div
              className={`rounded-2xl p-3.5 border ${
                deltaPositive
                  ? 'bg-amber-50/70 border-amber-200/80 text-amber-800'
                  : 'bg-teal-50/70 border-teal-200/80 text-teal-800'
              }`}
            >
              <div className="text-[11px] font-medium opacity-80">Budget Delta</div>
              <div className="text-base font-bold mt-0.5">
                {deltaPositive ? '+' : ''}₹{Math.round(preview.budgetDeltaInr).toLocaleString()}
              </div>
            </div>
          </div>

          {preview.proposedStays && preview.proposedStays.length > 0 && (
            <div className="rounded-2xl bg-indigo-50/60 border border-indigo-200/70 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-indigo-900">
                <span>Hotel Stays Breakdown ({preview.proposedStays.length} nights)</span>
                <span>
                  ₹{Math.round(preview.currentStayCostInr || 0).toLocaleString()} → ₹
                  {Math.round(preview.proposedStayCostInr || 0).toLocaleString()}
                </span>
              </div>
              <div className="grid sm:grid-cols-2 gap-1.5">
                {preview.proposedStays.map((s, idx) => (
                  <div
                    key={idx}
                    className="px-2.5 py-1.5 rounded-xl bg-white/90 border border-indigo-100 text-[11px] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 truncate">
                      <span className="font-semibold text-slate-900">N{s.dayNumber}: {s.hotelName}</span>
                      <span className="text-slate-500"> · {s.hubName}</span>
                    </div>
                    <span className="font-bold text-indigo-700 shrink-0">
                      ₹{Math.round(s.nightlyRateInr).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {preview.keptLockedCount > 0 && (
            <div className="flex items-center gap-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 rounded-xl">
              <Lock className="w-3.5 h-3.5 text-teal-600 shrink-0" />
              <span>
                <strong>{preview.keptLockedCount} locked stop(s)</strong> will remain untouched in your itinerary.
              </span>
            </div>
          )}

          {/* Side-by-side diff */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700">
                <MinusCircle className="w-3.5 h-3.5" />
                Replacing ({preview.removedItems.length})
              </div>
              <div className="space-y-1.5">
                {preview.removedItems.length === 0 ? (
                  <div className="text-xs text-slate-400 italic py-3 px-3 rounded-xl bg-slate-50">
                    No unlocked stops to replace.
                  </div>
                ) : (
                  preview.removedItems.map((it, idx) => (
                    <div
                      key={idx}
                      className="px-3 py-2 rounded-xl bg-rose-50/50 border border-rose-200/60 text-xs"
                    >
                      <div className="font-medium text-slate-800 line-through decoration-rose-400/80">
                        {it.title}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Day {it.dayNumber} · {it.timeSlot} · ₹{Math.round(it.estimatedCostInr).toLocaleString()}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-700">
                <PlusCircle className="w-3.5 h-3.5" />
                Adding ({preview.addedItems.length})
              </div>
              <div className="space-y-1.5">
                {preview.addedItems.map((it, idx) => (
                  <div
                    key={idx}
                    className="px-3 py-2 rounded-xl bg-teal-50/50 border border-teal-200/60 text-xs"
                  >
                    <div className="font-semibold text-slate-900">{it.title}</div>
                    <div className="text-[11px] text-teal-800/80 mt-0.5">
                      Day {it.dayNumber} · {it.timeSlot} · ₹{Math.round(it.estimatedCostInr).toLocaleString()} ·{' '}
                      {it.indoor ? 'Indoor' : 'Outdoor'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-100 flex items-center justify-end gap-2.5">
          <button
            onClick={onCancel}
            disabled={committing}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={committing}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-sm transition cursor-pointer disabled:opacity-60"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {committing ? 'Applying changes...' : 'Apply Re-Plan'}
          </button>
        </div>
      </div>
    </div>
  );
}
