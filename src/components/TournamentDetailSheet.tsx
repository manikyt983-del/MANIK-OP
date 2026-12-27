import { useEffect } from 'react';
import { X, Check, Loader2, ShieldAlert } from 'lucide-react';
import { TOURNAMENT_IMAGES } from '../data/tournaments';
import { formatCurrency } from '../lib/validation';
import { PlayerProfile, TournamentItem } from '../types';
import { ResilientImage } from './ResilientImage';
import { RoomCredentialsBox } from './RoomCredentialsBox';

interface TournamentDetailSheetProps {
  tournament: TournamentItem | null;
  profile: PlayerProfile;
  isJoined: boolean;
  isAdmin: boolean;
  busy: boolean;
  onClose: () => void;
  onJoin: (tournament: TournamentItem) => void;
  onCancel: (tournament: TournamentItem) => void;
  onToast: (text: string, tone?: 'success' | 'error') => void;
}

export function TournamentDetailSheet({
  tournament,
  profile,
  isJoined,
  isAdmin,
  busy,
  onClose,
  onJoin,
  onCancel,
  onToast,
}: TournamentDetailSheetProps) {
  useEffect(() => {
    if (!tournament) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tournament, onClose]);

  if (!tournament) return null;

  const isFull = tournament.registeredCount >= tournament.maxSlots;
  const fillPercent = Math.min(
    100,
    Math.round((tournament.registeredCount / tournament.maxSlots) * 100)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-tournament-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] bg-[#14161A] border border-white/10 rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1 rounded-full bg-white/20" />
        </div>

        {/* Image Header */}
        <div className="relative h-44 sm:h-52 w-full shrink-0 bg-[#1C1F25]">
          <ResilientImage
            src={TOURNAMENT_IMAGES[tournament.imageKey]}
            alt={tournament.title}
            fallbackLabel={tournament.mapName}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#14161A] via-[#0B0C0E]/35 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close match details"
            className="absolute top-3 right-3 min-w-[40px] min-h-[40px] rounded-full bg-[#0B0C0E]/75 hover:bg-[#0B0C0E] text-[#F5F6F8] flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="absolute bottom-3 left-5 right-5 space-y-0.5">
            <p className="text-xs text-[#E5E7EB]">
              {tournament.mode} <span aria-hidden="true">·</span> {tournament.mapName}{' '}
              <span aria-hidden="true">·</span> {tournament.format}{' '}
              <span aria-hidden="true">·</span> {tournament.startTimeLabel}
            </p>
            <h2
              id="sheet-tournament-title"
              className="font-display text-3xl font-bold tracking-tight text-[#F5F6F8]"
            >
              {tournament.title}
            </h2>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          <div className="grid grid-cols-3 gap-3 p-4 rounded-xl bg-[#0B0C0E] border border-white/[0.06]">
            <div>
              <p className="text-xs text-[#9AA1AC]">Prize Pool</p>
              <p className="font-mono-num text-lg font-semibold text-[#F5F6F8] mt-0.5">
                {formatCurrency(tournament.prizePool)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#9AA1AC]">Entry Fee</p>
              <p className="font-mono-num text-lg font-semibold text-[#F5F6F8] mt-0.5">
                {formatCurrency(tournament.entryFee)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#9AA1AC]">Slots Filled</p>
              <p className="font-mono-num text-lg font-semibold text-[#F5F6F8] mt-0.5">
                {tournament.registeredCount}/{tournament.maxSlots}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[#9AA1AC]">
              <span>Lobby capacity</span>
              <span className="font-mono-num">{fillPercent}% filled</span>
            </div>
            <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#F97316]"
                style={{ width: `${fillPercent}%` }}
              />
            </div>
          </div>

          {/* Player Registration Identity */}
          <div className="p-4 rounded-xl bg-[#0B0C0E] border border-white/[0.06] flex items-center justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs text-[#9AA1AC]">Registering as</p>
              <p className="text-sm font-semibold text-[#F5F6F8] truncate">{profile.ign}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs text-[#9AA1AC]">Free Fire UID</p>
              <p className="font-mono-num text-sm font-medium text-[#FB923C]">{profile.ffUid}</p>
            </div>
          </div>

          {/* Protected Room ID & Password */}
          {(isJoined || isAdmin) && (
            <RoomCredentialsBox
              tournament={tournament}
              isAdmin={isAdmin}
              onToast={onToast}
            />
          )}

          {/* Prize Breakdown */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-[#F5F6F8]">Prize breakdown</h3>
            <div className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
              {tournament.prizeBreakdown.map((tier) => (
                <div key={tier.place} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="text-[#9AA1AC]">{tier.place}</span>
                  <span className="font-mono-num font-medium text-[#F5F6F8]">{tier.reward}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Rules */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-[#F5F6F8] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#F97316]" />
              Match rules
            </h3>
            <ul className="space-y-2 text-sm text-[#9AA1AC] leading-relaxed list-disc pl-5">
              {tournament.rules.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Sticky Footer CTA */}
        <div className="shrink-0 p-4 sm:p-5 bg-[#0B0C0E] border-t border-white/[0.08] pb-safe">
          {isJoined ? (
            <div className="flex items-center gap-3">
              <div className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#1C1F25] border border-[#F97316]/30 text-[#FB923C] text-sm font-semibold flex items-center justify-center gap-2">
                <Check className="w-4 h-4" />
                Slot Confirmed
              </div>
              {tournament.status === 'upcoming' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onCancel(tournament)}
                  className="min-h-[48px] px-4 rounded-xl bg-[#14161A] hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/40 text-sm font-medium text-[#D1D5DB] hover:text-rose-200 transition-colors whitespace-nowrap"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Leave'}
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              disabled={busy || tournament.status === 'completed' || isFull}
              onClick={() => onJoin(tournament)}
              className="w-full min-h-[48px] px-5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] disabled:opacity-50 text-[#0B0C0E] font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              {busy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Confirming slot...
                </>
              ) : tournament.status === 'completed' ? (
                'Tournament Completed'
              ) : isFull ? (
                'Lobby Full'
              ) : (
                `Join Match · ${formatCurrency(tournament.entryFee)}`
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
