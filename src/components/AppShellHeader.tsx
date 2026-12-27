import {
  Flame,
  Home,
  Trophy,
  Swords,
  Wallet,
  BarChart3,
  User,
  SlidersHorizontal,
} from 'lucide-react';
import { AppTab, PlayerProfile } from '../types';

interface AppShellHeaderProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  profile: PlayerProfile;
  joinedCount: number;
  walletBalance: number;
  isAdmin: boolean;
}

export function AppShellHeader({
  activeTab,
  onSelectTab,
  profile,
  joinedCount,
  walletBalance,
  isAdmin,
}: AppShellHeaderProps) {
  const desktopNav: { id: AppTab; label: string }[] = isAdmin
    ? [
        { id: 'home', label: 'Home' },
        { id: 'tournaments', label: 'Tournaments' },
        { id: 'matches', label: 'My Matches' },
        { id: 'wallet', label: 'Wallet' },
        { id: 'manage', label: 'Manage' },
      ]
    : [
        { id: 'home', label: 'Home' },
        { id: 'tournaments', label: 'Tournaments' },
        { id: 'matches', label: 'My Matches' },
        { id: 'leaderboard', label: 'Leaderboard' },
        { id: 'wallet', label: 'Wallet' },
      ];

  const mobileNav: { id: AppTab; label: string; icon: typeof Home }[] = isAdmin
    ? [
        { id: 'home', label: 'Home', icon: Home },
        { id: 'tournaments', label: 'Matches', icon: Trophy },
        { id: 'matches', label: 'Joined', icon: Swords },
        { id: 'wallet', label: 'Wallet', icon: Wallet },
        { id: 'manage', label: 'Manage', icon: SlidersHorizontal },
      ]
    : [
        { id: 'home', label: 'Home', icon: Home },
        { id: 'tournaments', label: 'Matches', icon: Trophy },
        { id: 'matches', label: 'Joined', icon: Swords },
        { id: 'wallet', label: 'Wallet', icon: Wallet },
        { id: 'leaderboard', label: 'Ranks', icon: BarChart3 },
      ];

  return (
    <>
      <header className="sticky top-0 z-30 h-[52px] lg:h-[64px] bg-[#0B0C0E]/90 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] rounded-lg"
          >
            <span className="w-7 h-7 rounded-md bg-[#F97316] text-[#0B0C0E] flex items-center justify-center shrink-0">
              <Flame className="w-4 h-4 stroke-[2.3]" />
            </span>
            <span className="font-display text-xl lg:text-2xl font-bold tracking-tight text-[#F5F6F8]">
              Mnaikoptournament
            </span>
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-7 text-sm font-medium"
          >
            {desktopNav.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative py-2 whitespace-nowrap shrink-0 transition-colors ${
                    isActive ? 'text-[#F5F6F8]' : 'text-[#9AA1AC] hover:text-[#F5F6F8]'
                  }`}
                >
                  <span>
                    {item.label}
                    {item.id === 'matches' && joinedCount > 0 && (
                      <span className="ml-1.5 font-mono-num text-xs text-[#FB923C]">
                        {joinedCount}
                      </span>
                    )}
                    {item.id === 'wallet' && walletBalance > 0 && (
                      <span className="ml-1.5 font-mono-num text-xs text-[#FB923C]">
                        ₹{walletBalance.toLocaleString('en-IN')}
                      </span>
                    )}
                  </span>
                  {isActive && (
                    <span className="absolute left-0 right-0 -bottom-[17px] h-[2px] bg-[#F97316]" />
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => onSelectTab('profile')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 max-w-[160px] ${
              activeTab === 'profile'
                ? 'bg-[#F97316] text-[#0B0C0E]'
                : 'bg-[#14161A] hover:bg-[#1C1F25] border border-white/10 text-[#F5F6F8]'
            }`}
          >
            <User className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{profile.ign}</span>
          </button>
        </div>
      </header>

      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0B0C0E]/95 backdrop-blur-md border-t border-white/[0.08] pb-safe"
      >
        <div className="grid grid-cols-5 h-[60px] max-w-lg mx-auto">
          {mobileNav.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
                  isActive ? 'text-[#F97316]' : 'text-[#9AA1AC] hover:text-[#F5F6F8]'
                }`}
              >
                <Icon className="w-[20px] h-[20px]" strokeWidth={isActive ? 2.3 : 1.8} />
                <span className="text-[11px] font-medium leading-none whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
