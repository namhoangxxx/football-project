import { supabase } from '../config/supabase';

export interface UserProfile {
  user_id: string;
  nickname: string | null;
  default_league: string;
  updated_at: string;
}

export function getDisplayName(
  nickname?: string | null,
  email?: string | null,
  fallbackId?: string
): string {
  const cleanNick = (nickname || '').trim();
  if (cleanNick) return cleanNick;
  if (email && email.includes('@')) return email.split('@')[0];
  if (fallbackId) return `Thành viên #${fallbackId.slice(0, 5)}`;
  return 'Thành viên';
}

export async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('user_id, nickname, default_league, updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as UserProfile) || null;
}

export async function fetchAllProfilesMap(): Promise<Record<string, string>> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('user_id, nickname');

  if (error) return {};
  const map: Record<string, string> = {};
  for (const row of data || []) {
    if (row.user_id && row.nickname) {
      map[String(row.user_id)] = String(row.nickname).trim();
    }
  }
  return map;
}

export async function saveUserProfile(
  userId: string,
  nickname: string,
  defaultLeague: string
): Promise<UserProfile> {
  const { data, error } = await supabase
    .from('user_profiles')
    .upsert(
      {
        user_id: userId,
        nickname: nickname.trim() || null,
        default_league: defaultLeague || 'ALL',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    )
    .select('user_id, nickname, default_league, updated_at')
    .single();

  if (error) throw new Error(error.message);
  return data as UserProfile;
}