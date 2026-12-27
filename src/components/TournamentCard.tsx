import { ChevronRight, Check } from 'lucide-react';
import { TOURNAMENT_IMAGES } from '../data/tournaments';
import { formatCurrency } from '../lib/validation';
import { TournamentItem } from '../types';
import { ResilientImage } from './ResilientImage';

interface TournamentCardProps {
  tournament: TournamentItem;
  isJoined: boolean;
  onSelect: (tournament: TournamentItem) => void;
}

export function TournamentCard({ tournament, isJoined, onSelect }: TournamentCardProps) {
  const fillPercent = Math.min(
    100,
    Math.round((tournament.registeredCount / tournament.maxSlots) * 100)
  );
  const isFull = tournament.registeredCount >= tournament.maxSlots;

  return (
    <article
      onClick={() => onSelect(tournament)}
      className="group bg-[#14161A] border border-white/[0.08] hover:border-white/[0.16] rounded-2xl overflow-hidden flex flex-col cursor-pointer transition-colors"
    >
      {/* 16:9 Media Banner */}
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#1C1F25]">
        <ResilientImage
          src={TOURNAMENT_IMAGES[tournament.imageKey]}
          alt={`${tournament.title} on ${tournament.mapName}`}
          fallbackLabel={tournament.mapName}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#14161A] via-[#0B0C0E]/25 to-transparent" />
        <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2 text-xs font-medium">
          <span
            className={
              tournament.status === 'live'
                ? 'text-[#FB923C] font-semibold'
                : 'text-[#E5E7EB]'
            }
          >
            {tournament.status === 'live'
              ? 'Live now'
              : tournament.status === 'completed'
                ? 'Completed'
                : tournament.startTimeLabel}
          </span>
          <span className="font-mono-num text-[#E5E7EB]">
            {tournament.registeredCount}/{tournament.maxSlots} slots
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col gap-4">
        <div className="space-y-1">
          <p className="text-xs text-[#9AA1AC]">
            {tournament.mode} <span aria-hidden="true">·</span> {tournament.mapName}{' '}
            <span aria-hidden="true">·</span> {tournament.format}
          </p>
          <h3 className="font-display text-2xl font-bold tracking-tight text-[#F5F6F8] leading-tight">
            {tournament.title}
          </h3>
        </div>

        {/* Metrics Row */}
        <div className="grid grid-cols-3 gap-3 py-3 border-y border-white/[0.06]">
          <div>
            <p className="text-[11px] text-[#9AA1AC]">Prize Pool</p>
            <p className="font-mono-num text-sm font-semibold text-[#F5F6F8] mt-0.5">
              {formatCurrency(tournament.prizePool)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#9AA1AC]">Entry</p>
            <p className="font-mono-num text-sm font-semibold text-[#F5F6F8] mt-0.5">
              {formatCurrency(tournament.entryFee)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#9AA1AC]">Per Kill</p>
            <p className="font-mono-num text-sm font-semibold text-[#F5F6F8] mt-0.5">
              {tournament.perKill > 0 ? formatCurrency(tournament.perKill) : '—'}
            </p>
          </div>
        </div>

        {/* Slot Bar + Action */}
        <div className="space-y-3 mt-auto">
          <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#F97316] transition-all duration-300"
              style={{ width: `${fillPercent}%` }}
            />
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(tournament);
            }}
            className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              isJoined
                ? 'bg-[#1C1F25] border border-[#F97316]/40 text-[#FB923C]'
                : tournament.status === 'completed' || isFull
                  ? 'bg-[#1C1F25] text-[#9AA1AC] hover:text-[#F5F6F8]'
                  : 'bg-[#F97316] hover:bg-[#FB923C] text-[#0B0C0E]'
            }`}
          >
            {isJoined ? (
              <>
                <Check className="w-4 h-4" />
                Joined
              </>
            ) : tournament.status === 'completed' ? (
              <>
                View Details
                <ChevronRight className="w-4 h-4" />
              </>
            ) : isFull ? (
              'Lobby Full'
            ) : (
              <>
                Join Match
                <ChevronRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
