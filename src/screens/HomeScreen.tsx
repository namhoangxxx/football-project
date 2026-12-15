import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    BackHandler,
    FlatList,
    ListRenderItem,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SelectedPlayerPayload } from '../components/club/ClubSquadTab';
import { AppIcon } from '../components/common/AppIcon';
import { MatchCard } from '../components/common/MatchCard';
import { HomeHeaderTabs, HomeTabType } from '../components/home/HomeHeaderTabs';
import { LeaderboardModal } from '../components/home/LeaderboardModal';
import { MatchFilterBar } from '../components/home/MatchFilterBar';
import { ProfileModal } from '../components/home/ProfileModal';
import { UserTopBar } from '../components/home/UserTopBar';
import { PlayerSearchModal } from '../components/player/PlayerSearchModal';
import { LEAGUE_FILTERS } from '../constants/leagues';
import {
    isCancelledOrPostponedStatus,
    isFinishedStatus,
    isLiveStatus,
    isUpcomingStatus,
} from '../constants/matchStatus';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
import { useUserProfile } from '../context/UserProfileContext';
import { Match } from '../types/football';
import { matchesSearchTokens } from '../utils/textNormalize';
import { StandingsScreen } from './StandingsScreen';

interface HomeScreenProps {
  matches: Match[];
  loading: boolean;
  refreshing: boolean;
  loadError: string | null;
  initialTab?: HomeTabType;
  onTabChange?: (tab: HomeTabType) => void;
  onRefresh: () => void;
  onRetry: () => void;
  onSelectMatch: (match: Match, fromTab?: HomeTabType) => void;
  onSelectClub: (teamId: number, teamName: string, logoUrl?: string, fromTab?: HomeTabType) => void;
  onSelectPlayer: (player: SelectedPlayerPayload, fromTab?: HomeTabType) => void;
  onRequireAuth: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  matches,
  loading,
  refreshing,
  loadError,
  initialTab,
  onTabChange,
  onRefresh,
  onRetry,
  onSelectMatch,
  onSelectClub,
  onSelectPlayer,
  onRequireAuth,
}) => {
  const { session, user, signOut } = useAuth();
  const { favorites, isFavorite } = useFavorites();
  const { displayName, defaultLeague } = useUserProfile();

  const [activeTab, setActiveTab] = useState<HomeTabType>(initialTab || 'FINISHED');
  const [selectedLeague, setSelectedLeague] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [playerSearchOpen, setPlayerSearchOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);

  useEffect(() => {
    if (initialTab && initialTab !== activeTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab, activeTab]);

  const handleSelectTab = useCallback(
    (tab: HomeTabType) => {
      setActiveTab(tab);
      onTabChange?.(tab);
    },
    [onTabChange]
  );

  const findClubLogo = useCallback(
    (teamId: number, teamName: string): string | undefined => {
      const targetName = String(teamName || '').trim().toLowerCase();
      for (const m of matches) {
        if (teamId && Number(m.home_team_id) === Number(teamId) && m.home_icon) {
          return m.home_icon;
        }
        if (teamId && Number(m.away_team_id) === Number(teamId) && m.away_icon) {
          return m.away_icon;
        }
        if (targetName && String(m.home_team || '').trim().toLowerCase() === targetName && m.home_icon) {
          return m.home_icon;
        }
        if (targetName && String(m.away_team || '').trim().toLowerCase() === targetName && m.away_icon) {
          return m.away_icon;
        }
      }
      return undefined;
    },
    [matches]
  );

  useEffect(() => {
    if (session) {
      setSelectedLeague(defaultLeague || 'ALL');
    } else {
      setSelectedLeague('ALL');
    }
  }, [session, defaultLeague]);

  useEffect(() => {
    if (!playerSearchOpen) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setPlayerSearchOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [playerSearchOpen]);

  const liveCount = useMemo(
    () => matches.filter((m) => isLiveStatus(m.status)).length,
    [matches]
  );

  const filteredMatches = useMemo(() => {
    const activeFilter = LEAGUE_FILTERS.find((f) => f.key === selectedLeague);

    return matches.filter((match) => {
      const isLive = isLiveStatus(match.status);
      const isUpcoming =
        isUpcomingStatus(match.status) || isCancelledOrPostponedStatus(match.status);
      const isFinished = isFinishedStatus(match.status);

      if (activeTab === 'LIVE' && !isLive) return false;
      if (activeTab === 'UPCOMING' && !isUpcoming) return false;
      if (activeTab === 'FINISHED' && !isFinished) return false;

      if (selectedLeague === 'FAVORITES') {
        const matchId = String(match.event_id ?? match.id ?? '');
        const isMatchFav = matchId ? isFavorite('MATCH', matchId) : false;
        const isHomeFav = match.home_team_id
          ? isFavorite('CLUB', String(match.home_team_id))
          : false;
        const isAwayFav = match.away_team_id
          ? isFavorite('CLUB', String(match.away_team_id))
          : false;
        if (!isMatchFav && !isHomeFav && !isAwayFav) return false;
      } else if (activeFilter && activeFilter.keywords.length > 0) {
        const leagueLower = String(match.league || '').toLowerCase();
        if (!activeFilter.keywords.some((kw) => leagueLower.includes(kw))) return false;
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
  }, [matches, activeTab, selectedLeague, searchQuery, isFavorite]);

  const keyExtractor = useCallback(
    (item: Match) => String(item.event_id || item.id),
    []
  );

  const renderMatchItem: ListRenderItem<Match> = useCallback(
    ({ item }) => (
      <MatchCard
        item={item}
        onPress={() => onSelectMatch(item, activeTab)}
        onRequireAuth={onRequireAuth}
      />
    ),
    [onSelectMatch, onRequireAuth, activeTab]
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      <UserTopBar
        displayName={displayName}
        email={user?.email}
        isAuthenticated={Boolean(session)}
        onSignOut={signOut}
        onRequireAuth={onRequireAuth}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenLeaderboard={() => setLeaderboardOpen(true)}
      />

      <HomeHeaderTabs
        activeTab={activeTab}
        liveCount={liveCount}
        onSelectTab={handleSelectTab}
      />

      <TouchableOpacity
        style={styles.playerSearchTrigger}
        activeOpacity={0.75}
        onPress={() => setPlayerSearchOpen(true)}
      >
        <AppIcon name="jersey" size={15} color="#00E676" />
        <Text style={styles.playerSearchText}>Tra cứu & So sánh Cầu thủ toàn giải...</Text>
        <AppIcon name="search" size={14} color="#64748B" />
      </TouchableOpacity>

      {activeTab === 'STANDINGS' ? (
        <StandingsScreen
          onSelectTeam={(teamId, teamName, logoUrl) =>
            onSelectClub(teamId, teamName, logoUrl, activeTab)
          }
          onSelectPlayer={(player) => onSelectPlayer(player, activeTab)}
        />
      ) : (
        <>
          <MatchFilterBar
            searchQuery={searchQuery}
            onChangeSearch={setSearchQuery}
            selectedLeague={selectedLeague}
            onSelectLeague={setSelectedLeague}
            favoriteCount={favorites.length}
          />

          {loadError && matches.length > 0 && (
            <View style={styles.inlineErrorBanner}>
              <Text style={styles.inlineErrorText}>{loadError}</Text>
              <TouchableOpacity onPress={onRetry}>
                <Text style={styles.inlineRetryText}>Thử lại</Text>
              </TouchableOpacity>
            </View>
          )}

          {loading ? (
            <ActivityIndicator size="large" color="#00E676" style={styles.loader} />
          ) : loadError && matches.length === 0 ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{loadError}</Text>
              <TouchableOpacity
                style={styles.retryBtn}
                activeOpacity={0.75}
                onPress={onRetry}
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
              onRefresh={onRefresh}
              refreshing={refreshing}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={10}
              maxToRenderPerBatch={10}
              windowSize={7}
              removeClippedSubviews
              ListEmptyComponent={
                selectedLeague === 'FAVORITES' && !session ? (
                  <View style={styles.guestFavBox}>
                    <Text style={styles.guestFavTitle}>
                      Tính năng dành cho thành viên
                    </Text>
                    <Text style={styles.guestFavDesc}>
                      Bạn đang ở chế độ Khách. Đăng nhập để lưu và theo dõi nhanh các trận đấu, CLB yêu thích của bạn.
                    </Text>
                    <TouchableOpacity
                      style={styles.retryBtn}
                      activeOpacity={0.8}
                      onPress={onRequireAuth}
                    >
                      <Text style={styles.retryBtnText}>Đăng nhập ngay</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <Text style={styles.emptyText}>
                    {selectedLeague === 'FAVORITES'
                      ? 'Chưa có trận đấu hoặc CLB yêu thích nào ở mục này. Bấm biểu tượng ★ trên thẻ trận đấu để lưu.'
                      : 'Không tìm thấy trận đấu phù hợp với bộ lọc hiện tại.'}
                  </Text>
                )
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
            onSelectPlayer(
              {
                id: Number(String(p.id).replace(/\D/g, '')) || 0,
                name: p.name,
                teamName: p.teamName,
                number: p.number,
                pos: p.pos,
              },
              activeTab
            );
          }}
        />
      )}

      <LeaderboardModal
        visible={leaderboardOpen}
        matches={matches}
        onClose={() => setLeaderboardOpen(false)}
        onRequireAuth={onRequireAuth}
      />

      {session && (
        <ProfileModal
          visible={profileOpen}
          matches={matches}
          onClose={() => setProfileOpen(false)}
          onSelectClub={(teamId, teamName) =>
            onSelectClub(teamId, teamName, findClubLogo(teamId, teamName), activeTab)
          }
          onSelectPlayer={(player) => onSelectPlayer(player, activeTab)}
          onSelectMatch={(match) => onSelectMatch(match, activeTab)}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212' },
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
  playerSearchText: { flex: 1, color: '#94A3B8', fontSize: 12, fontWeight: '600' },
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
  inlineErrorText: { color: '#FCA5A5', fontSize: 11.5, flex: 1, marginRight: 10 },
  inlineRetryText: { color: '#00E676', fontSize: 12, fontWeight: '700' },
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
  errorText: { color: '#CBD5E1', fontSize: 13, textAlign: 'center', lineHeight: 19 },
  guestFavBox: {
    marginTop: 28,
    padding: 20,
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#282828',
    alignItems: 'center',
    gap: 10,
  },
  guestFavTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  guestFavDesc: { color: '#94A3B8', fontSize: 13, textAlign: 'center', lineHeight: 19 },
  retryBtn: {
    backgroundColor: '#00E676',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryBtnText: { color: '#121212', fontSize: 13, fontWeight: '700' },
  loader: { marginTop: 40 },
  listContainer: { padding: 12 },
  emptyText: {
    color: '#777777',
    textAlign: 'center',
    marginTop: 40,
    fontSize: 13,
    lineHeight: 20,
  },
});