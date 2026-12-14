import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, StatusBar, StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { SelectedPlayerPayload } from './src/components/club/ClubSquadTab';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { FavoritesProvider } from './src/context/FavoritesContext';
import { AuthScreen } from './src/screens/AuthScreen';
import { ClubDetailScreen } from './src/screens/ClubDetailScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { MatchDetailScreen } from './src/screens/MatchDetailScreen';
import { OtpVerifyScreen } from './src/screens/OtpVerifyScreen';
import { PlayerDetailScreen } from './src/screens/PlayerDetailScreen';
import { fetchMatchesWithStatus } from './src/services/footballApi';
import { Match } from './src/types/football';

type RouteEntry =
  | { type: 'MATCH'; match: Match }
  | { type: 'CLUB'; teamId: number; teamName: string; logoUrl?: string }
  | { type: 'PLAYER'; player: SelectedPlayerPayload };

type PendingOtpState = {
  email: string;
  mode: 'signup' | 'recovery';
} | null;

function AppContent() {
  const { session, loading: authLoading } = useAuth();
  const [pendingOtp, setPendingOtp] = useState<PendingOtpState>(null);
  const [isGuest, setIsGuest] = useState(false);

  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [routeStack, setRouteStack] = useState<RouteEntry[]>([]);

  useEffect(() => {
    if (session) {
      setPendingOtp(null);
      setIsGuest(false);
      setRouteStack([]);
    }
  }, [session]);

  const handleRequireAuth = useCallback(() => {
    setIsGuest(false);
  }, []);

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
  }, [session, pendingOtp, routeStack.length, popRoute]);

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
        onRequireAuth={handleRequireAuth}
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
        onRequireAuth={handleRequireAuth}
      />
    );
  }

  return (
    <HomeScreen
      matches={matches}
      loading={loading}
      refreshing={refreshing}
      loadError={loadError}
      onRefresh={() => loadMatches(true)}
      onRetry={() => loadMatches(false)}
      onSelectMatch={(match) => pushRoute({ type: 'MATCH', match })}
      onSelectClub={(teamId, teamName, logoUrl) =>
        pushRoute({ type: 'CLUB', teamId, teamName, logoUrl })
      }
      onSelectPlayer={(player) => pushRoute({ type: 'PLAYER', player })}
      onRequireAuth={handleRequireAuth}
    />
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <FavoritesProvider>
          <AppContent />
        </FavoritesProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  authContainer: { flex: 1, backgroundColor: '#111412' },
  authLoadingContainer: {
    flex: 1,
    backgroundColor: '#111412',
    justifyContent: 'center',
    alignItems: 'center',
  },
});