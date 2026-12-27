import { useEffect, useState, type FormEvent } from 'react';
import {
  Plus,
  Search,
  KeyRound,
  Users,
  Pencil,
  Trash2,
  X,
  Loader2,
  Copy,
  Check,
  Upload,
  Eye,
  EyeOff,
  Share2,
  UserCheck,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatCurrency } from '../lib/validation';
import {
  RoomCredentials,
  TournamentImageKey,
  TournamentItem,
  TournamentMode,
  TournamentRegistrationRow,
  TournamentStatus,
  WalletRequestItem,
} from '../types';
import { WalletRequestsQueue } from './WalletRequestsQueue';

interface ManageViewProps {
  tournaments: TournamentItem[];
  walletRequests: WalletRequestItem[];
  loadingWalletRequests: boolean;
  syncingCatalog: boolean;
  onSyncCatalog: () => void;
  onSaveTournament: (
    id: string,
    payload: Omit<TournamentItem, 'id' | 'rules' | 'prizeBreakdown' | 'persistedInDb'>,
    isNew: boolean
  ) => Promise<void>;
  onDeleteTournament: (tournament: TournamentItem) => Promise<void>;
  onUpdateStatus: (tournament: TournamentItem, status: TournamentStatus) => Promise<void>;
  onSaveRoomCredentials: (
    tournament: TournamentItem,
    creds: RoomCredentials,
    roomReady: boolean
  ) => Promise<void>;
  onReviewWalletRequest: (
    req: WalletRequestItem,
    decision: 'approved' | 'rejected',
    note: string
  ) => Promise<void>;
  onToast: (text: string, tone?: 'success' | 'error') => void;
}

const MODES: TournamentMode[] = ['Battle Royale', 'Clash Squad', 'Lone Wolf', 'Custom Rooms'];
const FORMATS: TournamentItem['format'][] = ['Solo', 'Duo', 'Squad', '1v1', '4v4'];
const STATUSES: TournamentStatus[] = ['upcoming', 'live', 'completed'];
const IMAGE_OPTIONS: { key: TournamentImageKey; label: string }[] = [
  { key: 'hero', label: 'Squad Ridge' },
  { key: 'bermuda', label: 'Bermuda Coast' },
  { key: 'clash', label: 'Warehouse Arena' },
  { key: 'lone_wolf', label: 'Desert Duel' },
];

