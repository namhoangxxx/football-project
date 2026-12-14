import { supabase } from '../config/supabase';

export type FavoriteItemType = 'MATCH' | 'CLUB' | 'PLAYER';

export interface FavoriteRecord {
  id: string;
  user_id: string;
  item_type: FavoriteItemType;
  item_id: string;
  item_name: string | null;
  created_at: string;
}

export async function fetchUserFavorites(userId: string): Promise<FavoriteRecord[]> {
  const { data, error } = await supabase
    .from('user_favorites')
    .select('id, user_id, item_type, item_id, item_name, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data as FavoriteRecord[]) || [];
}

export async function addUserFavorite(
  userId: string,
  itemType: FavoriteItemType,
  itemId: string,
  itemName?: string
): Promise<FavoriteRecord> {
  const { data, error } = await supabase
    .from('user_favorites')
    .upsert(
      {
        user_id: userId,
        item_type: itemType,
        item_id: String(itemId),
        item_name: itemName || null,
      },
      { onConflict: 'user_id,item_type,item_id' }
    )
    .select('id, user_id, item_type, item_id, item_name, created_at')
    .single();

  if (error) throw new Error(error.message);
  return data as FavoriteRecord;
}

export async function removeUserFavorite(
  userId: string,
  itemType: FavoriteItemType,
  itemId: string
): Promise<void> {
  const { error } = await supabase
    .from('user_favorites')
    .delete()
    .eq('user_id', userId)
    .eq('item_type', itemType)
    .eq('item_id', String(itemId));

  if (error) throw new Error(error.message);
}