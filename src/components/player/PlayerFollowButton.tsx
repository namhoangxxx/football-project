import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useFavorites } from '../../context/FavoritesContext';

interface PlayerFollowButtonProps {
  playerName: string;
  teamName?: string;
  onRequireAuth?: () => void;
}

export const PlayerFollowButton: React.FC<PlayerFollowButtonProps> = ({
  playerName,
  teamName,
  onRequireAuth,
}) => {
  const { isFavorite, toggleFavorite } = useFavorites();
  const keyId = `${playerName.trim().toLowerCase()}::${(teamName || '').trim().toLowerCase()}`;
  const followed = isFavorite('PLAYER', keyId);

  return (
    <TouchableOpacity
      style={[styles.btn, followed && styles.btnActive]}
      activeOpacity={0.75}
      onPress={() =>
        toggleFavorite(
          'PLAYER',
          keyId,
          teamName ? `${playerName} (${teamName})` : playerName,
          onRequireAuth
        )
      }
    >
      <Text style={[styles.text, followed && styles.textActive]}>
        {followed ? '★ Đang theo dõi' : '☆ Theo dõi'}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  btn: {
    backgroundColor: '#222624',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#333A36',
  },
  btnActive: { backgroundColor: '#FACC1522', borderColor: '#FACC15' },
  text: { fontSize: 11, fontWeight: '700', color: '#CBD5E1' },
  textActive: { color: '#FACC15' },
});