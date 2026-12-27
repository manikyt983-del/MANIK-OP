import { useState } from 'react';
import { Copy, Check, Eye, EyeOff, KeyRound, Lock, Loader2, Share2 } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { RoomCredentials, TournamentItem } from '../types';

interface RoomCredentialsBoxProps {
  tournament: TournamentItem;
  isAdmin: boolean;
  onToast: (text: string, tone?: 'success' | 'error') => void;
}

export function RoomCredentialsBox({ tournament, isAdmin, onToast }: RoomCredentialsBoxProps) {
  const [creds, setCreds] = useState<RoomCredentials | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [copiedField, setCopiedField] = useState<'id' | 'pass' | 'all' | null>(null);

  const canAttemptFetch = (tournament.roomReady || isAdmin) && Boolean(tournament.persistedInDb);

  async function handleReveal() {
    if (!canAttemptFetch) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const snap = await getDoc(doc(db, 'tournaments', tournament.id, 'roomCredentials', 'info'));
      if (snap.exists()) {
        const data = snap.data();
        setCreds({
          roomId: String(data.roomId || ''),
          roomPassword: String(data.roomPassword || ''),
          serverRegion: data.serverRegion ? String(data.serverRegion) : undefined,
          instructions: data.instructions ? String(data.instructions) : undefined,
        });
      } else {
        setErrorMsg('The organizer has not entered room details yet.');
      }
    } catch {
      setErrorMsg('Room details are still locked. Check back closer to match time.');
    } finally {
      setLoading(false);
    }
  }

  async function copyText(text: string, field: 'id' | 'pass' | 'all', label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      onToast(label);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      onToast('Copy failed. Please copy manually.', 'error');
    }
  }

  if (!tournament.roomReady && !isAdmin) {
    return (
      <div className="p-4 rounded-xl bg-[#0B0C0E] border border-white/[0.08] flex items-start gap-3">
        <Lock className="w-4 h-4 text-[#9AA1AC] shrink-0 mt-0.5" />
        <div className="space-y-0.5 text-xs">
          <p className="font-semibold text-[#F5F6F8]">Room ID & password locked</p>
          <p className="text-[#9AA1AC] leading-relaxed">
            Credentials appear here automatically once the organizer publishes them before match start.
          </p>
        </div>
      </div>
    );
  }

  if (!creds) {
    return (
      <div className="p-4 rounded-xl bg-[#1C1F25] border border-[#F97316]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <KeyRound className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" />
          <div className="space-y-0.5 text-xs">
            <p className="font-semibold text-[#F5F6F8]">
              {tournament.roomReady ? 'Room ID & password ready' : 'Draft room credentials'}
            </p>
            <p className="text-[#9AA1AC]">
              {errorMsg ||
                (tournament.roomId
                  ? `Lobby ${tournament.roomId} is available for joined players.`
                  : 'Reveal protected lobby access details to join in Free Fire.')}
            </p>
          </div>
        </div>
        {canAttemptFetch && (
          <button
            type="button"
            disabled={loading}
            onClick={handleReveal}
            className="min-h-[40px] px-4 rounded-xl bg-[#F97316] hover:bg-[#FB923C] disabled:opacity-60 text-[#0B0C0E] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Loading...
              </>
            ) : (
              'Show Credentials'
            )}
          </button>
        )}
      </div>
    );
  }

  const inviteText = [
    `EmberDrop — ${tournament.title}`,
    `Map: ${tournament.mapName} · ${tournament.format}`,
    `Start: ${tournament.startTimeLabel}`,
    `Room ID: ${creds.roomId}`,
    `Password: ${creds.roomPassword}`,
    creds.serverRegion ? `Region: ${creds.serverRegion}` : null,
    creds.instructions ? `Note: ${creds.instructions}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <div className="p-4 rounded-xl bg-[#1C1F25] border border-[#F97316]/35 space-y-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#FB923C]">
          <KeyRound className="w-4 h-4 shrink-0" />
          <span>Custom Room Access</span>
        </div>
        <button
          type="button"
          onClick={() => copyText(inviteText, 'all', 'Copied Room ID & password')}
          className="min-h-[34px] px-3 rounded-lg bg-[#0B0C0E] hover:bg-black/60 border border-white/10 text-[11px] font-semibold text-[#F5F6F8] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          {copiedField === 'all' ? (
            <Check className="w-3.5 h-3.5 text-[#F97316]" />
          ) : (
            <Share2 className="w-3.5 h-3.5" />
          )}
          Copy Invite
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-3 rounded-lg bg-[#0B0C0E] border border-white/[0.08] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] text-[#9AA1AC]">Room ID</p>
            <p className="font-mono-num text-sm font-semibold text-[#F5F6F8] truncate">
              {creds.roomId}
            </p>
          </div>
          <button
            type="button"
            aria-label="Copy Room ID"
            onClick={() => copyText(creds.roomId, 'id', 'Room ID copied')}
            className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-white/10 flex items-center justify-center text-[#9AA1AC] hover:text-[#F5F6F8] transition-colors"
          >
            {copiedField === 'id' ? (
              <Check className="w-4 h-4 text-[#F97316]" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>
        </div>

        <div className="p-3 rounded-lg bg-[#0B0C0E] border border-white/[0.08] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] text-[#9AA1AC]">Password</p>
            <p className="font-mono-num text-sm font-semibold text-[#F5F6F8] truncate">
              {showPassword ? creds.roomPassword : '••••••'}
            </p>
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              aria-label={showPassword ? 'Hide room password' : 'Show room password'}
              onClick={() => setShowPassword((v) => !v)}
              className="min-w-[34px] min-h-[34px] rounded-lg hover:bg-white/10 flex items-center justify-center text-[#9AA1AC] hover:text-[#F5F6F8] transition-colors"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
            <button
              type="button"
              aria-label="Copy Room Password"
              onClick={() => copyText(creds.roomPassword, 'pass', 'Room password copied')}
              className="min-w-[34px] min-h-[34px] rounded-lg hover:bg-white/10 flex items-center justify-center text-[#9AA1AC] hover:text-[#F5F6F8] transition-colors"
            >
              {copiedField === 'pass' ? (
                <Check className="w-4 h-4 text-[#F97316]" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      {(creds.serverRegion || creds.instructions) && (
        <div className="text-xs text-[#9AA1AC] space-y-1 pt-1">
          {creds.serverRegion && (
            <p>
              Server: <span className="text-[#E5E7EB] font-medium">{creds.serverRegion}</span>
            </p>
          )}
          {creds.instructions && <p className="leading-relaxed">{creds.instructions}</p>}
        </div>
      )}
    </div>
  );
}
