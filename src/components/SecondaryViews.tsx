import { useState, type FormEvent } from 'react';
import {
  Search,
  Copy,
  Check,
  LogOut,
  Loader2,
  CalendarClock,
  ChevronRight,
  Upload,
} from 'lucide-react';
import { MODE_FILTERS } from '../data/tournaments';
import {
  formatCurrency,
  normalizePhone,
  type ProfileFieldErrors,
  validateFfUid,
  validateFullName,
  validateIgn,
  validatePhone,
} from '../lib/validation';
import {
  LeaderboardRow,
  MyMatchRecord,
  PlayerProfile,
  TournamentItem,
  TournamentMode,
  TournamentStatus,
} from '../types';
import { TournamentCard } from './TournamentCard';
import { RoomCredentialsBox } from './RoomCredentialsBox';

/* ------------------------------------------------------------------ */
/* Tournaments Directory View                                         */
/* ------------------------------------------------------------------ */
interface TournamentsViewProps {
  tournaments: TournamentItem[];
  joinedIds: Set<string>;
  isAdmin: boolean;
  syncingCatalog: boolean;
  onSelectTournament: (t: TournamentItem) => void;
  onSyncCatalog: () => void;
}

export function TournamentsView({
  tournaments,
  joinedIds,
  isAdmin,
  syncingCatalog,
  onSelectTournament,
  onSyncCatalog,
}: TournamentsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | TournamentStatus>('all');
  const [modeFilter, setModeFilter] = useState<'All' | TournamentMode>('All');
  const [queryText, setQueryText] = useState('');

  const filtered = tournaments.filter((t) => {
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    if (modeFilter !== 'All' && t.mode !== modeFilter) return false;
    if (queryText.trim()) {
      const q = queryText.toLowerCase();
      return (
        t.title.toLowerCase().includes(q) ||
        t.mapName.toLowerCase().includes(q) ||
        t.mode.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F6F8]">
            Tournaments
          </h1>
          <p className="text-sm text-[#9AA1AC] mt-1">
            Browse upcoming, live, and completed Free Fire custom rooms.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            disabled={syncingCatalog}
            onClick={onSyncCatalog}
            className="min-h-[42px] px-4 rounded-xl bg-[#14161A] hover:bg-[#1C1F25] border border-white/10 text-xs font-semibold text-[#F5F6F8] inline-flex items-center justify-center gap-2 transition-colors self-start sm:self-auto"
          >
            {syncingCatalog ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5 text-[#F97316]" />
            )}
            Publish catalog to cloud
          </button>
        )}
      </div>

      {/* Search + Status Tabs */}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#9AA1AC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search map or tournament name"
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

      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {MODE_FILTERS.map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => setModeFilter(mode)}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors ${
              modeFilter === mode
                ? 'bg-[#1C1F25] border-[#F97316]/50 text-[#FB923C]'
                : 'bg-[#14161A] border-white/[0.08] text-[#9AA1AC] hover:text-[#F5F6F8]'
            }`}
          >
            {mode}
          </button>
        ))}
      </div>

      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((t) => (
            <TournamentCard
              key={t.id}
              tournament={t}
              isJoined={joinedIds.has(t.id)}
              onSelect={onSelectTournament}
            />
          ))}
        </div>
      ) : (
        <div className="p-10 rounded-2xl bg-[#14161A] border border-white/[0.08] text-center space-y-3">
          <p className="text-sm text-[#9AA1AC]">No tournaments match your current filters.</p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('all');
              setModeFilter('All');
              setQueryText('');
            }}
            className="min-h-[42px] px-4 rounded-xl bg-[#1C1F25] border border-white/10 text-xs font-semibold text-[#F5F6F8] hover:bg-[#242830] transition-colors"
          >
            Reset filters
          </button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* My Matches View                                                    */
/* ------------------------------------------------------------------ */
interface MyMatchesViewProps {
  matches: MyMatchRecord[];
  tournaments: TournamentItem[];
  isAdmin: boolean;
  loading: boolean;
  onOpenTournament: (tournamentId: string) => void;
  onBrowseTournaments: () => void;
  onToast: (text: string, tone?: 'success' | 'error') => void;
}

export function MyMatchesView({
  matches,
  tournaments,
  isAdmin,
  loading,
  onOpenTournament,
  onBrowseTournaments,
  onToast,
}: MyMatchesViewProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F6F8]">
          My Matches
        </h1>
        <p className="text-sm text-[#9AA1AC] mt-1">
          Confirmed slots, room ID & password access, and match schedule.
        </p>
      </div>

      {loading ? (
        <div className="p-10 rounded-2xl bg-[#14161A] border border-white/[0.08] flex items-center justify-center gap-2 text-sm text-[#9AA1AC]">
          <Loader2 className="w-4 h-4 animate-spin text-[#F97316]" />
          Loading your matches...
        </div>
      ) : matches.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[#14161A] border border-white/[0.08] text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#1C1F25] text-[#F97316] flex items-center justify-center mx-auto">
            <CalendarClock className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <p className="text-base font-semibold text-[#F5F6F8]">No matches joined yet</p>
            <p className="text-sm text-[#9AA1AC]">
              Pick an upcoming Free Fire lobby to reserve your slot.
            </p>
          </div>
          <button
            type="button"
            onClick={onBrowseTournaments}
            className="min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#0B0C0E] text-sm font-semibold transition-colors"
          >
            Browse Tournaments
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {matches.map((match) => {
            const linked = tournaments.find((t) => t.id === match.tournamentId);
            return (
              <div
                key={match.tournamentId}
                className="bg-[#14161A] border border-white/[0.08] rounded-2xl p-5 space-y-4"
              >
                <div
                  onClick={() => onOpenTournament(match.tournamentId)}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs text-[#9AA1AC]">
                      {match.mode} <span aria-hidden="true">·</span> {match.mapName}{' '}
                      <span aria-hidden="true">·</span> {match.format}{' '}
                      <span aria-hidden="true">·</span> {match.startTimeLabel}
                    </p>
                    <h2 className="font-display text-2xl font-bold text-[#F5F6F8] truncate">
                      {match.tournamentTitle}
                    </h2>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-6 shrink-0">
                    <div className="text-left sm:text-right">
                      <p className="text-xs text-[#9AA1AC]">Prize Pool</p>
                      <p className="font-mono-num text-sm font-semibold text-[#F5F6F8]">
                        {formatCurrency(match.prizePool)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#FB923C]">
                      <span className="capitalize">{match.status}</span>
                      <ChevronRight className="w-4 h-4 text-[#9AA1AC]" />
                    </div>
                  </div>
                </div>

                {linked && (
                  <RoomCredentialsBox
                    tournament={linked}
                    isAdmin={isAdmin}
                    onToast={onToast}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Leaderboard View                                                   */
/* ------------------------------------------------------------------ */
export function LeaderboardView({
  rows,
  currentUid,
}: {
  rows: LeaderboardRow[];
  currentUid: string;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F6F8]">
          Leaderboard
        </h1>
        <p className="text-sm text-[#9AA1AC] mt-1">
          Public season rankings based on verified match wins and eliminations.
        </p>
      </div>

      <div className="bg-[#14161A] border border-white/[0.08] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] text-xs font-medium text-[#9AA1AC]">
                <th className="py-3.5 px-5 w-16">Rank</th>
                <th className="py-3.5 px-5">Player</th>
                <th className="py-3.5 px-5 text-right">Wins</th>
                <th className="py-3.5 px-5 text-right">Kills</th>
                <th className="py-3.5 px-5 text-right">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {rows.map((row, idx) => {
                const isSelf = row.ffUid === currentUid;
                return (
                  <tr
                    key={row.userId}
                    className={isSelf ? 'bg-[#F97316]/10' : 'hover:bg-white/[0.02]'}
                  >
                    <td
                      className={`py-4 px-5 font-mono-num text-sm font-semibold ${
                        idx < 3 ? 'text-[#F97316]' : 'text-[#9AA1AC]'
                      }`}
                    >
                      #{idx + 1}
                    </td>
                    <td className="py-4 px-5">
                      <p className="text-sm font-semibold text-[#F5F6F8]">
                        {row.ign}
                        {isSelf && (
                          <span className="ml-2 text-xs font-normal text-[#FB923C]">(You)</span>
                        )}
                      </p>
                      <p className="font-mono-num text-xs text-[#9AA1AC]">UID {row.ffUid}</p>
                    </td>
                    <td className="py-4 px-5 text-right font-mono-num text-sm text-[#F5F6F8]">
                      {row.wins}
                    </td>
                    <td className="py-4 px-5 text-right font-mono-num text-sm text-[#9AA1AC]">
                      {row.kills}
                    </td>
                    <td className="py-4 px-5 text-right font-mono-num text-sm font-semibold text-[#FB923C]">
                      {row.points.toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Profile & Settings View                                            */
/* ------------------------------------------------------------------ */
interface ProfileViewProps {
  profile: PlayerProfile;
  copiedUid: boolean;
  onCopyUid: () => void;
  onSaveProfile: (updates: {
    fullName: string;
    ign: string;
    ffUid: string;
    phone: string;
  }) => Promise<void>;
  onSignOut: () => void;
}

export function ProfileView({
  profile,
  copiedUid,
  onCopyUid,
  onSaveProfile,
  onSignOut,
}: ProfileViewProps) {
  const [fullName, setFullName] = useState(profile.fullName);
  const [ign, setIgn] = useState(profile.ign);
  const [ffUid, setFfUid] = useState(profile.ffUid);
  const [phone, setPhone] = useState(profile.phone);
  const [errors, setErrors] = useState<ProfileFieldErrors>({});
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const nextErrors: ProfileFieldErrors = {
      fullName: validateFullName(fullName),
      ign: validateIgn(ign),
      ffUid: validateFfUid(ffUid),
      phone: validatePhone(phone),
    };
    if (Object.values(nextErrors).some(Boolean)) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    try {
      await onSaveProfile({
        fullName: fullName.trim(),
        ign: ign.trim(),
        ffUid: ffUid.trim(),
        phone: normalizePhone(phone),
      });
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    'w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#0B0C0E] border border-white/10 text-[#F5F6F8] text-sm focus:outline-none focus-visible:border-[#F97316] transition-colors';

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F6F8]">
            Player Profile
          </h1>
          <p className="text-sm text-[#9AA1AC] mt-1">
            Keep your Free Fire UID accurate so room invites reach the right account.
          </p>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="min-h-[42px] px-4 rounded-xl bg-[#14161A] hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/40 text-xs font-semibold text-[#D1D5DB] hover:text-rose-200 inline-flex items-center justify-center gap-2 transition-colors self-start sm:self-auto"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>

      {/* Identity Card */}
      <div className="bg-[#14161A] border border-white/[0.08] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-display text-2xl font-bold text-[#F5F6F8]">{profile.ign}</p>
          <p className="font-mono-num text-xs text-[#9AA1AC] mt-0.5">
            Free Fire UID {profile.ffUid}
          </p>
        </div>
        <button
          type="button"
          onClick={onCopyUid}
          className="min-h-[40px] px-4 rounded-xl bg-[#1C1F25] hover:bg-[#242830] border border-white/10 text-xs font-semibold text-[#F5F6F8] inline-flex items-center gap-2 transition-colors"
        >
          {copiedUid ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#F97316]" />
              Copied
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              Copy UID
            </>
          )}
        </button>
      </div>

      {/* Edit Form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-[#14161A] border border-white/[0.08] rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <h2 className="text-sm font-semibold text-[#F5F6F8]">Account details</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="prof-name" className="block text-xs font-medium text-[#D1D5DB]">
              Full Name (private)
            </label>
            <input
              id="prof-name"
              type="text"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                setErrors((p) => ({ ...p, fullName: undefined }));
              }}
              className={inputClass}
              maxLength={50}
            />
            {errors.fullName && <p className="text-xs text-rose-400">{errors.fullName}</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prof-phone" className="block text-xs font-medium text-[#D1D5DB]">
              Phone Number (private)
            </label>
            <input
              id="prof-phone"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value.replace(/[^0-9+\s-]/g, '').slice(0, 18));
                setErrors((p) => ({ ...p, phone: undefined }));
              }}
              className={`${inputClass} font-mono-num`}
            />
            {errors.phone && <p className="text-xs text-rose-400">{errors.phone}</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prof-ign" className="block text-xs font-medium text-[#D1D5DB]">
              In-Game Name (IGN)
            </label>
            <input
              id="prof-ign"
              type="text"
              value={ign}
              onChange={(e) => {
                setIgn(e.target.value);
                setErrors((p) => ({ ...p, ign: undefined }));
              }}
              className={inputClass}
              maxLength={24}
            />
            {errors.ign && <p className="text-xs text-rose-400">{errors.ign}</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prof-uid" className="block text-xs font-medium text-[#D1D5DB]">
              Free Fire UID
            </label>
            <input
              id="prof-uid"
              type="text"
              inputMode="numeric"
              value={ffUid}
              onChange={(e) => {
                setFfUid(e.target.value.replace(/\D/g, '').slice(0, 12));
                setErrors((p) => ({ ...p, ffUid: undefined }));
              }}
              className={`${inputClass} font-mono-num`}
              maxLength={12}
            />
            {errors.ffUid && <p className="text-xs text-rose-400">{errors.ffUid}</p>}
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[46px] px-6 rounded-xl bg-[#F97316] hover:bg-[#FB923C] disabled:opacity-60 text-[#0B0C0E] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Saving changes...
              </>
            ) : (
              'Save Changes'
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
