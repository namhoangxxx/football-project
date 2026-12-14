import { supabase } from '../config/supabase';
import { VotePick } from './matchVoteService';
import { fetchAllProfilesMap } from './profileService';

export interface MatchCommentItem {
  id: string;
  event_id: string;
  user_id: string;
  authorName: string;
  userPick: VotePick | null;
  content: string;
  created_at: string;
}

export interface MatchNoteRecord {
  id: string;
  event_id: string;
  note: string;
  updated_at: string;
}

export async function fetchMatchComments(eventId: string): Promise<MatchCommentItem[]> {
  const cleanId = String(eventId);
  const [commentsRes, votesRes, profilesMap] = await Promise.all([
    supabase
      .from('match_comments')
      .select('id, event_id, user_id, content, created_at')
      .eq('event_id', cleanId)
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('match_votes')
      .select('user_id, pick')
      .eq('event_id', cleanId),
    fetchAllProfilesMap(),
  ]);

  if (commentsRes.error) throw new Error(commentsRes.error.message);

  const voteMap: Record<string, VotePick> = {};
  for (const v of votesRes.data || []) {
    voteMap[String(v.user_id)] = v.pick as VotePick;
  }

  return (commentsRes.data || []).map((c) => {
    const uid = String(c.user_id);
    return {
      id: String(c.id),
      event_id: String(c.event_id),
      user_id: uid,
      authorName: profilesMap[uid] || `Thành viên #${uid.slice(0, 5)}`,
      userPick: voteMap[uid] || null,
      content: String(c.content),
      created_at: String(c.created_at),
    };
  });
}

export async function postMatchComment(
  userId: string,
  eventId: string,
  content: string
): Promise<void> {
  const { error } = await supabase.from('match_comments').insert({
    user_id: userId,
    event_id: String(eventId),
    content: content.trim(),
  });
  if (error) throw new Error(error.message);
}

export async function deleteMatchComment(userId: string, commentId: string): Promise<void> {
  const { error } = await supabase
    .from('match_comments')
    .delete()
    .eq('id', commentId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function fetchMatchNote(
  userId: string,
  eventId: string
): Promise<MatchNoteRecord | null> {
  const { data, error } = await supabase
    .from('user_match_notes')
    .select('id, event_id, note, updated_at')
    .eq('user_id', userId)
    .eq('event_id', String(eventId))
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as MatchNoteRecord) || null;
}

export async function fetchAllUserNotes(userId: string): Promise<MatchNoteRecord[]> {
  const { data, error } = await supabase
    .from('user_match_notes')
    .select('id, event_id, note, updated_at')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });

  if (error) return [];
  return (data as MatchNoteRecord[]) || [];
}

export async function saveMatchNote(
  userId: string,
  eventId: string,
  note: string
): Promise<MatchNoteRecord | null> {
  const trimmed = note.trim();
  if (!trimmed) {
    const { error } = await supabase
      .from('user_match_notes')
      .delete()
      .eq('user_id', userId)
      .eq('event_id', String(eventId));
    if (error) throw new Error(error.message);
    return null;
  }

  const { data, error } = await supabase
    .from('user_match_notes')
    .upsert(
      {
        user_id: userId,
        event_id: String(eventId),
        note: trimmed,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,event_id' }
    )
    .select('id, event_id, note, updated_at')
    .single();

  if (error) throw new Error(error.message);
  return data as MatchNoteRecord;
}