import { Copy, Check, ArrowRight, ChevronRight } from 'lucide-react';
import { MODE_FILTERS, TOURNAMENT_IMAGES } from '../data/tournaments';
import { formatCurrency } from '../lib/validation';
import {
  AppTab,
  LeaderboardRow,
  PlayerProfile,
  TournamentItem,
  TournamentMode,
} from '../types';
import { ResilientImage } from './ResilientImage';
import { TournamentCard } from './TournamentCard';

interface HomeViewProps {
  profile: PlayerProfile;
  walletBalance: number;
  tournaments: TournamentItem[];
  joinedIds: Set<string>;
  leaderboard: LeaderboardRow[];
  selectedMode: 'All' | TournamentMode;
  copiedUid: boolean;
  onCopyUid: () => void;
  onSelectMode: (mode: 'All' | TournamentMode) => void;
  onSelectTournament: (tournament: TournamentItem) => void;
  onNavigateTab: (tab: AppTab) => void;
}

export function HomeView({
  profile,
  walletBalance,
  tournaments,
  joinedIds,
  leaderboard,
  selectedMode,
  copiedUid,
  onCopyUid,
  onSelectMode,
  onSelectTournament,
  onNavigateTab,
}: HomeViewProps) {
  const featured =
    tournaments.find((t) => t.featured) ||
    tournaments.find((t) => t.status === 'upcoming') ||
    tournaments[0];

  const feedList = tournaments.filter((t) => {
    if (t.id === featured?.id && selectedMode === 'All') return false;
    if (selectedMode === 'All') return t.status !== 'completed';
    return t.mode === selectedMode && t.status !== 'completed';
  });

  const featuredJoined = featured ? joinedIds.has(featured.id) : false;
  const featuredFill = featured
    ? Math.min(100, Math.round((featured.registeredCount / featured.maxSlots) * 100))
    : 0;

  return (
    <div className="space-y-8 lg:space-y-10">
      {/* Player Identity Summary */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/[0.08]">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#9AA1AC]">Ready to drop</p>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F6F8]">
              {profile.ign}
            </h1>
            <button
              type="button"
              onClick={onCopyUid}
              className="inline-flex items-center gap-1.5 text-xs text-[#9AA1AC] hover:text-[#F5F6F8] font-mono-num transition-colors min-h-[32px]"
              aria-label="Copy Free Fire UID"
            >
              <span>UID {profile.ffUid}</span>
              {copiedUid ? (
                <Check className="w-3.5 h-3.5 text-[#F97316]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-4 sm:gap-7 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateTab('wallet')}
            className="text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] rounded-lg"
          >
            <p className="font-mono-num text-xl sm:text-2xl font-semibold text-[#FB923C] group-hover:text-[#F97316] transition-colors">
              ₹{walletBalance.toLocaleString('en-IN')}
            </p>
            <p className="text-xs text-[#9AA1AC]">Wallet</p>
          </button>
          <div>
            <p className="font-mono-num text-xl sm:text-2xl font-semibold text-[#F5F6F8]">
              {joinedIds.size}
            </p>
            <p className="text-xs text-[#9AA1AC]">Joined</p>
          </div>
          <div>
            <p className="font-mono-num text-xl sm:text-2xl font-semibold text-[#F5F6F8]">
              {profile.matchesPlayed}
            </p>
            <p className="text-xs text-[#9AA1AC]">Played</p>
          </div>
          <div>
            <p className="font-mono-num text-xl sm:text-2xl font-semibold text-[#F5F6F8]">
              {profile.wins}
            </p>
            <p className="text-xs text-[#9AA1AC]">Wins</p>
          </div>
        </div>
      </section>

      {/* Featured Tournament Hero (2-column stretched split on desktop) */}
      {featured && (
        <section
          aria-label="Featured tournament"
          className="bg-[#14161A] border border-white/[0.08] rounded-2xl overflow-hidden lg:grid lg:grid-cols-12 items-stretch"
        >
          <div className="lg:col-span-7 relative aspect-[16/9] lg:aspect-auto min-h-[210px] lg:min-h-[320px] bg-[#1C1F25]">
            <ResilientImage
              src={TOURNAMENT_IMAGES[featured.imageKey]}
              alt={featured.title}
              fallbackLabel={featured.mapName}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#14161A] via-[#0B0C0E]/20 to-transparent lg:bg-gradient-to-r lg:from-transparent lg:via-[#0B0C0E]/15 lg:to-[#14161A]" />
          </div>

          <div className="lg:col-span-5 p-5 sm:p-6 lg:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-2.5">
              <p className="text-xs font-medium text-[#FB923C]">
                Featured Drop <span aria-hidden="true">·</span> {featured.startTimeLabel}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-[1.02] text-balance text-[#F5F6F8]">
                {featured.title}
              </h2>
              <p className="text-sm text-[#9AA1AC]">
                {featured.mode} <span aria-hidden="true">·</span> {featured.mapName}{' '}
                <span aria-hidden="true">·</span> {featured.format}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-4 py-4 border-y border-white/[0.08]">
              <div>
                <p className="text-xs text-[#9AA1AC]">Prize Pool</p>
                <p className="font-mono-num text-lg sm:text-xl font-semibold text-[#F5F6F8] mt-0.5">
                  {formatCurrency(featured.prizePool)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#9AA1AC]">Entry Fee</p>
                <p className="font-mono-num text-lg sm:text-xl font-semibold text-[#F5F6F8] mt-0.5">
                  {formatCurrency(featured.entryFee)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#9AA1AC]">Per Kill</p>
                <p className="font-mono-num text-lg sm:text-xl font-semibold text-[#F5F6F8] mt-0.5">
                  {formatCurrency(featured.perKill)}
                </p>
              </div>
            </div>

            <div className="space-y-3.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#9AA1AC]">Slots filled</span>
                  <span className="font-mono-num text-[#F5F6F8]">
                    {featured.registeredCount} / {featured.maxSlots}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#F97316]"
                    style={{ width: `${featuredFill}%` }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectTournament(featured)}
                className={`w-full min-h-[48px] px-5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors ${
                  featuredJoined
                    ? 'bg-[#1C1F25] border border-[#F97316]/40 text-[#FB923C]'
                    : 'bg-[#F97316] hover:bg-[#FB923C] text-[#0B0C0E]'
                }`}
              >
                {featuredJoined ? (
                  <>
                    <Check className="w-4 h-4" />
                    View Joined Slot
                  </>
                ) : (
                  <>
                    Join Match
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Mode Filter Bar */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F6F8]">
            Open Lobbies
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab('tournaments')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#9AA1AC] hover:text-[#F5F6F8] transition-colors self-start sm:self-auto"
          >
            View all tournaments
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Filter tournaments by mode"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
        >
          {MODE_FILTERS.map((mode) => {
            const active = selectedMode === mode;
            return (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectMode(mode)}
                className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors border ${
                  active
                    ? 'bg-[#F97316] border-[#F97316] text-[#0B0C0E]'
                    : 'bg-[#14161A] border-white/[0.08] text-[#9AA1AC] hover:text-[#F5F6F8]'
                }`}
              >
                {mode}
              </button>
            );
          })}
        </div>

        {feedList.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {feedList.map((tournament) => (
              <TournamentCard
                key={tournament.id}
                tournament={tournament}
                isJoined={joinedIds.has(tournament.id)}
                onSelect={onSelectTournament}
              />
            ))}
          </div>
        ) : (
          <div className="p-8 rounded-2xl bg-[#14161A] border border-white/[0.08] text-center space-y-3">
            <p className="text-sm text-[#9AA1AC]">
              No open {selectedMode} lobbies right now.
            </p>
            <button
              type="button"
              onClick={() => onSelectMode('All')}
              className="min-h-[40px] px-4 rounded-xl bg-[#1C1F25] border border-white/10 text-xs font-semibold text-[#F5F6F8] hover:bg-[#242830] transition-colors"
            >
              Show all modes
            </button>
          </div>
        )}
      </section>

      {/* Top Standings Preview */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F6F8]">
            Top Players
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab('leaderboard')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#9AA1AC] hover:text-[#F5F6F8] transition-colors"
          >
            Full rankings
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="bg-[#14161A] border border-white/[0.08] rounded-2xl divide-y divide-white/[0.06]">
          {leaderboard.slice(0, 3).map((row, idx) => (
            <div
              key={row.userId}
              className="flex items-center justify-between gap-4 px-5 py-4"
            >
              <div className="flex items-center gap-4 min-w-0">
                <span
                  className={`font-mono-num text-sm font-semibold w-6 shrink-0 ${
                    idx === 0 ? 'text-[#F97316]' : 'text-[#9AA1AC]'
                  }`}
                >
                  #{idx + 1}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F5F6F8] truncate">{row.ign}</p>
                  <p className="font-mono-num text-xs text-[#9AA1AC]">UID {row.ffUid}</p>
                </div>
              </div>
              <div className="flex items-center gap-6 shrink-0 text-right">
                <div className="hidden sm:block">
                  <p className="font-mono-num text-sm font-medium text-[#F5F6F8]">{row.wins}</p>
                  <p className="text-[11px] text-[#9AA1AC]">Wins</p>
                </div>
                <div>
                  <p className="font-mono-num text-sm font-semibold text-[#FB923C]">
                    {row.points.toLocaleString()}
                  </p>
                  <p className="text-[11px] text-[#9AA1AC]">Points</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