function slugifyId(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || 'match'}-${suffix}`;
}

export function ManageView({
  tournaments,
  walletRequests,
  loadingWalletRequests,
  syncingCatalog,
  onSyncCatalog,
  onSaveTournament,
  onDeleteTournament,
  onUpdateStatus,
  onSaveRoomCredentials,
  onReviewWalletRequest,
  onToast,
}: ManageViewProps) {
  const [manageSection, setManageSection] = useState<'matches' | 'payouts'>('matches');
  const [statusFilter, setStatusFilter] = useState<'all' | TournamentStatus>('all');
  const [searchText, setSearchText] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const pendingWalletCount = walletRequests.filter((r) => r.status === 'pending').length;

  const [formTarget, setFormTarget] = useState<{ mode: 'create' | 'edit'; item?: TournamentItem } | null>(
    null
  );
  const [roomTarget, setRoomTarget] = useState<TournamentItem | null>(null);
  const [rosterTarget, setRosterTarget] = useState<TournamentItem | null>(null);

  const filtered = tournaments.filter((t) => {
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    if (searchText.trim()) {
      const q = searchText.toLowerCase();
      return t.title.toLowerCase().includes(q) || t.mapName.toLowerCase().includes(q);
    }
    return true;
  });

  const activeCount = tournaments.filter((t) => t.status === 'upcoming' || t.status === 'live').length;
  const totalSlotsFilled = tournaments.reduce((sum, t) => sum + t.registeredCount, 0);
  const roomsSharedCount = tournaments.filter((t) => t.roomReady).length;
  const hasUnpublished = tournaments.some((t) => !t.persistedInDb);

  async function handleConfirmDelete(t: TournamentItem) {
    setDeletingId(t.id);
    try {
      await onDeleteTournament(t);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F6F8]">
            Manage Tournaments
          </h1>
          <p className="text-sm text-[#9AA1AC] mt-1">
            Create match listings, share protected room ID & password details, and review player rosters.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasUnpublished && (
            <button
              type="button"
              disabled={syncingCatalog}
              onClick={onSyncCatalog}
              className="min-h-[44px] px-4 rounded-xl bg-[#14161A] hover:bg-[#1C1F25] border border-white/10 text-xs font-semibold text-[#F5F6F8] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              {syncingCatalog ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4 text-[#F97316]" />
              )}
              Sync Defaults
            </button>
          )}
          <button
            type="button"
            onClick={() => setFormTarget({ mode: 'create' })}
            className="min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#0B0C0E] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            Create Match
          </button>
        </div>
      </div>

      {/* Section Switcher */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#14161A] border border-white/[0.08] self-start w-fit">
        <button
          type="button"
          onClick={() => setManageSection('matches')}
          className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            manageSection === 'matches'
              ? 'bg-[#F97316] text-[#0B0C0E]'
              : 'text-[#9AA1AC] hover:text-[#F5F6F8]'
          }`}
        >
          Match Listings
        </button>
        <button
          type="button"
          onClick={() => setManageSection('payouts')}
          className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            manageSection === 'payouts'
              ? 'bg-[#F97316] text-[#0B0C0E]'
              : 'text-[#9AA1AC] hover:text-[#F5F6F8]'
          }`}
        >
          Wallet Requests{pendingWalletCount > 0 ? ` (${pendingWalletCount})` : ''}
        </button>
      </div>

      {manageSection === 'payouts' ? (
        <WalletRequestsQueue
          requests={walletRequests}
          loading={loadingWalletRequests}
          onReview={onReviewWalletRequest}
          onToast={onToast}
        />
      ) : (
        <>
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Matches', value: tournaments.length },
          { label: 'Active Lobbies', value: activeCount },
          { label: 'Registered Slots', value: totalSlotsFilled },
          { label: 'Rooms Shared', value: roomsSharedCount },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-[#14161A] border border-white/[0.08] rounded-2xl p-4 sm:p-5"
          >
            <p className="text-xs text-[#9AA1AC]">{stat.label}</p>
            <p className="font-mono-num text-2xl font-semibold text-[#F5F6F8] mt-1">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#9AA1AC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search match title or map"
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-[#14161A] border border-white/[0.08] text-sm text-[#F5F6F8] placeholder:text-[#6B7280] focus:outline-none focus-visible:border-[#F97316]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#14161A] border border-white/[0.08] self-start">
          {(['all', 'upcoming', 'live', 'completed'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
                statusFilter === status
                  ? 'bg-[#F97316] text-[#0B0C0E]'
                  : 'text-[#9AA1AC] hover:text-[#F5F6F8]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Listings */}
      <div className="bg-[#14161A] border border-white/[0.08] rounded-2xl divide-y divide-white/[0.06]">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm text-[#9AA1AC]">No matches found.</p>
          </div>
        ) : (
          filtered.map((t) => (
            <div
              key={t.id}
              className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9AA1AC]">
                  <span>{t.mode}</span>
                  <span aria-hidden="true">·</span>
                  <span>{t.mapName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{t.format}</span>
                  <span aria-hidden="true">·</span>
                  <span>{t.startTimeLabel}</span>
                </div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#F5F6F8] truncate">
                  {t.title}
                </h2>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                  <span className="font-mono-num text-[#D1D5DB]">
                    {t.registeredCount}/{t.maxSlots} slots
                  </span>
                  <span className="font-mono-num text-[#D1D5DB]">
                    Prize {formatCurrency(t.prizePool)}
                  </span>
                  <span className="font-mono-num text-[#9AA1AC]">
                    Entry {formatCurrency(t.entryFee)}
                  </span>
                  <span className={t.roomReady ? 'text-[#FB923C] font-medium' : 'text-[#9AA1AC]'}>
                    {t.roomReady
                      ? t.roomId
                        ? `Room ${t.roomId} shared`
                        : 'Room shared'
                      : 'Room locked'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <label className="sr-only" htmlFor={`status-${t.id}`}>
                  Match status for {t.title}
                </label>
                <select
                  id={`status-${t.id}`}
                  value={t.status}
                  onChange={(e) => onUpdateStatus(t, e.target.value as TournamentStatus)}
                  className="min-h-[40px] px-3 rounded-xl bg-[#0B0C0E] border border-white/10 text-xs font-medium text-[#F5F6F8] capitalize focus:outline-none focus-visible:border-[#F97316]"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setRoomTarget(t)}
                  className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    t.roomReady
                      ? 'bg-[#F97316]/15 border-[#F97316]/40 text-[#FB923C]'
                      : 'bg-[#1C1F25] border-white/10 text-[#F5F6F8] hover:bg-[#242830]'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Room
                </button>

                <button
                  type="button"
                  onClick={() => setRosterTarget(t)}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#1C1F25] hover:bg-[#242830] border border-white/10 text-xs font-semibold text-[#F5F6F8] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Users className="w-3.5 h-3.5" />
                  Roster
                </button>

                <button
                  type="button"
                  onClick={() => setFormTarget({ mode: 'edit', item: t })}
                  aria-label={`Edit ${t.title}`}
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-[#1C1F25] hover:bg-[#242830] border border-white/10 text-[#D1D5DB] hover:text-[#F5F6F8] flex items-center justify-center transition-colors"
                >
                  <Pencil className="w-4 h-4" />
                </button>

                {confirmDeleteId === t.id ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={deletingId === t.id}
                      onClick={() => handleConfirmDelete(t)}
                      className="min-h-[40px] px-3 rounded-xl bg-rose-500/20 border border-rose-500/40 text-xs font-semibold text-rose-200 whitespace-nowrap"
                    >
                      {deletingId === t.id ? 'Removing...' : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="min-h-[40px] px-2.5 rounded-xl bg-[#1C1F25] text-xs text-[#9AA1AC]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(t.id)}
                    aria-label={`Delete ${t.title}`}
                    className="min-w-[40px] min-h-[40px] rounded-xl bg-[#1C1F25] hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/30 text-[#9AA1AC] hover:text-rose-300 flex items-center justify-center transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
        </>
      )}

      {/* Create / Edit Match Modal */}
      {formTarget && (
        <MatchFormModal
          initial={formTarget.item}
          onClose={() => setFormTarget(null)}
          onSubmit={async (id, payload, isNew) => {
            await onSaveTournament(id, payload, isNew);
            setFormTarget(null);
          }}
        />
      )}

      {/* Room Credentials Modal */}
      {roomTarget && (
        <RoomCredentialsModal
          tournament={roomTarget}
          onClose={() => setRoomTarget(null)}
          onSave={async (creds, ready) => {
            await onSaveRoomCredentials(roomTarget, creds, ready);
            setRoomTarget(null);
          }}
          onToast={onToast}
        />
      )}

      {/* Roster Modal */}
      {rosterTarget && (
        <RosterModal
          tournament={rosterTarget}
          onClose={() => setRosterTarget(null)}
          onToast={onToast}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Create / Edit Match Modal                                          */
/* ------------------------------------------------------------------ */
function MatchFormModal({
  initial,
  onClose,
  onSubmit,
}: {
  initial?: TournamentItem;
  onClose: () => void;
  onSubmit: (
    id: string,
    payload: Omit<TournamentItem, 'id' | 'rules' | 'prizeBreakdown' | 'persistedInDb'>,
    isNew: boolean
  ) => Promise<void>;
}) {
  const [title, setTitle] = useState(initial?.title || '');
  const [mode, setMode] = useState<TournamentMode>(initial?.mode || 'Battle Royale');
  const [mapName, setMapName] = useState(initial?.mapName || 'Bermuda');
  const [format, setFormat] = useState<TournamentItem['format']>(initial?.format || 'Squad');
  const [startTimeLabel, setStartTimeLabel] = useState(initial?.startTimeLabel || 'Today, 8:00 PM');
  const [status, setStatus] = useState<TournamentStatus>(initial?.status || 'upcoming');
  const [entryFee, setEntryFee] = useState(String(initial?.entryFee ?? 30));
  const [prizePool, setPrizePool] = useState(String(initial?.prizePool ?? 2500));
  const [perKill, setPerKill] = useState(String(initial?.perKill ?? 15));
  const [maxSlots, setMaxSlots] = useState(String(initial?.maxSlots ?? 48));
  const [imageKey, setImageKey] = useState<TournamentImageKey>(initial?.imageKey || 'bermuda');
  const [featured, setFeatured] = useState(Boolean(initial?.featured));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedMap = mapName.trim();
    const trimmedTime = startTimeLabel.trim();

    if (trimmedTitle.length < 3 || trimmedTitle.length > 80) {
      setError('Match title must be between 3 and 80 characters.');
      return;
    }
    if (trimmedMap.length < 2 || trimmedMap.length > 40) {
      setError('Enter a valid map name.');
      return;
    }
    if (trimmedTime.length < 2 || trimmedTime.length > 40) {
      setError('Enter a match start time (e.g. Today, 8:00 PM).');
      return;
    }

    const parsedMax = Math.max(2, Math.min(100, parseInt(maxSlots, 10) || 48));
    const parsedEntry = Math.max(0, Math.min(100000, parseInt(entryFee, 10) || 0));
    const parsedPrize = Math.max(0, Math.min(10000000, parseInt(prizePool, 10) || 0));
    const parsedKill = Math.max(0, Math.min(50000, parseInt(perKill, 10) || 0));
    const currentReg = Math.min(parsedMax, initial?.registeredCount ?? 0);

    setError(null);
    setSaving(true);
    try {
      const targetId = initial?.id || slugifyId(trimmedTitle);
      await onSubmit(
        targetId,
        {
          title: trimmedTitle,
          mode,
          mapName: trimmedMap,
          format,
          entryFee: parsedEntry,
          prizePool: parsedPrize,
          perKill: parsedKill,
          maxSlots: parsedMax,
          registeredCount: currentReg,
          startTimeLabel: trimmedTime,
          status,
          imageKey,
          roomReady: initial?.roomReady ?? false,
          ...(initial?.roomId ? { roomId: initial.roomId } : {}),
          featured,
        },
        !initial
      );
    } finally {
      setSaving(false);
    }
  }

  const fieldCls =
    'w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0B0C0E] border border-white/10 text-sm text-[#F5F6F8] focus:outline-none focus-visible:border-[#F97316]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] bg-[#14161A] border border-white/10 rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-[#F5F6F8]">
            {initial ? 'Edit Match Listing' : 'Create Tournament Match'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[38px] min-h-[38px] rounded-lg hover:bg-white/10 text-[#9AA1AC] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <p className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
              {error}
            </p>
          )}

          <div className="space-y-1.5">
            <label htmlFor="m-title" className="block text-xs font-medium text-[#D1D5DB]">
              Match Title
            </label>
            <input
              id="m-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Sunday Bermuda Clash"
              className={fieldCls}
              maxLength={80}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="m-mode" className="block text-xs font-medium text-[#D1D5DB]">
                Mode
              </label>
              <select
                id="m-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as TournamentMode)}
                className={fieldCls}
              >
                {MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="m-format" className="block text-xs font-medium text-[#D1D5DB]">
                Format
              </label>
              <select
                id="m-format"
                value={format}
                onChange={(e) => setFormat(e.target.value as TournamentItem['format'])}
                className={fieldCls}
              >
                {FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5 col-span-2 sm:col-span-1">
              <label htmlFor="m-status" className="block text-xs font-medium text-[#D1D5DB]">
                Status
              </label>
              <select
                id="m-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TournamentStatus)}
                className={`${fieldCls} capitalize`}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="m-map" className="block text-xs font-medium text-[#D1D5DB]">
                Map Name
              </label>
              <input
                id="m-map"
                type="text"
                value={mapName}
                onChange={(e) => setMapName(e.target.value)}
                placeholder="Bermuda / Kalahari / Purgatory"
                className={fieldCls}
                maxLength={40}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="m-time" className="block text-xs font-medium text-[#D1D5DB]">
                Start Time
              </label>
              <input
                id="m-time"
                type="text"
                value={startTimeLabel}
                onChange={(e) => setStartTimeLabel(e.target.value)}
                placeholder="Today, 8:00 PM"
                className={fieldCls}
                maxLength={40}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="m-prize" className="block text-xs font-medium text-[#D1D5DB]">
                Prize Pool (₹)
              </label>
              <input
                id="m-prize"
                type="number"
                min={0}
                value={prizePool}
                onChange={(e) => setPrizePool(e.target.value)}
                className={`${fieldCls} font-mono-num`}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="m-entry" className="block text-xs font-medium text-[#D1D5DB]">
                Entry Fee (₹)
              </label>
              <input
                id="m-entry"
                type="number"
                min={0}
                value={entryFee}
                onChange={(e) => setEntryFee(e.target.value)}
                className={`${fieldCls} font-mono-num`}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="m-kill" className="block text-xs font-medium text-[#D1D5DB]">
                Per Kill (₹)
              </label>
              <input
                id="m-kill"
                type="number"
                min={0}
                value={perKill}
                onChange={(e) => setPerKill(e.target.value)}
                className={`${fieldCls} font-mono-num`}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="m-slots" className="block text-xs font-medium text-[#D1D5DB]">
                Max Slots
              </label>
              <input
                id="m-slots"
                type="number"
                min={2}
                max={100}
                value={maxSlots}
                onChange={(e) => setMaxSlots(e.target.value)}
                className={`${fieldCls} font-mono-num`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div className="space-y-1.5">
              <label htmlFor="m-img" className="block text-xs font-medium text-[#D1D5DB]">
                Cover Artwork
              </label>
              <select
                id="m-img"
                value={imageKey}
                onChange={(e) => setImageKey(e.target.value as TournamentImageKey)}
                className={fieldCls}
              >
                {IMAGE_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-3 pt-5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="w-4 h-4 accent-[#F97316]"
              />
              <span className="text-sm text-[#D1D5DB]">Pin as featured match on Home</span>
            </label>
          </div>

          <div className="pt-3 flex items-center justify-end gap-3 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl bg-[#1C1F25] text-sm font-medium text-[#D1D5DB]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] disabled:opacity-60 text-[#0B0C0E] text-sm font-semibold inline-flex items-center gap-2"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {initial ? 'Save Match' : 'Publish Match'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Room Credentials Share Modal                                       */
/* ------------------------------------------------------------------ */
function RoomCredentialsModal({
  tournament,
  onClose,
  onSave,
  onToast,
}: {
  tournament: TournamentItem;
  onClose: () => void;
  onSave: (creds: RoomCredentials, roomReady: boolean) => Promise<void>;
  onToast: (text: string, tone?: 'success' | 'error') => void;
}) {
  const [roomId, setRoomId] = useState(tournament.roomId || '');
  const [roomPassword, setRoomPassword] = useState('');
  const [serverRegion, setServerRegion] = useState('India');
  const [instructions, setInstructions] = useState('');
  const [roomReady, setRoomReady] = useState(tournament.roomReady);
  const [showPass, setShowPass] = useState(true);
  const [loading, setLoading] = useState(Boolean(tournament.persistedInDb));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  useEffect(() => {
    if (!tournament.persistedInDb) return;
    let active = true;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'tournaments', tournament.id, 'roomCredentials', 'info'));
        if (active && snap.exists()) {
          const data = snap.data();
          setRoomId(String(data.roomId || ''));
          setRoomPassword(String(data.roomPassword || ''));
          if (data.serverRegion) setServerRegion(String(data.serverRegion));
          if (data.instructions) setInstructions(String(data.instructions));
        }
      } catch {
        // Admin may not have saved credentials yet
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [tournament.id, tournament.persistedInDb]);

  async function handleCopyInvite() {
    if (!roomId.trim() || !roomPassword.trim()) {
      setError('Enter both Room ID and Password before copying.');
      return;
    }
    const text = [
      `EmberDrop — ${tournament.title}`,
      `Map: ${tournament.mapName} · ${tournament.format}`,
      `Start: ${tournament.startTimeLabel}`,
      `Room ID: ${roomId.trim()}`,
      `Password: ${roomPassword.trim()}`,
      serverRegion.trim() ? `Region: ${serverRegion.trim()}` : null,
      instructions.trim() ? `Note: ${instructions.trim()}` : null,
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedInvite(true);
      onToast('Room invite copied to clipboard');
      window.setTimeout(() => setCopiedInvite(false), 1800);
    } catch {
      onToast('Copy failed. Please copy manually.', 'error');
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const idTrim = roomId.trim();
    const passTrim = roomPassword.trim();
    if (idTrim.length < 4 || idTrim.length > 32) {
      setError('Room ID must be between 4 and 32 characters.');
      return;
    }
    if (passTrim.length < 1 || passTrim.length > 32) {
      setError('Enter a room password (1 to 32 characters).');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSave(
        {
          roomId: idTrim,
          roomPassword: passTrim,
          serverRegion: serverRegion.trim() || undefined,
          instructions: instructions.trim() || undefined,
        },
        roomReady
      );
    } finally {
      setSaving(false);
    }
  }

  const fieldCls =
    'w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0B0C0E] border border-white/10 text-sm text-[#F5F6F8] font-mono-num focus:outline-none focus-visible:border-[#F97316]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#14161A] border border-white/10 rounded-t-3xl sm:rounded-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#F5F6F8]">Room ID & Password</h2>
            <p className="text-xs text-[#9AA1AC]">{tournament.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close room modal"
            className="min-w-[38px] min-h-[38px] rounded-lg hover:bg-white/10 text-[#9AA1AC] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-sm text-[#9AA1AC]">
            <Loader2 className="w-4 h-4 animate-spin text-[#F97316]" />
            Loading saved credentials...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            {error && (
              <p className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
                {error}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="rc-id" className="block text-xs font-medium text-[#D1D5DB]">
                  Room ID
                </label>
                <input
                  id="rc-id"
                  type="text"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  placeholder="e.g. 88492014"
                  className={fieldCls}
                  maxLength={32}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="rc-pass" className="block text-xs font-medium text-[#D1D5DB]">
                  Room Password
                </label>
                <div className="relative">
                  <input
                    id="rc-pass"
                    type={showPass ? 'text' : 'password'}
                    value={roomPassword}
                    onChange={(e) => setRoomPassword(e.target.value)}
                    placeholder="e.g. 4521"
                    className={`${fieldCls} pr-11`}
                    maxLength={32}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#9AA1AC]"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="rc-region" className="block text-xs font-medium text-[#D1D5DB]">
                Server Region (optional)
              </label>
              <input
                id="rc-region"
                type="text"
                value={serverRegion}
                onChange={(e) => setServerRegion(e.target.value)}
                placeholder="India"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0B0C0E] border border-white/10 text-sm text-[#F5F6F8] focus:outline-none focus-visible:border-[#F97316]"
                maxLength={32}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="rc-note" className="block text-xs font-medium text-[#D1D5DB]">
                Lobby Instructions (optional)
              </label>
              <textarea
                id="rc-note"
                rows={2}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="e.g. Join your assigned slot by 7:25 PM. Match starts sharp at 7:30 PM."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0C0E] border border-white/10 text-sm text-[#F5F6F8] focus:outline-none focus-visible:border-[#F97316]"
                maxLength={240}
              />
            </div>

            <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#0B0C0E] border border-white/[0.08] cursor-pointer">
              <input
                type="checkbox"
                checked={roomReady}
                onChange={(e) => setRoomReady(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-[#F97316]"
              />
              <div className="space-y-0.5 text-xs">
                <p className="font-semibold text-[#F5F6F8]">Share with joined players now</p>
                <p className="text-[#9AA1AC]">
                  Only players registered in this tournament can view the room password.
                </p>
              </div>
            </label>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={handleCopyInvite}
                className="min-h-[44px] px-4 rounded-xl bg-[#1C1F25] hover:bg-[#242830] border border-white/10 text-xs font-semibold text-[#F5F6F8] inline-flex items-center gap-1.5"
              >
                {copiedInvite ? (
                  <Check className="w-4 h-4 text-[#F97316]" />
                ) : (
                  <Share2 className="w-4 h-4" />
                )}
                Copy Invite
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 rounded-xl bg-[#1C1F25] text-sm font-medium text-[#D1D5DB]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] disabled:opacity-60 text-[#0B0C0E] text-sm font-semibold inline-flex items-center gap-2"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save Room
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Registered Players Roster Modal                                    */
/* ------------------------------------------------------------------ */
function RosterModal({
  tournament,
  onClose,
  onToast,
}: {
  tournament: TournamentItem;
  onClose: () => void;
  onToast: (text: string, tone?: 'success' | 'error') => void;
}) {
  const [rows, setRows] = useState<TournamentRegistrationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const snap = await getDocs(
          query(collection(db, 'tournaments', tournament.id, 'registrations'), limit(100))
        );
        if (active) {
          setRows(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                userId: String(data.userId),
                tournamentId: String(data.tournamentId),
                ign: String(data.ign),
                ffUid: String(data.ffUid),
                status: data.status === 'checked_in' ? 'checked_in' : 'confirmed',
              };
            })
          );
        }
      } catch (error) {
        try {
          handleFirestoreError(
            error,
            OperationType.LIST,
            `tournaments/${tournament.id}/registrations`
          );
        } catch {
          // logged
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [tournament.id]);

  async function toggleCheckIn(row: TournamentRegistrationRow) {
    setBusyUid(row.userId);
    const nextStatus = row.status === 'checked_in' ? 'confirmed' : 'checked_in';
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'tournaments', tournament.id, 'registrations', row.userId), {
        status: nextStatus,
      });
      await batch.commit();
      setRows((prev) =>
        prev.map((r) => (r.userId === row.userId ? { ...r, status: nextStatus } : r))
      );
      onToast(nextStatus === 'checked_in' ? `${row.ign} checked in` : `${row.ign} unchecked`);
    } catch {
      onToast('Could not update check-in status.', 'error');
    } finally {
      setBusyUid(null);
    }
  }

  async function copyUid(uid: string) {
    try {
      await navigator.clipboard.writeText(uid);
      setCopiedId(uid);
      onToast(`Copied UID ${uid}`);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      onToast('Copy failed.', 'error');
    }
  }

  async function copyAllUids() {
    const list = rows.map((r, i) => `${i + 1}. ${r.ign} — ${r.ffUid}`).join('\n');
    try {
      await navigator.clipboard.writeText(list);
      onToast(`Copied ${rows.length} player UIDs`);
    } catch {
      onToast('Copy failed.', 'error');
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[85vh] bg-[#14161A] border border-white/10 rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#F5F6F8]">Player Roster</h2>
            <p className="text-xs text-[#9AA1AC]">
              {tournament.title} · {rows.length} synced registrations
            </p>
          </div>
          <div className="flex items-center gap-2">
            {rows.length > 0 && (
              <button
                type="button"
                onClick={copyAllUids}
                className="min-h-[36px] px-3 rounded-lg bg-[#1C1F25] border border-white/10 text-xs font-semibold text-[#F5F6F8] whitespace-nowrap"
              >
                Copy All
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close roster modal"
              className="min-w-[38px] min-h-[38px] rounded-lg hover:bg-white/10 text-[#9AA1AC] flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
          {loading ? (
            <div className="p-10 flex items-center justify-center gap-2 text-sm text-[#9AA1AC]">
              <Loader2 className="w-4 h-4 animate-spin text-[#F97316]" />
              Loading registered players...
            </div>
          ) : rows.length === 0 ? (
            <div className="p-10 text-center space-y-1 text-sm text-[#9AA1AC]">
              <p>No cloud-synced registrations yet for this lobby.</p>
              <p className="text-xs">
                Players who join after this match is published appear here automatically.
              </p>
            </div>
          ) : (
            rows.map((row, idx) => (
              <div
                key={row.userId}
                className="px-5 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono-num text-xs text-[#9AA1AC] w-6 shrink-0">
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F5F6F8] truncate">{row.ign}</p>
                    <p className="font-mono-num text-xs text-[#9AA1AC]">UID {row.ffUid}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={busyUid === row.userId}
                    onClick={() => toggleCheckIn(row)}
                    className={`min-h-[36px] px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                      row.status === 'checked_in'
                        ? 'bg-[#F97316]/15 border-[#F97316]/40 text-[#FB923C]'
                        : 'bg-[#0B0C0E] border-white/10 text-[#9AA1AC] hover:text-[#F5F6F8]'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    {row.status === 'checked_in' ? 'In' : 'Check in'}
                  </button>
                  <button
                    type="button"
                    onClick={() => copyUid(row.ffUid)}
                    aria-label={`Copy UID for ${row.ign}`}
                    className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-white/10 flex items-center justify-center text-[#9AA1AC] hover:text-[#F5F6F8]"
                  >
                    {copiedId === row.ffUid ? (
                      <Check className="w-4 h-4 text-[#F97316]" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
