import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  FlatList,
  ListRenderItem,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { SelectedPlayerPayload } from './src/components/club/ClubSquadTab';
import { AppIcon } from './src/components/common/AppIcon';
import { MatchCard } from './src/components/common/MatchCard';
import { HomeHeaderTabs, HomeTabType } from './src/components/home/HomeHeaderTabs';
import { MatchFilterBar } from './src/components/home/MatchFilterBar';
import { PlayerSearchModal } from './src/components/player/PlayerSearchModal';
import { LEAGUE_FILTERS } from './src/constants/leagues';
import {
  isCancelledOrPostponedStatus,
  isFinishedStatus,
  isLiveStatus,
  isUpcomingStatus,
} from './src/constants/matchStatus';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { AuthScreen } from './src/screens/AuthScreen';
import { ClubDetailScreen } from './src/screens/ClubDetailScreen';
import { MatchDetailScreen } from './src/screens/MatchDetailScreen';
import { OtpVerifyScreen } from './src/screens/OtpVerifyScreen';
import { PlayerDetailScreen } from './src/screens/PlayerDetailScreen';
import { PlayersScreen } from './src/screens/PlayersScreen';
import { StandingsScreen } from './src/screens/StandingsScreen';
import { fetchMatchesWithStatus } from './src/services/footballApi';
import { Match } from './src/types/football';
import { matchesSearchTokens } from './src/utils/textNormalize';

type RouteEntry =
  | { type: 'MATCH'; match: Match }
  | { type: 'CLUB'; teamId: number; teamName: string; logoUrl?: string }
  | { type: 'PLAYER'; player: SelectedPlayerPayload };

type PendingOtpState = {
  email: string;
  mode: 'signup' | 'recovery';
} | null;

