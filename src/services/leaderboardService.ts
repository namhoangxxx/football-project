import { supabase } from '../config/supabase';
import { isFinishedStatus } from '../constants/matchStatus';
import { Match } from '../types/football';
import { VotePick } from './matchVoteService';
import { fetchAllProfilesMap } from './profileService';

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  nickname: string;
  points: number;
  correct: number;
  settled: number;
  totalVotes: number;
  accuracy: number;
  bestStreak: number;
}

export async function fetchPredictionLeaderboard(
  matches: Match[]
): Promise<LeaderboardEntry[]> {
  const [votesRes, profilesMap] = await Promise.all([
    supabase
      .from('match_votes')
      .select('user_id, event_id, pick, created_at')
      .order('created_at', { ascending: true }),
    fetchAllProfilesMap(),
  ]);

  if (votesRes.error) throw new Error(votesRes.error.message);

  const matchMap = new Map<string, Match>();
  for (const m of matches) {
    matchMap.set(String(m.event_id ?? m.id ?? ''), m);
  }

  const userVotes = new Map<
    string,
    Array<{ event_id: string; pick: VotePick; created_at: string }>
  >();

  for (const row of votesRes.data || []) {
    const uid = String(row.user_id);
    if (!userVotes.has(uid)) userVotes.set(uid, []);
    userVotes.get(uid)!.push({
      event_id: String(row.event_id),
      pick: row.pick as VotePick,
      created_at: String(row.created_at),
    });
  }

  const rawEntries: Omit<LeaderboardEntry, 'rank'>[] = [];

  userVotes.forEach((list, userId) => {
    let points = 0;
    let correct = 0;
    let settled = 0;
    let currentStreak = 0;
    let bestStreak = 0;

    for (const v of list) {
      const m = matchMap.get(v.event_id);
      if (!m || !isFinishedStatus(m.status) || m.home_score == null || m.away_score == null) {
        continue;
      }
      const h = Number(m.home_score);
      const a = Number(m.away_score);
      const actual: VotePick = h > a ? 'HOME' : h < a ? 'AWAY' : 'DRAW';

      settled += 1;
      if (v.pick === actual) {
        correct += 1;
        currentStreak += 1;
        bestStreak = Math.max(bestStreak, currentStreak);
        points += currentStreak >= 2 ? 4 : 3;
      } else {
        currentStreak = 0;
      }
    }

    const accuracy = settled > 0 ? Math.round((correct / settled) * 100) : 0;
    rawEntries.push({
      userId,
      nickname: profilesMap[userId] || `Chuyên gia #${userId.slice(0, 5)}`,
      points,
      correct,
      settled,
      totalVotes: list.length,
      accuracy,
      bestStreak,
    });
  });

  rawEntries.sort(
    (a, b) =>
      b.points - a.points ||
      b.accuracy - a.accuracy ||
      b.correct - a.correct ||
      b.totalVotes - a.totalVotes
  );

  return rawEntries.map((item, idx) => ({ ...item, rank: idx + 1 }));
}