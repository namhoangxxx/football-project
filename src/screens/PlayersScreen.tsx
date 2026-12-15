import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SelectedPlayerPayload } from '../components/club/ClubSquadTab';
import { AppIcon } from '../components/common/AppIcon';
import {
  fetchPlayerLeaderboard,
  PLAYER_LEAGUES,
  PlayerLeaderboardEntry,
  PlayerSortMode,
  sortPlayerLeaderboard,
} from '../services/playerLeaderboardService';
import { normalizePositionCode } from '../utils/playerPosition';
import { matchesSearchTokens } from '../utils/textNormalize';

export interface PlayersScreenProps {
  onSelectPlayer?: (player: SelectedPlayerPayload) => void;
  selectedLeague?: string;
  onLeagueChange?: (leagueCode: string) => void;
  hideLeagueSelector?: boolean;
}

  export const PlayersScreen: React.FC<PlayersScreenProps> = ({
    onSelectPlayer,
    selectedLeague: controlledLeague,
    onLeagueChange,
    hideLeagueSelector = false,
  }) => {
    const [internalLeague, setInternalLeague] = useState<string>('PL');
    const selectedLeague = controlledLeague ?? internalLeague;
    const setSelectedLeague = useCallback(
      (leagueCode: string) => {
        if (controlledLeague === undefined) {
          setInternalLeague(leagueCode);
        }
        onLeagueChange?.(leagueCode);
      },
      [controlledLeague, onLeagueChange]
    );
    const [sortMode, setSortMode] = useState<PlayerSortMode>('GOALS');
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [rawEntries, setRawEntries] = useState<PlayerLeaderboardEntry[]>([]);
    const [dataSource, setDataSource] = useState<'FOOTBALL_DATA' | 'SUPABASE_AGGREGATED'>('FOOTBALL_DATA');
    const [seasonLabel, setSeasonLabel] = useState<string>('Mùa giải 2024/2025');
    const [sourceNotice, setSourceNotice] = useState<string | undefined>();
    const [loading, setLoading] = useState<boolean>(true);
    const [refreshing, setRefreshing] = useState<boolean>(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    // Ref theo dõi league đang được chọn để chặn race condition khi đổi giải liên tục
    const activeLeagueRef = useRef<string>(selectedLeague);

    const loadData = useCallback(async (leagueCode: string, force = false) => {
      activeLeagueRef.current = leagueCode;
      if (force) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMessage(null);

      try {
        const res = await fetchPlayerLeaderboard(leagueCode, force);

        // Nếu người dùng đã chuyển sang giải khác trước khi request này hoàn thành, bỏ qua
        if (activeLeagueRef.current !== leagueCode) {
          return;
        }

        setSeasonLabel(res.seasonLabel || 'Mùa giải hiện tại');
        setSourceNotice(res.sourceNotice);
        if (res.source) {
          setDataSource(res.source);
        }

        if (res.error && res.entries.length === 0) {
          setErrorMessage(res.error);
          setRawEntries([]);
        } else {
          setRawEntries(res.entries);
          setErrorMessage(null);
        }
      } catch (err: any) {
        if (activeLeagueRef.current === leagueCode) {
          setErrorMessage('Không thể tải dữ liệu xếp hạng cầu thủ. Vui lòng thử lại.');
        }
      } finally {
        if (activeLeagueRef.current === leagueCode) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }, []);

    useEffect(() => {
      loadData(selectedLeague, false);
    }, [selectedLeague, loadData]);

    const handleRefresh = () => {
      loadData(selectedLeague, true);
    };

    // Lọc theo từ khóa tìm kiếm (tên cầu thủ hoặc CLB không dấu) và sắp xếp
    const displayedEntries = useMemo(() => {
      let list = rawEntries;

      if (searchQuery.trim().length > 0) {
        list = list.filter((p) =>
          matchesSearchTokens([p.name, p.teamName], searchQuery)
        );
      }

      return sortPlayerLeaderboard(list, sortMode);
    }, [rawEntries, searchQuery, sortMode]);

    const renderHeader = () => {
      const statTitle =
        sortMode === 'GOALS'
          ? 'Bàn thắng'
          : sortMode === 'ASSISTS'
            ? 'Kiến tạo'
            : 'Bàn / trận';

      return (
        <View style={styles.tableHeader}>
          <Text style={[styles.headerCell, styles.rankCol]}>#</Text>
          <Text style={[styles.headerCell, styles.nameCol]}>Cầu thủ & CLB</Text>
          <View style={styles.statCol}>
            <Text style={[styles.headerCell, styles.activeHeaderCell]}>
              {statTitle}
            </Text>
          </View>
        </View>
      );
    };

    const renderPlayerItem = ({
      item,
      index,
    }: {
      item: PlayerLeaderboardEntry;
      index: number;
    }) => {
      // Nếu sắp theo Bàn/trận mà thiếu mẫu số ra sân: hiển thị "—" và không gán thứ hạng
      const isRatioMode = sortMode === 'RATIO';
      const hasRatio = item.goalsPerMatch != null;
      const rankLabel = isRatioMode && !hasRatio ? '—' : String(index + 1);

      const isTop1 = index === 0 && (!isRatioMode || hasRatio);
      const isTop2 = index === 1 && (!isRatioMode || hasRatio);
      const isTop3 = index === 2 && (!isRatioMode || hasRatio);

      const ratioDisplay =
        item.goalsPerMatch != null ? item.goalsPerMatch.toFixed(2) : '—';
      const assistsDisplay = item.assists != null ? item.assists : '—';

      return (
        <TouchableOpacity
          style={styles.tableRow}
          activeOpacity={0.7}
          onPress={() =>
            onSelectPlayer?.({
              id: item.id,
              idSource: dataSource === 'FOOTBALL_DATA' ? 'FOOTBALL_DATA' : 'ESPN',
              name: item.name,
              teamName: item.teamName,
              teamLogoUrl: item.teamCrest,
              number: item.number ?? 0,
              pos: normalizePositionCode(item.position),
            })
          }
        >
          {/* Cột thứ hạng */}
          <View style={styles.rankCol}>
            {isTop1 ? (
              <View style={[styles.rankBadge, styles.top1Badge]}>
                <Text style={styles.rankTextTop}>1</Text>
              </View>
            ) : isTop2 ? (
              <View style={[styles.rankBadge, styles.top2Badge]}>
                <Text style={styles.rankTextTop}>2</Text>
              </View>
            ) : isTop3 ? (
              <View style={[styles.rankBadge, styles.top3Badge]}>
                <Text style={styles.rankTextTop}>3</Text>
              </View>
            ) : (
              <Text style={styles.rankTextNormal}>{rankLabel}</Text>
            )}
          </View>

          {/* Tên cầu thủ & CLB */}
          <View style={styles.nameCol}>
            <Text style={styles.playerName} numberOfLines={1}>
              {item.name}
            </Text>
            <View style={styles.teamSubRow}>
              {item.teamCrest ? (
                <Image source={{ uri: item.teamCrest }} style={styles.teamCrest} />
              ) : null}
              <Text style={styles.teamName} numberOfLines={1}>
                {item.teamName}
                {item.playedMatches != null && item.playedMatches > 0
                  ? ` • ${item.playedMatches} trận`
                  : ''}
              </Text>
            </View>
          </View>

          {/* Chỉ hiển thị duy nhất chỉ số của chế độ đang chọn */}
          <View style={styles.statCol}>
            {sortMode === 'GOALS' ? (
              <View style={styles.activePill}>
                <Text style={styles.activeStatValue}>{item.goals}</Text>
              </View>
            ) : sortMode === 'ASSISTS' ? (
              <View style={styles.activePill}>
                <Text
                  style={[
                    styles.activeStatValue,
                    item.assists == null && styles.missingValue,
                  ]}
                >
                  {assistsDisplay}
                </Text>
              </View>
            ) : (
              <View style={styles.activePill}>
                <Text
                  style={[
                    styles.activeStatValue,
                    styles.ratioValue,
                    !hasRatio && styles.missingValue,
                  ]}
                >
                  {ratioDisplay}
                </Text>
              </View>
            )}
          </View>
        </TouchableOpacity>
      );
    };

    return (
      <View style={styles.container}>
        {/* Bộ chọn giải đấu (cuộn ngang) */}
      {!hideLeagueSelector && (
        <View style={styles.leagueBar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.leagueScroll}
          >
            {PLAYER_LEAGUES.map((league) => {
              const isActive = selectedLeague === league.id;
              return (
                <TouchableOpacity
                  key={league.id}
                  style={[styles.leagueChip, isActive && styles.activeLeagueChip]}
                  onPress={() => setSelectedLeague(league.id)}
                >
                  <Text
                    style={[styles.leagueText, isActive && styles.activeLeagueText]}
                  >
                    {league.name}
                  </Text>
                </TouchableOpacity>
          );
            })}
        </ScrollView>
      </View>
    )
  }

  {/* Thanh tìm kiếm cầu thủ hoặc CLB */ }
  <View style={styles.searchBar}>
    <AppIcon name="search" size={14} color="#777" />
    <TextInput
      style={styles.searchInput}
      placeholder="Tìm cầu thủ hoặc CLB..."
      placeholderTextColor="#777"
      value={searchQuery}
      onChangeText={setSearchQuery}
      autoCapitalize="none"
      autoCorrect={false}
      clearButtonMode="while-editing"
    />
    {searchQuery.length > 0 && (
      <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
        <AppIcon name="close" size={14} color="#94A3B8" />
      </TouchableOpacity>
    )}
  </View>

  {/* Thanh điều khiển sắp xếp & Thông tin mùa giải */ }
  <View style={styles.controlHeader}>
    <View style={styles.seasonInfoRow}>
      <Text style={styles.seasonText}>📅 {seasonLabel}</Text>
      {sourceNotice ? (
        <Text style={styles.sourceNoticeText} numberOfLines={1}>
          {sourceNotice}
        </Text>
      ) : null}
    </View>

    <View style={styles.sortButtonsRow}>
      <Text style={styles.sortLabel}>Xếp theo:</Text>
      <TouchableOpacity
        style={[styles.sortBtn, sortMode === 'GOALS' && styles.activeSortBtn]}
        onPress={() => setSortMode('GOALS')}
      >
        <Text
          style={[styles.sortBtnText, sortMode === 'GOALS' && styles.activeSortBtnText]}
        >
          ⚽ Bàn thắng
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.sortBtn, sortMode === 'ASSISTS' && styles.activeSortBtn]}
        onPress={() => setSortMode('ASSISTS')}
      >
        <Text
          style={[styles.sortBtnText, sortMode === 'ASSISTS' && styles.activeSortBtnText]}
        >
          🎯 Kiến tạo
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.sortBtn, sortMode === 'RATIO' && styles.activeSortBtn]}
        onPress={() => setSortMode('RATIO')}
      >
        <Text
          style={[styles.sortBtnText, sortMode === 'RATIO' && styles.activeSortBtnText]}
        >
          ⚡ Bàn/trận
        </Text>
      </TouchableOpacity>
    </View>
  </View>

  {/* Nội dung danh sách / Trạng thái loading / Lỗi */ }
  {
    loading ? (
      <View style={styles.centerBox}>
        <ActivityIndicator size="large" color="#00E676" />
        <Text style={styles.loadingText}>Đang tải xếp hạng cầu thủ...</Text>
      </View>
    ) : errorMessage ? (
      <View style={styles.errorBox}>
        <AppIcon name="alert" size={24} color="#FF5252" />
        <Text style={styles.errorText}>{errorMessage}</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => loadData(selectedLeague, true)}
        >
          <Text style={styles.retryText}>Thử lại</Text>
        </TouchableOpacity>
      </View>
    ) : (
      <FlatList
        data={displayedEntries}
        keyExtractor={(item) => String(item.id)}
        ListHeaderComponent={renderHeader}
        stickyHeaderIndices={[0]}
        renderItem={renderPlayerItem}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#00E676"
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>
              {searchQuery.trim().length > 0
                ? 'Không tìm thấy cầu thủ phù hợp với từ khóa.'
                : 'Chưa có dữ liệu bảng xếp hạng cho giải đấu này.'}
            </Text>
          </View>
        }
        contentContainerStyle={styles.listContent}
      />
    )
  }
    </View >
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  leagueBar: {
    backgroundColor: '#161616',
    borderBottomWidth: 1,
    borderBottomColor: '#242424',
    paddingVertical: 8,
  },
  leagueScroll: {
    paddingHorizontal: 10,
    gap: 8,
  },
  leagueChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#1E1E1E',
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  activeLeagueChip: {
    backgroundColor: '#222826',
    borderColor: '#00E676',
  },
  leagueText: {
    color: '#888',
    fontSize: 12,
    fontWeight: '600',
  },
  activeLeagueText: {
    color: '#00E676',
    fontWeight: '700',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1A1A1A',
    marginHorizontal: 12,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#262626',
  },
  searchInput: {
    flex: 1,
    color: '#FFF',
    fontSize: 12.5,
    padding: 0,
  },
  controlHeader: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 6,
  },
  seasonInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  seasonText: {
    color: '#94A3B8',
    fontSize: 11.5,
    fontWeight: '700',
  },
  sourceNoticeText: {
    color: '#64748B',
    fontSize: 10.5,
    flex: 1,
    textAlign: 'right',
    marginLeft: 8,
  },
  sortButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sortLabel: {
    color: '#777',
    fontSize: 11,
    fontWeight: '600',
    marginRight: 2,
  },
  sortBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#1C1C1C',
    borderWidth: 1,
    borderColor: '#2C2C2C',
  },
  activeSortBtn: {
    backgroundColor: '#1F2E26',
    borderColor: '#00E676',
  },
  sortBtnText: {
    color: '#888',
    fontSize: 11,
    fontWeight: '600',
  },
  activeSortBtnText: {
    color: '#00E676',
    fontWeight: '700',
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#181818',
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#262626',
  },
  headerCell: {
    color: '#777',
    fontSize: 11,
    fontWeight: '700',
  },
  statHeaderText: {
    textAlign: 'center',
  },
  activeHeaderCell: {
    color: '#00E676',
  },
  headerBtnCol: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankCol: {
    width: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameCol: {
    flex: 1,
    paddingHorizontal: 6,
  },
  statCol: {
    width: 86,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activePill: {
    backgroundColor: 'rgba(0, 230, 118, 0.10)',
    borderColor: 'rgba(0, 230, 118, 0.28)',
    borderWidth: 1,
    borderRadius: 6,
    paddingVertical: 3,
    paddingHorizontal: 8,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inactivePill: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  ratioCol: {
    width: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1E1E1E',
  },
  rankBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  top1Badge: {
    backgroundColor: '#F59E0B',
  },
  top2Badge: {
    backgroundColor: '#64748B',
  },
  top3Badge: {
    backgroundColor: '#B45309',
  },
  rankTextTop: {
    color: '#0D1117',
    fontSize: 11,
    fontWeight: '800',
  },
  rankTextNormal: {
    color: '#777',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  playerName: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700',
  },
  teamSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    gap: 4,
  },
  teamCrest: {
    width: 13,
    height: 13,
    resizeMode: 'contain',
  },
  teamName: {
    color: '#888',
    fontSize: 11,
  },
  statValue: {
    color: '#E0E0E0',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  ratioValue: {
    fontSize: 12,
  },
  activeStatValue: {
    color: '#00E676',
    fontWeight: '800',
  },
  activeCellBg: {
    backgroundColor: 'rgba(0, 230, 118, 0.06)',
    borderRadius: 4,
  },
  missingValue: {
    color: '#64748B',
    fontWeight: '400',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 60,
  },
  loadingText: {
    color: '#888',
    fontSize: 12.5,
  },
  errorBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  errorText: {
    color: '#CBD5E1',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  retryButton: {
    backgroundColor: '#222826',
    borderWidth: 1,
    borderColor: '#00E676',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryText: {
    color: '#00E676',
    fontSize: 13,
    fontWeight: '700',
  },
  emptyContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    color: '#777',
    fontSize: 12.5,
    textAlign: 'center',
  },
  listContent: {
    paddingBottom: 24,
  },
});
