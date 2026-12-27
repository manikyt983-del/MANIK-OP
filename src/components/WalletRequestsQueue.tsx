import { useState } from 'react';
import { Check, X, Copy, CheckCircle2, XCircle, Clock, Loader2 } from 'lucide-react';
import { WalletRequestItem } from '../types';

interface WalletRequestsQueueProps {
  requests: WalletRequestItem[];
  loading: boolean;
  onReview: (
    req: WalletRequestItem,
    decision: 'approved' | 'rejected',
    note: string
  ) => Promise<void>;
  onToast: (text: string, tone?: 'success' | 'error') => void;
}

export function WalletRequestsQueue({
  requests,
  loading,
  onReview,
  onToast,
}: WalletRequestsQueueProps) {
  const [filter, setFilter] = useState<'pending' | 'all' | 'approved' | 'rejected'>('pending');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visible = requests.filter((r) => filter === 'all' || r.status === filter);

  async function copyDestination(req: WalletRequestItem) {
    try {
      await navigator.clipboard.writeText(req.accountValue);
      setCopiedId(req.id);
      onToast(`Copied ${req.methodType} ID`);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      onToast('Copy failed.', 'error');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#14161A] border border-white/[0.08]">
          {(['pending', 'approved', 'rejected', 'all'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilter(status)}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold capitalize transition-colors ${
                filter === status
                  ? 'bg-[#F97316] text-[#0B0C0E]'
                  : 'text-[#9AA1AC] hover:text-[#F5F6F8]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
        <p className="text-xs text-[#9AA1AC] font-mono-num">
          {visible.length} {filter === 'all' ? 'total' : filter}
        </p>
      </div>

      <div className="bg-[#14161A] border border-white/[0.08] rounded-2xl divide-y divide-white/[0.06]">
        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-sm text-[#9AA1AC]">
            <Loader2 className="w-4 h-4 animate-spin text-[#F97316]" />
            Loading wallet requests...
          </div>
        ) : visible.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#9AA1AC]">
            No {filter === 'all' ? '' : `${filter} `}deposit or withdrawal requests right now.
          </div>
        ) : (
          visible.map((req) => (
            <div key={req.id} className="p-4 sm:p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="font-display text-xl font-bold text-[#F5F6F8] capitalize">
                      {req.type} · {req.ign}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-medium ${
                        req.status === 'approved'
                          ? 'text-emerald-400'
                          : req.status === 'rejected'
                            ? 'text-rose-400'
                            : 'text-[#FB923C]'
                      }`}
                    >
                      {req.status === 'approved' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : req.status === 'rejected' ? (
                        <XCircle className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      {req.status}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9AA1AC]">
                    <span className="font-semibold text-[#D1D5DB]">{req.methodType}</span>
                    <span aria-hidden="true">·</span>
                    <span>{req.accountHolder}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num text-[#E5E7EB]">{req.accountValue}</span>
                    <button
                      type="button"
                      onClick={() => copyDestination(req)}
                      aria-label="Copy account details"
                      className="inline-flex items-center text-[#9AA1AC] hover:text-[#F97316]"
                    >
                      {copiedId === req.id ? (
                        <Check className="w-3.5 h-3.5 text-[#F97316]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    {req.referenceId && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">Ref {req.referenceId}</span>
                      </>
                    )}
                  </div>
                </div>

                <p
                  className={`font-mono-num text-xl font-semibold shrink-0 ${
                    req.type === 'deposit' ? 'text-emerald-400' : 'text-[#F5F6F8]'
                  }`}
                >
                  {req.type === 'deposit' ? '+' : '-'}₹{req.amount.toLocaleString('en-IN')}
                </p>
              </div>

              {req.status === 'pending' ? (
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-2 border-t border-white/[0.06]">
                  <input
                    type="text"
                    value={notes[req.id] || ''}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [req.id]: e.target.value }))}
                    placeholder="Optional organizer note (e.g. Paid via UPI)"
                    maxLength={200}
                    className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#0B0C0E] border border-white/10 text-xs text-[#F5F6F8] placeholder:text-[#6B7280] focus:outline-none focus-visible:border-[#F97316]"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={async () => {
                        setBusyId(req.id);
                        try {
                          await onReview(req, 'approved', notes[req.id] || '');
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="min-h-[40px] px-4 rounded-xl bg-[#F97316] hover:bg-[#FB923C] disabled:opacity-60 text-[#0B0C0E] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      {busyId === req.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={async () => {
                        setBusyId(req.id);
                        try {
                          await onReview(req, 'rejected', notes[req.id] || '');
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="min-h-[40px] px-4 rounded-xl bg-[#1C1F25] hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/40 text-xs font-semibold text-[#D1D5DB] hover:text-rose-200 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              ) : (
                req.adminNote && (
                  <p className="text-xs text-[#9AA1AC] pt-1">Note: {req.adminNote}</p>
                )
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
