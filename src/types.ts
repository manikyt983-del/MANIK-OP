export type TournamentMode = 'Battle Royale' | 'Clash Squad' | 'Lone Wolf' | 'Custom Rooms';

export type TournamentStatus = 'upcoming' | 'live' | 'completed';

export type TournamentImageKey = 'hero' | 'bermuda' | 'clash' | 'lone_wolf';

export type AppTab = 'home' | 'tournaments' | 'matches' | 'leaderboard' | 'wallet' | 'manage' | 'profile';

export type PaymentMethodType = 'UPI' | 'bKash' | 'Nagad' | 'Bank';

export interface WalletSummary {
  userId: string;
  availableBalance: number;
  totalDeposited: number;
  totalWinnings: number;
  totalWithdrawn: number;
}

export interface PaymentMethodItem {
  id: string;
  userId: string;
  methodType: PaymentMethodType;
  accountHolder: string;
  accountValue: string;
  bankCode?: string;
  isDefault: boolean;
}

export interface WalletRequestItem {
  id: string;
  userId: string;
  ign: string;
  type: 'deposit' | 'withdrawal';
  amount: number;
  methodType: PaymentMethodType;
  accountHolder: string;
  accountValue: string;
  referenceId?: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string;
  createdAtMs?: number;
}

export interface PlayerProfile {
  authUid: string;
  fullName: string;
  ign: string;
  ffUid: string;
  phone: string;
  email: string;
  matchesPlayed: number;
  wins: number;
}

export interface TournamentItem {
  id: string;
  title: string;
  mode: TournamentMode;
  mapName: string;
  format: 'Solo' | 'Duo' | 'Squad' | '1v1' | '4v4';
  entryFee: number;
  prizePool: number;
  perKill: number;
  maxSlots: number;
  registeredCount: number;
  startTimeLabel: string;
  status: TournamentStatus;
  imageKey: TournamentImageKey;
  roomReady: boolean;
  roomId?: string;
  featured: boolean;
  rules: string[];
  prizeBreakdown: { place: string; reward: string }[];
  persistedInDb?: boolean;
}

export interface RoomCredentials {
  roomId: string;
  roomPassword: string;
  serverRegion?: string;
  instructions?: string;
}

export interface TournamentRegistrationRow {
  userId: string;
  tournamentId: string;
  ign: string;
  ffUid: string;
  status: 'confirmed' | 'checked_in';
}

export interface MyMatchRecord {
  userId: string;
  tournamentId: string;
  tournamentTitle: string;
  mode: TournamentMode;
  mapName: string;
  format: string;
  entryFee: number;
  prizePool: number;
  startTimeLabel: string;
  ign: string;
  ffUid: string;
  status: 'confirmed' | 'live' | 'completed' | 'cancelled';
  registeredAtLabel?: string;
}

export interface LeaderboardRow {
  userId: string;
  ign: string;
  ffUid: string;
  wins: number;
  kills: number;
  points: number;
}
