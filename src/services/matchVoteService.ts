import { supabase } from '../config/supabase';

export type VotePick = 'HOME' | 'DRAW' | 'AWAY';

export interface MatchVoteSummary {
  homeCount: number;
  drawCount: number;
  awayCount: number;
  total: number;
  homePct: number;
  drawPct: number;
  awayPct: number;
  userPick: VotePick | null;
}

export interface UserVoteRecord {
  id: string;
  event_id: string;
  pick: VotePick;
  created_at: string;
}

export async function fetchMatchVoteSummary(
  eventId: string,
  userId?: string
): Promise<MatchVoteSummary> {
  const { data, error } = await supabase
    .from('match_votes')
    .select('user_id, pick')
    .eq('event_id', String(eventId));

  if (error) throw new Error(error.message);

  const rows = (data as Array<{ user_id: string; pick: VotePick }>) || [];
  let homeCount = 0;
  let drawCount = 0;
  let awayCount = 0;
  let userPick: VotePick | null = null;

  for (const r of rows) {
    if (r.pick === 'HOME') homeCount += 1;
    else if (r.pick === 'DRAW') drawCount += 1;
    else if (r.pick === 'AWAY') awayCount += 1;

    if (userId && r.user_id === userId) {
      userPick = r.pick;
    }
  }

  const total = homeCount + drawCount + awayCount;
  if (total === 0) {
    return {
      homeCount: 0,
      drawCount: 0,
      awayCount: 0,
      total: 0,
      homePct: 0,
      drawPct: 0,
      awayPct: 0,
      userPick,
    };
  }

  const homePct = Math.round((homeCount / total) * 100);
  const drawPct = Math.round((drawCount / total) * 100);
  const awayPct = Math.max(0, 100 - homePct - drawPct);

  return {
    homeCount,
    drawCount,
    awayCount,
    total,
    homePct,
    drawPct,
    awayPct,
    userPick,
  };
}

export async function submitMatchVote(
  userId: string,
  eventId: string,
  pick: VotePick
): Promise<void> {
  const { error } = await supabase.from('match_votes').upsert(
    {
      user_id: userId,
      event_id: String(eventId),
      pick,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,event_id' }
  );

  if (error) throw new Error(error.message);
}

export async function removeMatchVote(userId: string, eventId: string): Promise<void> {
  const { error } = await supabase
    .from('match_votes')
    .delete()
    .eq('user_id', userId)
    .eq('event_id', String(eventId));

  if (error) throw new Error(error.message);
}

export async function fetchUserVoteHistory(userId: string): Promise<UserVoteRecord[]> {
  const { data, error } = await supabase
    .from('match_votes')
    .select('id, event_id, pick, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data as UserVoteRecord[]) || [];
}