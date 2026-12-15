import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SelectedPlayerPayload } from '../components/club/ClubSquadTab';
import { AppIcon } from '../components/common/AppIcon';
import { StandingsTableRow } from '../components/standings/StandingsTableRow';
import {
  fetchLeagueStandingsWithStatus,
  STANDINGS_LEAGUES,
} from '../services/standingsService';
import { StandingRow } from '../types/football';
import { PlayersScreen } from './PlayersScreen';

const UEFA_LEAGUE_PHASE_CODES = new Set(['CL', 'EL', 'ECL']);

export type StandingsSubTab = 'TEAMS' | 'PLAYERS';

export interface StandingsScreenProps {
  onSelectTeam?: (teamId: number, teamName: string, logoUrl?: string) => void;
  onSelectPlayer?: (player: SelectedPlayerPayload) => void;
}

export const StandingsScreen: React.FC<StandingsScreenProps> = ({
  onSelectTeam,
  onSelectPlayer,
}) => {
  const [subTab, setSubTab] = useState<StandingsSubTab>('TEAMS');
  const [selectedLeague, setSelectedLeague] = useState('PL');
  const [standings, setStandings] = useState<StandingRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isUefaLeaguePhase = UEFA_LEAGUE_PHASE_CODES.has(selectedLeague);

  const loadStandings = useCallback(
    async (leagueCode: string, forceRefresh = false) => {
      if (forceRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      const res = await fetchLeagueStandingsWithStatus(leagueCode, forceRefresh);
      setStandings(res.rows);
      setError(res.error);
      setLoading(false);
      setRefreshing(false);
    },
    []
  );

  useEffect(() => {
    if (subTab !== 'TEAMS') return;
    let active = true;
    setLoading(true);
    setError(null);

    fetchLeagueStandingsWithStatus(selectedLeague).then((res) => {
      if (!active) return;
      setStandings(res.rows);
      setError(res.error);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [selectedLeague, subTab]);

  const renderHeader = () => (
    <View style={styles.tableHeader}>
      <Text style={[styles.headerCell, styles.posCol]}>#</Text>
      <Text style={[styles.headerCell, styles.teamCol]}>Đội bóng</Text>
      <Text style={styles.headerCell}>ST</Text>
      <Text style={styles.headerCell}>T</Text>
      <Text style={styles.headerCell}>H</Text>
      <Text style={styles.headerCell}>B</Text>
      <Text style={[styles.headerCell, styles.gdCol]}>HS</Text>
      <Text style={[styles.headerCell, styles.ptsCol]}>Đ</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.subTabContainer}>
        <TouchableOpacity
          style={[styles.subTabBtn, subTab === 'TEAMS' && styles.activeSubTabBtn]}
          activeOpacity={0.8}
          onPress={() => setSubTab('TEAMS')}
        >
          <AppIcon
            name="trophy"
            size={13}
            color={subTab === 'TEAMS' ? '#00E676' : '#888888'}
          />
          <Text style={[styles.subTabText, subTab === 'TEAMS' && styles.activeSubTabText]}>
            Đội bóng
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.subTabBtn, subTab === 'PLAYERS' && styles.activeSubTabBtn]}
          activeOpacity={0.8}
          onPress={() => setSubTab('PLAYERS')}
        >
          <AppIcon
            name="jersey"
            size={13}
            color={subTab === 'PLAYERS' ? '#00E676' : '#888888'}
          />
          <Text style={[styles.subTabText, subTab === 'PLAYERS' && styles.activeSubTabText]}>
            Cầu thủ
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.leagueBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.leagueScroll}
        >
          {STANDINGS_LEAGUES.map((league) => {
            const isActive = selectedLeague === league.id;
            return (
              <TouchableOpacity
                key={league.id}
                style={[styles.leagueChip, isActive && styles.activeLeagueChip]}
                onPress={() => setSelectedLeague(league.id)}
              >
                <Text style={[styles.leagueText, isActive && styles.activeLeagueText]}>
                  {league.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {subTab === 'PLAYERS' ? (
        <PlayersScreen
          selectedLeague={selectedLeague}
          onLeagueChange={setSelectedLeague}
          hideLeagueSelector
          onSelectPlayer={onSelectPlayer}
        />
      ) : (
        <>
          {error && standings.length > 0 && (
            <View style={styles.inlineErrorBanner}>
              <Text style={styles.inlineErrorText}>{error}</Text>
              <TouchableOpacity onPress={() => loadStandings(selectedLeague, true)}>
                <Text style={styles.inlineRetryText}>Thử lại</Text>
              </TouchableOpacity>
            </View>
          )}

          {loading ? (
            <ActivityIndicator size="large" color="#00E676" style={styles.loader} />
          ) : error && standings.length === 0 ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity
                style={styles.retryBtn}
                activeOpacity={0.75}
                onPress={() => loadStandings(selectedLeague, true)}
              >
                <Text style={styles.retryBtnText}>Thử lại</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <FlatList
              data={standings}
              keyExtractor={(item) => item.team.id.toString()}
              ListHeaderComponent={standings.length > 0 ? renderHeader : undefined}
              stickyHeaderIndices={standings.length > 0 ? [0] : undefined}
              onRefresh={() => loadStandings(selectedLeague, true)}
              refreshing={refreshing}
              renderItem={({ item }) => (
                <StandingsTableRow
                  item={item}
                  totalTeams={standings.length}
                  isUefaLeaguePhase={isUefaLeaguePhase}
                  onPress={() =>
                    onSelectTeam?.(item.team.id, item.team.name, item.team.crest)
                  }
                />
              )}
              ListEmptyComponent={
                <Text style={styles.emptyText}>Chưa có dữ liệu bảng xếp hạng.</Text>
              }
              ListFooterComponent={
                standings.length > 0 ? (
                  <View style={styles.legendFooter}>
                    <View style={styles.legendItem}>
                      <View style={[styles.dot, styles.dotGreen]} />
                      <Text style={styles.legendText}>
                        {isUefaLeaguePhase ? 'Vòng 1/8' : 'Champions League'}
                      </Text>
                    </View>
                    <View style={styles.legendItem}>
                      <View style={[styles.dot, styles.dotBlue]} />
                      <Text style={styles.legendText}>
                        {isUefaLeaguePhase ? 'Play-off' : 'Europa / Conference'}
                      </Text>
                    </View>
                    <View style={styles.legendItem}>
                      <View style={[styles.dot, styles.dotRed]} />
                      <Text style={styles.legendText}>
                        {isUefaLeaguePhase ? 'Bị loại' : 'Xuống hạng'}
                      </Text>
                    </View>
                  </View>
                ) : undefined
              }
            />
          )}
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212', marginTop: 8 },
  subTabContainer: {
    flexDirection: 'row',
    backgroundColor: '#1A1A1A',
    padding: 3,
    marginHorizontal: 12,
    marginBottom: 6,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#262626',
  },
  subTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 6.5,
    borderRadius: 6.5,
  },
  activeSubTabBtn: {
    backgroundColor: '#262C28',
    borderWidth: 1,
    borderColor: '#00E67655',
  },
  subTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#888888',
  },
  activeSubTabText: {
    color: '#00E676',
    fontWeight: '700',
  },
  leagueBar: { paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#242424' },
  leagueScroll: { paddingHorizontal: 12 },
  leagueChip: {
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#282828',
  },
  activeLeagueChip: { backgroundColor: '#00E676', borderColor: '#00E676' },
  leagueText: { fontSize: 11.5, fontWeight: '600', color: '#999999' },
  activeLeagueText: { color: '#121212', fontWeight: '700' },
  loader: { marginTop: 40 },
  inlineErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#2A1818',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#FF525244',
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
  retryBtn: {
    backgroundColor: '#00E676',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryBtnText: { color: '#121212', fontSize: 13, fontWeight: '700' },
  emptyText: { color: '#777777', textAlign: 'center', marginTop: 40, fontSize: 13 },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#161616',
    paddingVertical: 9,
    paddingLeft: 10,
    paddingRight: 10,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#2C2C2C',
  },
  headerCell: { fontSize: 11, fontWeight: '700', color: '#777777', textAlign: 'center', width: 25 },
  posCol: { width: 22 },
  teamCol: { flex: 1, textAlign: 'left', paddingLeft: 4 },
  gdCol: { width: 30 },
  ptsCol: { width: 32, color: '#00E676' },
  legendFooter: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotGreen: { backgroundColor: '#00E676' },
  dotBlue: { backgroundColor: '#38BDF8' },
  dotRed: { backgroundColor: '#FF5252' },
  legendText: { color: '#888888', fontSize: 11 },
});