function AppContent() {
  const { session, user, loading: authLoading, signOut } = useAuth();
  const [pendingOtp, setPendingOtp] = useState<PendingOtpState>(null);
  const [isGuest, setIsGuest] = useState(false);

  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<HomeTabType>('FINISHED');
  const [selectedLeague, setSelectedLeague] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [playerSearchOpen, setPlayerSearchOpen] = useState(false);
  const [routeStack, setRouteStack] = useState<RouteEntry[]>([]);

  useEffect(() => {
    if (session) {
      setPendingOtp(null);
      setIsGuest(false);
      setRouteStack([]);
    }
  }, [session]);

  const pushRoute = useCallback((entry: RouteEntry) => {
    setRouteStack((prev) => [...prev, entry]);
  }, []);

  const popRoute = useCallback(() => {
    setRouteStack((prev) => prev.slice(0, -1));
  }, []);

  useEffect(() => {
    const onHardwareBackPress = () => {
      if (!session && pendingOtp) {
        setPendingOtp(null);
        return true;
      }

      if (playerSearchOpen) {
        setPlayerSearchOpen(false);
        return true;
      }

      if (routeStack.length > 0) {
        popRoute();
        return true;
      }

      return false;
    };

    const sub = BackHandler.addEventListener(
      'hardwareBackPress',
      onHardwareBackPress
    );

    return () => sub.remove();
  }, [session, pendingOtp, playerSearchOpen, routeStack.length, popRoute]);

  const loadMatches = useCallback(async (isPullRefresh = false) => {
    try {
      if (isPullRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setLoadError(null);

      const { matches: data, error } = await fetchMatchesWithStatus();
      setMatches(data || []);
      setLoadError(error);
    } catch (error) {
      console.error('Lỗi lấy dữ liệu trận đấu:', error);
      setLoadError('Không thể tải dữ liệu trận đấu. Vui lòng thử lại.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (session || isGuest) {
      loadMatches(false);
    }
  }, [session, isGuest, loadMatches]);

  const liveCount = useMemo(
    () => matches.filter((m) => isLiveStatus(m.status)).length,
    [matches]
  );

  const filteredMatches = useMemo(() => {
    const activeFilter = LEAGUE_FILTERS.find((f) => f.key === selectedLeague);

    return matches.filter((match) => {
      const isLive = isLiveStatus(match.status);
      const isUpcoming =
        isUpcomingStatus(match.status) ||
        isCancelledOrPostponedStatus(match.status);
      const isFinished = isFinishedStatus(match.status);

      if (activeTab === 'LIVE' && !isLive) return false;
      if (activeTab === 'UPCOMING' && !isUpcoming) return false;
      if (activeTab === 'FINISHED' && !isFinished) return false;

      if (activeFilter && activeFilter.keywords.length > 0) {
        const leagueLower = String(match.league || '').toLowerCase();

        if (!activeFilter.keywords.some((kw) => leagueLower.includes(kw))) {
          return false;
        }
      }

      if (searchQuery.trim().length > 0) {
        if (
          !matchesSearchTokens(
            [String(match.home_team || ''), String(match.away_team || '')],
            searchQuery
          )
        ) {
          return false;
        }
      }

      return true;
    });
  }, [matches, activeTab, selectedLeague, searchQuery]);

  const keyExtractor = useCallback(
    (item: Match) => String(item.event_id || item.id),
    []
  );

  const renderMatchItem: ListRenderItem<Match> = useCallback(
    ({ item }) => (
      <MatchCard
        item={item}
        onPress={() => pushRoute({ type: 'MATCH', match: item })}
      />
    ),
    [pushRoute]
  );

  const handleRefresh = useCallback(() => {
    loadMatches(true);
  }, [loadMatches]);

  const handleConfirmSignOut = () => {
    Alert.alert('Đăng xuất', `Bạn muốn đăng xuất khỏi tài khoản ${user?.email}?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Đăng xuất',
        style: 'destructive',
        onPress: () => signOut(),
      },
    ]);
  };

  if (authLoading) {
    return (
      <SafeAreaView style={styles.authLoadingContainer}>
        <StatusBar barStyle="light-content" />
        <ActivityIndicator size="large" color="#00E676" />
      </SafeAreaView>
    );
  }

  if (!session && !isGuest) {
    return (
      <SafeAreaView style={styles.authContainer}>
        <StatusBar barStyle="light-content" />

        {pendingOtp ? (
          <OtpVerifyScreen
            email={pendingOtp.email}
            mode={pendingOtp.mode}
            onBack={() => setPendingOtp(null)}
          />
        ) : (
          <AuthScreen
            onOtpSent={(email, mode) => setPendingOtp({ email, mode })}
            onContinueAsGuest={() => setIsGuest(true)}
          />
        )}
      </SafeAreaView>
    );
  }

  const activeRoute = routeStack[routeStack.length - 1];

  if (activeRoute?.type === 'PLAYER') {
    const p = activeRoute.player;

    return (
      <PlayerDetailScreen
        playerId={p.id}
        idSource={p.idSource}
        playerName={p.name}
        teamName={p.teamName}
        number={p.number}
        pos={p.pos}
        photoUrl={p.photoUrl}
        nationality={p.nationality}
        age={p.age}
        height={p.height}
        teamLogoUrl={p.teamLogoUrl}
        dateOfBirth={p.dateOfBirth}
        preferredFoot={p.preferredFoot}
        marketValue={p.marketValue}
        allMatches={matches}
        onBack={popRoute}
      />
    );
  }

  if (activeRoute?.type === 'MATCH') {
    return (
      <MatchDetailScreen
        match={activeRoute.match}
        allMatches={matches}
        onBack={popRoute}
        onSelectClub={(teamId, teamName, logoUrl) =>
          pushRoute({ type: 'CLUB', teamId, teamName, logoUrl })
        }
        onSelectPlayer={(player) => pushRoute({ type: 'PLAYER', player })}
      />
    );
  }

  if (activeRoute?.type === 'CLUB') {
    return (
      <ClubDetailScreen
        teamId={activeRoute.teamId}
        teamName={activeRoute.teamName}
        logoUrl={activeRoute.logoUrl}
        onBack={popRoute}
        onSelectMatch={(match) => pushRoute({ type: 'MATCH', match })}
        onSelectPlayer={(player) => pushRoute({ type: 'PLAYER', player })}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      <View style={styles.userBar}>
        <Text style={styles.userEmailText} numberOfLines={1}>
          {session ? user?.email : 'Chế độ Khách (Guest)'}
        </Text>

        {session ? (
          <TouchableOpacity
            style={styles.logoutBtn}
            activeOpacity={0.75}
            onPress={handleConfirmSignOut}
          >
            <Text style={styles.logoutBtnText}>Đăng xuất</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.loginPromptBtn}
            activeOpacity={0.75}
            onPress={() => setIsGuest(false)}
          >
            <Text style={styles.loginPromptBtnText}>Đăng nhập</Text>
          </TouchableOpacity>
        )}
      </View>

      <HomeHeaderTabs
        activeTab={activeTab}
        liveCount={liveCount}
        onSelectTab={setActiveTab}
      />

      <TouchableOpacity
        style={styles.playerSearchTrigger}
        activeOpacity={0.75}
        onPress={() => setPlayerSearchOpen(true)}
      >
        <AppIcon name="jersey" size={15} color="#00E676" />
        <Text style={styles.playerSearchText}>
          Tra cứu & So sánh Cầu thủ toàn giải...
        </Text>
        <AppIcon name="search" size={14} color="#64748B" />
      </TouchableOpacity>

      {activeTab === 'STANDINGS' ? (
        <StandingsScreen
          onSelectTeam={(teamId, teamName, logoUrl) =>
            pushRoute({ type: 'CLUB', teamId, teamName, logoUrl })
          }
        />
      ) : activeTab === 'PLAYERS' ? (
        <PlayersScreen
          onSelectPlayer={(player) => pushRoute({ type: 'PLAYER', player })}
        />
      ) : (
        <>
          <MatchFilterBar
            searchQuery={searchQuery}
            onChangeSearch={setSearchQuery}
            selectedLeague={selectedLeague}
            onSelectLeague={setSelectedLeague}
          />

          {loadError && matches.length > 0 && (
            <View style={styles.inlineErrorBanner}>
              <Text style={styles.inlineErrorText}>{loadError}</Text>
              <TouchableOpacity onPress={() => loadMatches(false)}>
                <Text style={styles.inlineRetryText}>Thử lại</Text>
              </TouchableOpacity>
            </View>
          )}

          {loading ? (
            <ActivityIndicator
              size="large"
              color="#00E676"
              style={styles.loader}
            />
          ) : loadError && matches.length === 0 ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{loadError}</Text>
              <TouchableOpacity
                style={styles.retryBtn}
                activeOpacity={0.75}
                onPress={() => loadMatches(false)}
              >
                <Text style={styles.retryBtnText}>Thử lại</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <FlatList
              data={filteredMatches}
              keyExtractor={keyExtractor}
              renderItem={renderMatchItem}
              contentContainerStyle={styles.listContainer}
              onRefresh={handleRefresh}
              refreshing={refreshing}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={10}
              maxToRenderPerBatch={10}
              windowSize={7}
              removeClippedSubviews
              ListEmptyComponent={
                <Text style={styles.emptyText}>
                  Không tìm thấy trận đấu phù hợp với bộ lọc hiện tại.
                </Text>
              }
            />
          )}
        </>
      )}

      {playerSearchOpen && (
        <PlayerSearchModal
          visible={playerSearchOpen}
          allMatches={matches}
          onClose={() => setPlayerSearchOpen(false)}
          onSelectPlayer={(p) => {
            setPlayerSearchOpen(false);

            pushRoute({
              type: 'PLAYER',
              player: {
                id: Number(String(p.id).replace(/\D/g, '')) || 0,
                idSource: 'ESPN',
                name: p.name,
                teamName: p.teamName,
                number: p.number,
                pos: p.pos,
              },
            });
          }}
        />
      )}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212' },
  authContainer: { flex: 1, backgroundColor: '#111412' },
  authLoadingContainer: {
    flex: 1,
    backgroundColor: '#111412',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#181818',
    borderBottomWidth: 1,
    borderBottomColor: '#262626',
  },
  userEmailText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
    marginRight: 12,
  },
  logoutBtn: {
    backgroundColor: '#262626',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#333333',
  },
  logoutBtnText: {
    color: '#FCA5A5',
    fontSize: 11,
    fontWeight: '700',
  },
  loginPromptBtn: {
    backgroundColor: '#00E676',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 6,
  },
  loginPromptBtnText: {
    color: '#0A140E',
    fontSize: 11,
    fontWeight: '800',
  },
  playerSearchTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1A1A1A',
    marginHorizontal: 12,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#262626',
  },
  playerSearchText: {
    flex: 1,
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
  inlineErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#2A1818',
    marginHorizontal: 12,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FF525244',
  },
  inlineErrorText: {
    color: '#FCA5A5',
    fontSize: 11.5,
    flex: 1,
    marginRight: 10,
  },
  inlineRetryText: {
    color: '#00E676',
    fontSize: 12,
    fontWeight: '700',
  },
  errorBox: {
    margin: 16,
    padding: 18,
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2E2E2E',
    alignItems: 'center',
    gap: 12,
  },
  errorText: {
    color: '#CBD5E1',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  retryBtn: {
    backgroundColor: '#00E676',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryBtnText: {
    color: '#121212',
    fontSize: 13,
    fontWeight: '700',
  },
  loader: { marginTop: 40 },
  listContainer: { padding: 12 },
  emptyText: {
    color: '#777777',
    textAlign: 'center',
    marginTop: 40,
    fontSize: 13,
  },
});