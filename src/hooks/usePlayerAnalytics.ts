import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildPlayerAnalyticsProfile } from '../services/playerAnalyticsEngine';
import {
  fetchPlayerProfileSummary,
  PlayerIdSource,
  PlayerProfileSummary,
} from '../services/playerService';
import { Match } from '../types/football';
import { normalizePositionCode } from '../utils/playerPosition';
import { MarketValueInfo } from '../utils/playerProfileHelper';

export interface UsePlayerAnalyticsParams {
  playerName: string;
  teamName: string;
  number?: number;
  pos?: string;
  allMatches: Match[];
  playerId?: number | string;
  idSource?: PlayerIdSource;
  extraMeta?: {
    photoUrl?: string;
    nationality?: string;
    age?: number;
    height?: string;
    teamLogoUrl?: string;
    dateOfBirth?: string;
    preferredFoot?: string;
    marketValue?: MarketValueInfo;
  };
}

export function usePlayerAnalytics(params: UsePlayerAnalyticsParams) {
  const {
    playerName,
    teamName,
    number = 0,
    pos = 'CM',
    allMatches,
    playerId,
    idSource,
    extraMeta,
  } = params;
  const officialPos = normalizePositionCode(pos);
  const [summary, setSummary] = useState<PlayerProfileSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Lưu extraMeta vào ref để tránh re-render lặp vô tận do dependency object
  const extraMetaRef = useRef(extraMeta);
  extraMetaRef.current = extraMeta;

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);

    // Timeout an toàn tối đa 4.5s để không bao giờ bị kẹt loading
    const safetyTimer = setTimeout(() => {
      setLoading(false);
    }, 4500);

    try {
      const res = await fetchPlayerProfileSummary(
        playerName,
        teamName,
        allMatches,
        number,
        officialPos,
        playerId,
        idSource,
        extraMetaRef.current
      );
      setSummary(res);
    } catch (err: any) {
      setError(err?.message || 'Không thể tải thông tin hồ sơ cầu thủ');
    } finally {
      clearTimeout(safetyTimer);
      setLoading(false);
    }
  }, [
    playerName,
    teamName,
    allMatches,
    number,
    officialPos,
    playerId,
    idSource,
  ]);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setError(null);

    // Timeout an toàn tối đa 4.5s
    const safetyTimer = setTimeout(() => {
      if (isMounted) {
        setLoading(false);
      }
    }, 4500);

    fetchPlayerProfileSummary(
      playerName,
      teamName,
      allMatches,
      number,
      officialPos,
      playerId,
      idSource,
      extraMetaRef.current
    )
      .then((res) => {
        if (isMounted) {
          setSummary(res);
          setLoading(false);
        }
      })
      .catch((err: any) => {
        if (isMounted) {
          setError(err?.message || 'Không thể tải thông tin hồ sơ cầu thủ');
          setLoading(false);
        }
      })
      .finally(() => {
        clearTimeout(safetyTimer);
        if (isMounted) {
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
      clearTimeout(safetyTimer);
    };
  }, [
    playerName,
    teamName,
    allMatches,
    number,
    officialPos,
    playerId,
    idSource,
  ]);

  const profile = useMemo(() => {
    const totalApps = summary ? summary.starts + summary.subAppearances : 0;
    const estMinutes = summary
      ? summary.starts * 82 + summary.subAppearances * 24
      : 0;

    return buildPlayerAnalyticsProfile(
      {
        name: summary?.fullName || playerName,
        teamName: summary?.teamName || teamName,
        number: summary?.number || number,
        pos: officialPos,
        recentMatches: summary?.recentMatches,
        rawStats:
          summary && totalApps > 0
            ? {
                appearances: totalApps,
                minutes: estMinutes > 0 ? estMinutes : undefined,
                goals: summary.goals,
                assists: summary.assists,
                yellow_cards: summary.yellowCards,
                red_cards: summary.redCards,
              }
            : undefined,
      },
      allMatches
    );
  }, [summary, playerName, teamName, number, officialPos, allMatches]);

  return { profile, summary, loading, error, refetch: loadProfile };
}
