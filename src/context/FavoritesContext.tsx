import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import {
    addUserFavorite,
    FavoriteItemType,
    FavoriteRecord,
    fetchUserFavorites,
    removeUserFavorite,
} from '../services/favoritesService';
import { useAuth } from './AuthContext';

interface FavoritesContextValue {
  favorites: FavoriteRecord[];
  loadingFavorites: boolean;
  isFavorite: (type: FavoriteItemType, id: string | number) => boolean;
  toggleFavorite: (
    type: FavoriteItemType,
    id: string | number,
    name?: string,
    onRequireAuth?: () => void
  ) => Promise<void>;
}

const FavoritesContext = createContext<FavoritesContextValue>({
  favorites: [],
  loadingFavorites: false,
  isFavorite: () => false,
  toggleFavorite: async () => {},
});

export const FavoritesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [favorites, setFavorites] = useState<FavoriteRecord[]>([]);
  const [loadingFavorites, setLoadingFavorites] = useState(false);

  useEffect(() => {
    let active = true;

    if (!user?.id) {
      setFavorites([]);
      return;
    }

    setLoadingFavorites(true);
    fetchUserFavorites(user.id)
      .then((rows) => {
        if (active) setFavorites(rows);
      })
      .catch((err) => {
        console.error('Lỗi tải danh sách yêu thích:', err);
      })
      .finally(() => {
        if (active) setLoadingFavorites(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const isFavorite = useCallback(
    (type: FavoriteItemType, id: string | number) => {
      const targetId = String(id);
      return favorites.some((f) => f.item_type === type && f.item_id === targetId);
    },
    [favorites]
  );

  const toggleFavorite = useCallback(
    async (
      type: FavoriteItemType,
      id: string | number,
      name?: string,
      onRequireAuth?: () => void
    ) => {
      if (!user?.id) {
        Alert.alert(
          'Tính năng dành cho thành viên',
          'Đăng nhập để lưu trận đấu, câu lạc bộ và cầu thủ yêu thích của bạn.',
          [
            { text: 'Để sau', style: 'cancel' },
            ...(onRequireAuth
              ? [{ text: 'Đăng nhập ngay', onPress: onRequireAuth }]
              : []),
          ]
        );
        return;
      }

      const targetId = String(id);
      const existed = favorites.some((f) => f.item_type === type && f.item_id === targetId);
      const snapshot = favorites;

      if (existed) {
        setFavorites((prev) =>
          prev.filter((f) => !(f.item_type === type && f.item_id === targetId))
        );
        try {
          await removeUserFavorite(user.id, type, targetId);
        } catch (err: any) {
          setFavorites(snapshot);
          Alert.alert('Lỗi', err?.message || 'Không thể bỏ yêu thích.');
        }
      } else {
        const tempRecord: FavoriteRecord = {
          id: `temp-${targetId}`,
          user_id: user.id,
          item_type: type,
          item_id: targetId,
          item_name: name || null,
          created_at: new Date().toISOString(),
        };
        setFavorites((prev) => [tempRecord, ...prev]);
        try {
          const saved = await addUserFavorite(user.id, type, targetId, name);
          setFavorites((prev) =>
            prev.map((f) => (f.id === tempRecord.id ? saved : f))
          );
        } catch (err: any) {
          setFavorites(snapshot);
          Alert.alert('Lỗi', err?.message || 'Không thể lưu yêu thích.');
        }
      }
    },
    [user?.id, favorites]
  );

  return (
    <FavoritesContext.Provider
      value={{ favorites, loadingFavorites, isFavorite, toggleFavorite }}
    >
      {children}
    </FavoritesContext.Provider>
  );
};

export const useFavorites = () => useContext(FavoritesContext);