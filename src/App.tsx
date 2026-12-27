import { useEffect, useMemo, useState, useCallback } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { Loader2 } from 'lucide-react';
import {
  ADMIN_EMAIL,
  auth,
  db,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './lib/firebase';
import { DEFAULT_LEADERBOARD, INITIAL_TOURNAMENTS } from './data/tournaments';
import {
  AppTab,
  LeaderboardRow,
  MyMatchRecord,
  PaymentMethodItem,
  PaymentMethodType,
  PlayerProfile,
  RoomCredentials,
  TournamentItem,
  TournamentMode,
  TournamentStatus,
  WalletRequestItem,
  WalletSummary,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { AppShellHeader } from './components/AppShellHeader';
import { HomeView } from './components/HomeView';
import {
  LeaderboardView,
  MyMatchesView,
  ProfileView,
  TournamentsView,
} from './components/SecondaryViews';
import { ManageView } from './components/ManageView';
import { WalletView } from './components/WalletView';
import { TournamentDetailSheet } from './components/TournamentDetailSheet';
import { Toast, type ToastMessage } from './components/Toast';

function EmberDropApp() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [pendingGoogleUser, setPendingGoogleUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [selectedMode, setSelectedMode] = useState<'All' | TournamentMode>('All');
  const [tournaments, setTournaments] = useState<TournamentItem[]>(INITIAL_TOURNAMENTS);
  const [myMatches, setMyMatches] = useState<MyMatchRecord[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>(DEFAULT_LEADERBOARD);

  const [wallet, setWallet] = useState<WalletSummary>({
    userId: '',
    availableBalance: 0,
    totalDeposited: 0,
    totalWinnings: 0,
    totalWithdrawn: 0,
  });
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodItem[]>([]);
  const [walletRequests, setWalletRequests] = useState<WalletRequestItem[]>([]);
  const [adminWalletRequests, setAdminWalletRequests] = useState<WalletRequestItem[]>([]);
  const [loadingWallet, setLoadingWallet] = useState(false);
  const [loadingAdminRequests, setLoadingAdminRequests] = useState(false);

  const [selectedTournament, setSelectedTournament] = useState<TournamentItem | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [syncingCatalog, setSyncingCatalog] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ id: Date.now(), text, tone });
  }, []);

  const isAdmin = Boolean(
    firebaseUser && firebaseUser.email === ADMIN_EMAIL && firebaseUser.emailVerified
  );

  // Startup connection check
  useEffect(() => {
    testConnection();
  }, []);

  // Auth readiness & profile loader
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setPendingGoogleUser(null);
        setMyMatches([]);
        setAuthReady(true);
        return;
      }

      setLoadingProfile(true);
      try {
        const [privSnap, pubSnap] = await Promise.all([
          getDoc(doc(db, 'users', user.uid, 'private', 'info')),
          getDoc(doc(db, 'users', user.uid, 'public', 'profile')),
        ]);

        if (privSnap.exists() && pubSnap.exists()) {
          const priv = privSnap.data();
          const pub = pubSnap.data();
          setProfile({
            authUid: user.uid,
            fullName: String(priv.fullName || ''),
            phone: String(priv.phone || ''),
            email: String(priv.email || user.email || ''),
            ign: String(pub.ign || ''),
            ffUid: String(pub.ffUid || ''),
            matchesPlayed: Number(pub.matchesPlayed || 0),
            wins: Number(pub.wins || 0),
          });
          setPendingGoogleUser(null);
        } else {
          setProfile(null);
          setPendingGoogleUser(user);
        }
      } catch (error) {
        console.error('Failed to load profile:', error);
        setPendingGoogleUser(user);
        setProfile(null);
      } finally {
        setLoadingProfile(false);
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  // Fetch user's matches, persisted tournaments, and leaderboard once authenticated with profile
  useEffect(() => {
    if (!authReady || !firebaseUser || !profile) return;

    let cancelled = false;
    const uid = firebaseUser.uid;

    async function loadUserData() {
      setLoadingMatches(true);
      try {
        const matchesQuery = query(
          collection(db, 'users', uid, 'myMatches'),
          where('userId', '==', uid),
          limit(50)
        );
        const snap = await getDocs(matchesQuery);
        if (!cancelled) {
          const loaded: MyMatchRecord[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                userId: String(data.userId),
                tournamentId: String(data.tournamentId),
                tournamentTitle: String(data.tournamentTitle),
                mode: data.mode,
                mapName: String(data.mapName),
                format: String(data.format),
                entryFee: Number(data.entryFee || 0),
                prizePool: Number(data.prizePool || 0),
                startTimeLabel: String(data.startTimeLabel),
                ign: String(data.ign),
                ffUid: String(data.ffUid),
                status: data.status,
              } as MyMatchRecord;
            })
            .filter((m) => m.status !== 'cancelled');
          setMyMatches(loaded);
        }
      } catch (error) {
        if (!cancelled) {
          try {
            handleFirestoreError(error, OperationType.LIST, `users/${uid}/myMatches`);
          } catch {
            // logged with full diagnostic info
          }
        }
      } finally {
        if (!cancelled) setLoadingMatches(false);
      }

      // Load persisted tournaments if published by admin
      try {
        const tQuery = query(
          collection(db, 'tournaments'),
          where('status', 'in', ['upcoming', 'live', 'completed']),
          limit(30)
        );
        const tSnap = await getDocs(tQuery);
        if (!cancelled && !tSnap.empty) {
          const byId = new Map<string, TournamentItem>();
          INITIAL_TOURNAMENTS.forEach((item) => byId.set(item.id, item));
          tSnap.docs.forEach((d) => {
            const data = d.data();
            const fallback = byId.get(d.id);
            byId.set(d.id, {
              id: d.id,
              title: String(data.title),
              mode: data.mode,
              mapName: String(data.mapName),
              format: data.format,
              entryFee: Number(data.entryFee || 0),
              prizePool: Number(data.prizePool || 0),
              perKill: Number(data.perKill || 0),
              maxSlots: Number(data.maxSlots || 48),
              registeredCount: Number(data.registeredCount || 0),
              startTimeLabel: String(data.startTimeLabel),
              status: data.status,
              imageKey: data.imageKey || 'bermuda',
              roomReady: Boolean(data.roomReady),
              roomId: data.roomId ? String(data.roomId) : undefined,
              featured: Boolean(data.featured),
              rules: fallback?.rules || [
                'Mobile devices only. Emulators are not permitted.',
                'Room ID and password open 15 minutes before match start.',
              ],
              prizeBreakdown: fallback?.prizeBreakdown || [
                { place: '1st Place', reward: `₹${Math.round(Number(data.prizePool || 0) * 0.6)}` },
              ],
              persistedInDb: true,
            });
          });
          setTournaments(Array.from(byId.values()));
        }
      } catch {
        // Fallback to curated catalog if tournaments aren't published yet
      }

      // Load public leaderboard if published
      try {
        const lQuery = query(
          collection(db, 'leaderboard'),
          where('points', '>=', 0),
          orderBy('points', 'desc'),
          limit(25)
        );
        const lSnap = await getDocs(lQuery);
        if (!cancelled && !lSnap.empty) {
          setLeaderboard(
            lSnap.docs.map((d) => {
              const data = d.data();
              return {
                userId: String(data.userId),
                ign: String(data.ign),
                ffUid: String(data.ffUid),
                wins: Number(data.wins || 0),
                kills: Number(data.kills || 0),
                points: Number(data.points || 0),
              };
            })
          );
        }
      } catch {
        // Keep curated defaults
      }

      // Load wallet summary, payment methods, and player requests
      setLoadingWallet(true);
      try {
        const walletRef = doc(db, 'users', uid, 'wallet', 'summary');
        const walletSnap = await getDoc(walletRef);
        if (!cancelled) {
          if (walletSnap.exists()) {
            const wd = walletSnap.data();
            setWallet({
              userId: uid,
              availableBalance: Number(wd.availableBalance || 0),
              totalDeposited: Number(wd.totalDeposited || 0),
              totalWinnings: Number(wd.totalWinnings || 0),
              totalWithdrawn: Number(wd.totalWithdrawn || 0),
            });
          } else {
            setWallet({
              userId: uid,
              availableBalance: 0,
              totalDeposited: 0,
              totalWinnings: 0,
              totalWithdrawn: 0,
            });
          }
        }

        const pmSnap = await getDocs(
          query(
            collection(db, 'users', uid, 'paymentMethods'),
            where('userId', '==', uid),
            limit(20)
          )
        );
        if (!cancelled) {
          setPaymentMethods(
            pmSnap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                userId: String(data.userId),
                methodType: data.methodType,
                accountHolder: String(data.accountHolder),
                accountValue: String(data.accountValue),
                bankCode: data.bankCode ? String(data.bankCode) : undefined,
                isDefault: Boolean(data.isDefault),
              };
            })
          );
        }

        const reqSnap = await getDocs(
          query(
            collection(db, 'walletRequests'),
            where('userId', '==', uid),
            limit(50)
          )
        );
        if (!cancelled) {
          const parsed: WalletRequestItem[] = reqSnap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              userId: String(data.userId),
              ign: String(data.ign),
              type: data.type,
              amount: Number(data.amount || 0),
              methodType: data.methodType,
              accountHolder: String(data.accountHolder),
              accountValue: String(data.accountValue),
              referenceId: data.referenceId ? String(data.referenceId) : undefined,
              status: data.status,
              adminNote: data.adminNote ? String(data.adminNote) : undefined,
              createdAtMs: data.createdAt?.toMillis?.() || 0,
            };
          });
          parsed.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
          setWalletRequests(parsed);
        }
      } catch (error) {
        if (!cancelled) {
          try {
            handleFirestoreError(error, OperationType.LIST, `users/${uid}/wallet`);
          } catch {
            // diagnostic logged
          }
        }
      } finally {
        if (!cancelled) setLoadingWallet(false);
      }

      if (isAdmin) {
        setLoadingAdminRequests(true);
        try {
          const allSnap = await getDocs(query(collection(db, 'walletRequests'), limit(100)));
          if (!cancelled) {
            const list: WalletRequestItem[] = allSnap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                userId: String(data.userId),
                ign: String(data.ign),
                type: data.type,
                amount: Number(data.amount || 0),
                methodType: data.methodType,
                accountHolder: String(data.accountHolder),
                accountValue: String(data.accountValue),
                referenceId: data.referenceId ? String(data.referenceId) : undefined,
                status: data.status,
                adminNote: data.adminNote ? String(data.adminNote) : undefined,
                createdAtMs: data.createdAt?.toMillis?.() || 0,
              };
            });
            list.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
            setAdminWalletRequests(list);
          }
        } catch {
          // ignore
        } finally {
          if (!cancelled) setLoadingAdminRequests(false);
        }
      }
    }

    loadUserData();
    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser, profile, isAdmin]);

  const joinedIds = useMemo(
    () => new Set(myMatches.map((m) => m.tournamentId)),
    [myMatches]
  );

  const handleCopyUid = useCallback(async () => {
    if (!profile) return;
    try {
      await navigator.clipboard.writeText(profile.ffUid);
      setCopiedUid(true);
      showToast(`Copied UID ${profile.ffUid}`);
      window.setTimeout(() => setCopiedUid(false), 1800);
    } catch {
      showToast('Copy failed. Select and copy your UID manually.', 'error');
    }
  }, [profile, showToast]);

  const handleJoinTournament = useCallback(
    async (tournament: TournamentItem) => {
      if (!firebaseUser || !profile) return;
      if (joinedIds.has(tournament.id)) return;
      if (tournament.registeredCount >= tournament.maxSlots) {
        showToast('This lobby is already full.', 'error');
        return;
      }

      setActionBusy(true);
      const uid = firebaseUser.uid;
      try {
        const batch = writeBatch(db);
        const myMatchRef = doc(db, 'users', uid, 'myMatches', tournament.id);

        batch.set(myMatchRef, {
          userId: uid,
          tournamentId: tournament.id,
          tournamentTitle: tournament.title,
          mode: tournament.mode,
          mapName: tournament.mapName,
          format: tournament.format,
          entryFee: tournament.entryFee,
          prizePool: tournament.prizePool,
          startTimeLabel: tournament.startTimeLabel,
          ign: profile.ign,
          ffUid: profile.ffUid,
          status: 'confirmed',
          registeredAt: serverTimestamp(),
        });

        if (tournament.persistedInDb) {
          const regRef = doc(db, 'tournaments', tournament.id, 'registrations', uid);
          const tourRef = doc(db, 'tournaments', tournament.id);
          batch.set(regRef, {
            userId: uid,
            tournamentId: tournament.id,
            ign: profile.ign,
            ffUid: profile.ffUid,
            status: 'confirmed',
            registeredAt: serverTimestamp(),
          });
          batch.update(tourRef, {
            registeredCount: tournament.registeredCount + 1,
          });
        }

        await batch.commit();

        const newRecord: MyMatchRecord = {
          userId: uid,
          tournamentId: tournament.id,
          tournamentTitle: tournament.title,
          mode: tournament.mode,
          mapName: tournament.mapName,
          format: tournament.format,
          entryFee: tournament.entryFee,
          prizePool: tournament.prizePool,
          startTimeLabel: tournament.startTimeLabel,
          ign: profile.ign,
          ffUid: profile.ffUid,
          status: 'confirmed',
        };

        setMyMatches((prev) => [newRecord, ...prev]);
        setTournaments((prev) =>
          prev.map((t) =>
            t.id === tournament.id
              ? { ...t, registeredCount: Math.min(t.maxSlots, t.registeredCount + 1) }
              : t
          )
        );
        setSelectedTournament((prev) =>
          prev && prev.id === tournament.id
            ? { ...prev, registeredCount: Math.min(prev.maxSlots, prev.registeredCount + 1) }
            : prev
        );
        showToast(`Slot confirmed for ${tournament.title}`);
      } catch (error) {
        showToast('Could not confirm your slot. Please try again.', 'error');
        try {
          handleFirestoreError(error, OperationType.WRITE, `users/${uid}/myMatches/${tournament.id}`);
        } catch {
          // structured diagnostic logged
        }
      } finally {
        setActionBusy(false);
      }
    },
    [firebaseUser, profile, joinedIds, showToast]
  );

  const handleCancelTournament = useCallback(
    async (tournament: TournamentItem) => {
      if (!firebaseUser) return;
      setActionBusy(true);
      const uid = firebaseUser.uid;
      try {
        const batch = writeBatch(db);
        const myMatchRef = doc(db, 'users', uid, 'myMatches', tournament.id);
        batch.delete(myMatchRef);

        if (tournament.persistedInDb) {
          const regRef = doc(db, 'tournaments', tournament.id, 'registrations', uid);
          const tourRef = doc(db, 'tournaments', tournament.id);
          batch.delete(regRef);
          batch.update(tourRef, {
            registeredCount: Math.max(0, tournament.registeredCount - 1),
          });
        }

        await batch.commit();

        setMyMatches((prev) => prev.filter((m) => m.tournamentId !== tournament.id));
        setTournaments((prev) =>
          prev.map((t) =>
            t.id === tournament.id
              ? { ...t, registeredCount: Math.max(0, t.registeredCount - 1) }
              : t
          )
        );
        setSelectedTournament((prev) =>
          prev && prev.id === tournament.id
            ? { ...prev, registeredCount: Math.max(0, prev.registeredCount - 1) }
            : prev
        );
        showToast(`Left ${tournament.title}`);
      } catch (error) {
        showToast('Could not cancel registration. Please try again.', 'error');
        try {
          handleFirestoreError(error, OperationType.DELETE, `users/${uid}/myMatches/${tournament.id}`);
        } catch {
          // structured diagnostic logged
        }
      } finally {
        setActionBusy(false);
      }
    },
    [firebaseUser, showToast]
  );

  const handleSaveProfile = useCallback(
    async (updates: { fullName: string; ign: string; ffUid: string; phone: string }) => {
      if (!firebaseUser || !profile) return;
      const uid = firebaseUser.uid;
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', uid, 'private', 'info'), {
          fullName: updates.fullName,
          phone: updates.phone,
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'users', uid, 'public', 'profile'), {
          ign: updates.ign,
          ffUid: updates.ffUid,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();

        setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
        showToast('Player profile updated');
      } catch (error) {
        showToast('Failed to update profile. Please try again.', 'error');
        try {
          handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
        } catch {
          // diagnostic logged
        }
      }
    },
    [firebaseUser, profile, showToast]
  );

  const handleSyncCatalog = useCallback(async () => {
    if (!isAdmin) return;
    setSyncingCatalog(true);
    try {
      const batch = writeBatch(db);
      INITIAL_TOURNAMENTS.forEach((t) => {
        const payload: Record<string, unknown> = {
          title: t.title,
          mode: t.mode,
          mapName: t.mapName,
          format: t.format,
          entryFee: t.entryFee,
          prizePool: t.prizePool,
          perKill: t.perKill,
          maxSlots: t.maxSlots,
          registeredCount: t.registeredCount,
          startTimeLabel: t.startTimeLabel,
          status: t.status,
          imageKey: t.imageKey,
          roomReady: t.roomReady,
          featured: t.featured,
        };
        if (t.roomId) payload.roomId = t.roomId;
        batch.set(doc(db, 'tournaments', t.id), payload);
      });

      DEFAULT_LEADERBOARD.forEach((row) => {
        batch.set(doc(db, 'leaderboard', row.userId), {
          userId: row.userId,
          ign: row.ign,
          ffUid: row.ffUid,
          wins: row.wins,
          kills: row.kills,
          points: row.points,
        });
      });

      await batch.commit();
      setTournaments((prev) => prev.map((t) => ({ ...t, persistedInDb: true })));
      showToast('Tournament catalog published to Firestore');
    } catch (error) {
      showToast('Could not publish catalog.', 'error');
      try {
        handleFirestoreError(error, OperationType.WRITE, 'tournaments');
      } catch {
        // diagnostic logged
      }
    } finally {
      setSyncingCatalog(false);
    }
  }, [isAdmin, showToast]);

  const handleSaveTournament = useCallback(
    async (
      id: string,
      payload: Omit<TournamentItem, 'id' | 'rules' | 'prizeBreakdown' | 'persistedInDb'>,
      isNew: boolean
    ) => {
      if (!isAdmin) return;
      try {
        const cleanDoc: Record<string, unknown> = {
          title: payload.title,
          mode: payload.mode,
          mapName: payload.mapName,
          format: payload.format,
          entryFee: payload.entryFee,
          prizePool: payload.prizePool,
          perKill: payload.perKill,
          maxSlots: payload.maxSlots,
          registeredCount: payload.registeredCount,
          startTimeLabel: payload.startTimeLabel,
          status: payload.status,
          imageKey: payload.imageKey,
          roomReady: payload.roomReady,
          featured: payload.featured,
        };
        if (payload.roomId) cleanDoc.roomId = payload.roomId;

        await setDoc(doc(db, 'tournaments', id), cleanDoc);

        setTournaments((prev) => {
          const existingItem = prev.find((t) => t.id === id);
          const merged: TournamentItem = {
            ...payload,
            id,
            rules: existingItem?.rules || [
              'Mobile devices only; emulators are not permitted.',
              'Room ID and password unlock inside My Matches once released.',
              'Join your assigned lobby slot before match start.',
            ],
            prizeBreakdown: existingItem?.prizeBreakdown || [
              { place: '1st Place', reward: `₹${Math.round(payload.prizePool * 0.55)}` },
              { place: '2nd Place', reward: `₹${Math.round(payload.prizePool * 0.3)}` },
              { place: '3rd Place', reward: `₹${Math.round(payload.prizePool * 0.15)}` },
            ],
            persistedInDb: true,
          };
          if (isNew || !existingItem) return [merged, ...prev];
          return prev.map((t) => (t.id === id ? merged : t));
        });

        showToast(isNew ? `Created ${payload.title}` : `Updated ${payload.title}`);
      } catch (error) {
        showToast('Could not save tournament listing.', 'error');
        try {
          handleFirestoreError(error, OperationType.WRITE, `tournaments/${id}`);
        } catch {
          // diagnostic logged
        }
      }
    },
    [isAdmin, showToast]
  );

  const handleDeleteTournament = useCallback(
    async (tournament: TournamentItem) => {
      if (!isAdmin) return;
      try {
        if (tournament.persistedInDb) {
          await deleteDoc(doc(db, 'tournaments', tournament.id));
        }
        setTournaments((prev) => prev.filter((t) => t.id !== tournament.id));
        if (selectedTournament?.id === tournament.id) setSelectedTournament(null);
        showToast(`Deleted ${tournament.title}`);
      } catch (error) {
        showToast('Could not delete match.', 'error');
        try {
          handleFirestoreError(error, OperationType.DELETE, `tournaments/${tournament.id}`);
        } catch {
          // diagnostic logged
        }
      }
    },
    [isAdmin, selectedTournament, showToast]
  );

  const handleUpdateStatus = useCallback(
    async (tournament: TournamentItem, status: TournamentStatus) => {
      if (!isAdmin) return;
      try {
        if (tournament.persistedInDb) {
          await updateDoc(doc(db, 'tournaments', tournament.id), { status });
        }
        setTournaments((prev) =>
          prev.map((t) => (t.id === tournament.id ? { ...t, status } : t))
        );
        setSelectedTournament((prev) =>
          prev && prev.id === tournament.id ? { ...prev, status } : prev
        );
        showToast(`${tournament.title} marked as ${status}`);
      } catch (error) {
        showToast('Could not update match status.', 'error');
        try {
          handleFirestoreError(error, OperationType.UPDATE, `tournaments/${tournament.id}`);
        } catch {
          // diagnostic logged
        }
      }
    },
    [isAdmin, showToast]
  );

  const handleSaveRoomCredentials = useCallback(
    async (tournament: TournamentItem, creds: RoomCredentials, roomReady: boolean) => {
      if (!isAdmin) return;
      try {
        const batch = writeBatch(db);
        const tourRef = doc(db, 'tournaments', tournament.id);

        const baseDoc: Record<string, unknown> = {
          title: tournament.title,
          mode: tournament.mode,
          mapName: tournament.mapName,
          format: tournament.format,
          entryFee: tournament.entryFee,
          prizePool: tournament.prizePool,
          perKill: tournament.perKill,
          maxSlots: tournament.maxSlots,
          registeredCount: tournament.registeredCount,
          startTimeLabel: tournament.startTimeLabel,
          status: tournament.status,
          imageKey: tournament.imageKey,
          roomReady,
          roomId: creds.roomId,
          featured: tournament.featured,
        };
        batch.set(tourRef, baseDoc);

        const credPayload: Record<string, unknown> = {
          roomId: creds.roomId,
          roomPassword: creds.roomPassword,
          updatedAt: serverTimestamp(),
        };
        if (creds.serverRegion) credPayload.serverRegion = creds.serverRegion;
        if (creds.instructions) credPayload.instructions = creds.instructions;

        batch.set(doc(db, 'tournaments', tournament.id, 'roomCredentials', 'info'), credPayload);
        await batch.commit();

        setTournaments((prev) =>
          prev.map((t) =>
            t.id === tournament.id
              ? { ...t, roomReady, roomId: creds.roomId, persistedInDb: true }
              : t
          )
        );
        setSelectedTournament((prev) =>
          prev && prev.id === tournament.id
            ? { ...prev, roomReady, roomId: creds.roomId, persistedInDb: true }
            : prev
        );
        showToast(
          roomReady
            ? `Room ${creds.roomId} shared with joined players`
            : `Saved draft room details for ${tournament.title}`
        );
      } catch (error) {
        showToast('Could not save room credentials.', 'error');
        try {
          handleFirestoreError(
            error,
            OperationType.WRITE,
            `tournaments/${tournament.id}/roomCredentials/info`
          );
        } catch {
          // diagnostic logged
        }
      }
    },
    [isAdmin, showToast]
  );

  const handleAddPaymentMethod = useCallback(
    async (payload: {
      methodType: PaymentMethodType;
      accountHolder: string;
      accountValue: string;
      bankCode?: string;
      isDefault: boolean;
    }) => {
      if (!firebaseUser) return;
      const uid = firebaseUser.uid;
      const id = `pm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      try {
        const batch = writeBatch(db);
        if (payload.isDefault) {
          paymentMethods
            .filter((m) => m.isDefault)
            .forEach((m) => {
              batch.update(doc(db, 'users', uid, 'paymentMethods', m.id), { isDefault: false });
            });
        }
        const docData: Record<string, unknown> = {
          userId: uid,
          methodType: payload.methodType,
          accountHolder: payload.accountHolder,
          accountValue: payload.accountValue,
          isDefault: payload.isDefault || paymentMethods.length === 0,
          createdAt: serverTimestamp(),
        };
        if (payload.bankCode) docData.bankCode = payload.bankCode;
        batch.set(doc(db, 'users', uid, 'paymentMethods', id), docData);
        await batch.commit();

        setPaymentMethods((prev) => {
          const cleared = payload.isDefault ? prev.map((m) => ({ ...m, isDefault: false })) : prev;
          return [
            {
              id,
              userId: uid,
              methodType: payload.methodType,
              accountHolder: payload.accountHolder,
              accountValue: payload.accountValue,
              bankCode: payload.bankCode,
              isDefault: payload.isDefault || prev.length === 0,
            },
            ...cleared,
          ];
        });
        showToast(`${payload.methodType} payment method saved`);
      } catch (error) {
        showToast('Could not save payment method.', 'error');
        try {
          handleFirestoreError(error, OperationType.WRITE, `users/${uid}/paymentMethods/${id}`);
        } catch {
          // logged
        }
      }
    },
    [firebaseUser, paymentMethods, showToast]
  );

  const handleSetDefaultMethod = useCallback(
    async (method: PaymentMethodItem) => {
      if (!firebaseUser) return;
      const uid = firebaseUser.uid;
      try {
        const batch = writeBatch(db);
        paymentMethods.forEach((m) => {
          if (m.id === method.id && !m.isDefault) {
            batch.update(doc(db, 'users', uid, 'paymentMethods', m.id), { isDefault: true });
          } else if (m.id !== method.id && m.isDefault) {
            batch.update(doc(db, 'users', uid, 'paymentMethods', m.id), { isDefault: false });
          }
        });
        await batch.commit();
        setPaymentMethods((prev) => prev.map((m) => ({ ...m, isDefault: m.id === method.id })));
        showToast(`${method.methodType} set as default`);
      } catch {
        showToast('Could not update default method.', 'error');
      }
    },
    [firebaseUser, paymentMethods, showToast]
  );

  const handleDeletePaymentMethod = useCallback(
    async (methodId: string) => {
      if (!firebaseUser) return;
      const uid = firebaseUser.uid;
      try {
        await deleteDoc(doc(db, 'users', uid, 'paymentMethods', methodId));
        setPaymentMethods((prev) => prev.filter((m) => m.id !== methodId));
        showToast('Payment method removed');
      } catch {
        showToast('Could not remove payment method.', 'error');
      }
    },
    [firebaseUser, showToast]
  );

  const handleCreateDeposit = useCallback(
    async (payload: {
      amount: number;
      methodType: PaymentMethodType;
      accountHolder: string;
      accountValue: string;
      referenceId: string;
    }) => {
      if (!firebaseUser || !profile) return;
      const uid = firebaseUser.uid;
      const reqId = `dep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      try {
        const batch = writeBatch(db);
        // Ensure wallet summary doc exists (zero-initialized if first time)
        const walletRef = doc(db, 'users', uid, 'wallet', 'summary');
        const walletSnap = await getDoc(walletRef);
        if (!walletSnap.exists()) {
          batch.set(walletRef, {
            userId: uid,
            availableBalance: 0,
            totalDeposited: 0,
            totalWinnings: 0,
            totalWithdrawn: 0,
            updatedAt: serverTimestamp(),
          });
        }
        batch.set(doc(db, 'walletRequests', reqId), {
          userId: uid,
          ign: profile.ign,
          type: 'deposit',
          amount: payload.amount,
          methodType: payload.methodType,
          accountHolder: payload.accountHolder,
          accountValue: payload.accountValue,
          referenceId: payload.referenceId,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();

        const created: WalletRequestItem = {
          id: reqId,
          userId: uid,
          ign: profile.ign,
          type: 'deposit',
          amount: payload.amount,
          methodType: payload.methodType,
          accountHolder: payload.accountHolder,
          accountValue: payload.accountValue,
          referenceId: payload.referenceId,
          status: 'pending',
          createdAtMs: Date.now(),
        };
        setWalletRequests((prev) => [created, ...prev]);
        if (isAdmin) setAdminWalletRequests((prev) => [created, ...prev]);
        showToast(`Deposit request of ₹${payload.amount.toLocaleString('en-IN')} submitted`);
      } catch (error) {
        showToast('Could not submit deposit request.', 'error');
        try {
          handleFirestoreError(error, OperationType.WRITE, `walletRequests/${reqId}`);
        } catch {
          // logged
        }
      }
    },
    [firebaseUser, profile, isAdmin, showToast]
  );

  const handleCreateWithdrawal = useCallback(
    async (payload: { amount: number; method: PaymentMethodItem }) => {
      if (!firebaseUser || !profile) return;
      const uid = firebaseUser.uid;
      const reqId = `wd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      try {
        await setDoc(doc(db, 'walletRequests', reqId), {
          userId: uid,
          ign: profile.ign,
          type: 'withdrawal',
          amount: payload.amount,
          methodType: payload.method.methodType,
          accountHolder: payload.method.accountHolder,
          accountValue: payload.method.accountValue,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const created: WalletRequestItem = {
          id: reqId,
          userId: uid,
          ign: profile.ign,
          type: 'withdrawal',
          amount: payload.amount,
          methodType: payload.method.methodType,
          accountHolder: payload.method.accountHolder,
          accountValue: payload.method.accountValue,
          status: 'pending',
          createdAtMs: Date.now(),
        };
        setWalletRequests((prev) => [created, ...prev]);
        if (isAdmin) setAdminWalletRequests((prev) => [created, ...prev]);
        showToast(`Withdrawal request of ₹${payload.amount.toLocaleString('en-IN')} submitted`);
      } catch (error) {
        showToast('Withdrawal could not be submitted. Verify your balance.', 'error');
        try {
          handleFirestoreError(error, OperationType.WRITE, `walletRequests/${reqId}`);
        } catch {
          // logged
        }
      }
    },
    [firebaseUser, profile, isAdmin, showToast]
  );

  const handleCancelWalletRequest = useCallback(
    async (req: WalletRequestItem) => {
      if (!firebaseUser) return;
      try {
        await deleteDoc(doc(db, 'walletRequests', req.id));
        setWalletRequests((prev) => prev.filter((r) => r.id !== req.id));
        if (isAdmin) setAdminWalletRequests((prev) => prev.filter((r) => r.id !== req.id));
        showToast('Request cancelled');
      } catch {
        showToast('Could not cancel request.', 'error');
      }
    },
    [firebaseUser, isAdmin, showToast]
  );

  const handleReviewWalletRequest = useCallback(
    async (req: WalletRequestItem, decision: 'approved' | 'rejected', note: string) => {
      if (!isAdmin) return;
      const trimmedNote = note.trim();
      try {
        if (decision === 'rejected') {
          const updateData: Record<string, unknown> = {
            status: 'rejected',
            updatedAt: serverTimestamp(),
          };
          if (trimmedNote) updateData.adminNote = trimmedNote;
          await updateDoc(doc(db, 'walletRequests', req.id), updateData);
        } else {
          const walletRef = doc(db, 'users', req.userId, 'wallet', 'summary');
          const snap = await getDoc(walletRef);
          const cur = snap.exists()
            ? snap.data()
            : { availableBalance: 0, totalDeposited: 0, totalWinnings: 0, totalWithdrawn: 0 };
          const curBal = Number(cur.availableBalance || 0);
          const curDep = Number(cur.totalDeposited || 0);
          const curWin = Number(cur.totalWinnings || 0);
          const curWith = Number(cur.totalWithdrawn || 0);

          if (req.type === 'withdrawal' && curBal < req.amount) {
            showToast('Player does not have enough balance for this withdrawal.', 'error');
            return;
          }

          const nextSummary = {
            userId: req.userId,
            availableBalance: req.type === 'deposit' ? curBal + req.amount : curBal - req.amount,
            totalDeposited: req.type === 'deposit' ? curDep + req.amount : curDep,
            totalWinnings: curWin,
            totalWithdrawn: req.type === 'withdrawal' ? curWith + req.amount : curWith,
            updatedAt: serverTimestamp(),
          };

          const batch = writeBatch(db);
          const updateData: Record<string, unknown> = {
            status: 'approved',
            updatedAt: serverTimestamp(),
          };
          if (trimmedNote) updateData.adminNote = trimmedNote;
          batch.update(doc(db, 'walletRequests', req.id), updateData);
          batch.set(walletRef, nextSummary);
          await batch.commit();

          if (firebaseUser && req.userId === firebaseUser.uid) {
            setWallet({
              userId: req.userId,
              availableBalance: nextSummary.availableBalance,
              totalDeposited: nextSummary.totalDeposited,
              totalWinnings: nextSummary.totalWinnings,
              totalWithdrawn: nextSummary.totalWithdrawn,
            });
          }
        }

        const applyDecision = (list: WalletRequestItem[]) =>
          list.map((r) =>
            r.id === req.id
              ? { ...r, status: decision, adminNote: trimmedNote || r.adminNote }
              : r
          );
        setAdminWalletRequests(applyDecision);
        setWalletRequests(applyDecision);
        showToast(
          decision === 'approved'
            ? `Approved ${req.type} of ₹${req.amount.toLocaleString('en-IN')}`
            : `Rejected ${req.type} request`
        );
      } catch (error) {
        showToast('Could not process wallet request.', 'error');
        try {
          handleFirestoreError(error, OperationType.UPDATE, `walletRequests/${req.id}`);
        } catch {
          // logged
        }
      }
    },
    [isAdmin, firebaseUser, showToast]
  );

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
    setActiveTab('home');
    setSelectedTournament(null);
    showToast('Signed out');
  }, [showToast]);

  if (!authReady || loadingProfile) {
    return (
      <div className="min-h-screen bg-[#0B0C0E] text-[#F5F6F8] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-6 h-6 text-[#F97316] animate-spin" />
        <p className="text-sm text-[#9AA1AC]">Loading EmberDrop...</p>
      </div>
    );
  }

  if (!firebaseUser || !profile) {
    return (
      <>
        <Toast toast={toast} onDismiss={() => setToast(null)} />
        <AuthScreen
          pendingGoogleUser={pendingGoogleUser}
          onAuthenticated={(newProfile) => {
            setProfile(newProfile);
            setPendingGoogleUser(null);
            showToast(`Welcome to EmberDrop, ${newProfile.ign}`);
          }}
          onCancelGoogleProfile={handleSignOut}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0C0E] text-[#F5F6F8] flex flex-col">
      <Toast toast={toast} onDismiss={() => setToast(null)} />

      <AppShellHeader
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        profile={profile}
        joinedCount={myMatches.length}
        walletBalance={wallet.availableBalance}
        isAdmin={isAdmin}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:py-8">
        {activeTab === 'home' && (
          <HomeView
            profile={profile}
            walletBalance={wallet.availableBalance}
            tournaments={tournaments}
            joinedIds={joinedIds}
            leaderboard={leaderboard}
            selectedMode={selectedMode}
            copiedUid={copiedUid}
            onCopyUid={handleCopyUid}
            onSelectMode={setSelectedMode}
            onSelectTournament={setSelectedTournament}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'tournaments' && (
          <TournamentsView
            tournaments={tournaments}
            joinedIds={joinedIds}
            isAdmin={isAdmin}
            syncingCatalog={syncingCatalog}
            onSelectTournament={setSelectedTournament}
            onSyncCatalog={handleSyncCatalog}
          />
        )}

        {activeTab === 'matches' && (
          <MyMatchesView
            matches={myMatches}
            tournaments={tournaments}
            isAdmin={isAdmin}
            loading={loadingMatches}
            onOpenTournament={(id) => {
              const found = tournaments.find((t) => t.id === id);
              if (found) setSelectedTournament(found);
            }}
            onBrowseTournaments={() => setActiveTab('tournaments')}
            onToast={showToast}
          />
        )}

        {activeTab === 'leaderboard' && (
          <LeaderboardView rows={leaderboard} currentUid={profile.ffUid} />
        )}

        {activeTab === 'wallet' && (
          <WalletView
            wallet={wallet}
            paymentMethods={paymentMethods}
            requests={walletRequests}
            loading={loadingWallet}
            onAddPaymentMethod={handleAddPaymentMethod}
            onSetDefaultMethod={handleSetDefaultMethod}
            onDeletePaymentMethod={handleDeletePaymentMethod}
            onCreateDeposit={handleCreateDeposit}
            onCreateWithdrawal={handleCreateWithdrawal}
            onCancelRequest={handleCancelWalletRequest}
          />
        )}

        {activeTab === 'manage' && isAdmin && (
          <ManageView
            tournaments={tournaments}
            walletRequests={adminWalletRequests}
            loadingWalletRequests={loadingAdminRequests}
            syncingCatalog={syncingCatalog}
            onSyncCatalog={handleSyncCatalog}
            onSaveTournament={handleSaveTournament}
            onDeleteTournament={handleDeleteTournament}
            onUpdateStatus={handleUpdateStatus}
            onSaveRoomCredentials={handleSaveRoomCredentials}
            onReviewWalletRequest={handleReviewWalletRequest}
            onToast={showToast}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            profile={profile}
            copiedUid={copiedUid}
            onCopyUid={handleCopyUid}
            onSaveProfile={handleSaveProfile}
            onSignOut={handleSignOut}
          />
        )}
      </main>

      <footer className="hidden lg:block border-t border-white/[0.06] py-6">
        <div className="max-w-7xl mx-auto px-8 flex items-center justify-between text-xs text-[#9AA1AC]">
          <span>EmberDrop · Free Fire Tournament Platform</span>
          <span>Play fair · Mobile devices only</span>
        </div>
      </footer>

      <TournamentDetailSheet
        tournament={selectedTournament}
        profile={profile}
        isJoined={selectedTournament ? joinedIds.has(selectedTournament.id) : false}
        isAdmin={isAdmin}
        busy={actionBusy}
        onClose={() => setSelectedTournament(null)}
        onJoin={handleJoinTournament}
        onCancel={handleCancelTournament}
        onToast={showToast}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <EmberDropApp />
    </ErrorBoundary>
  );
}
