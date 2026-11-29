import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

export interface RatingColorConfig {
  bg: string;
  text: string;
  label: string;
}

/**
 * Xác định màu sắc và nhãn hiển thị cho điểm số cầu thủ theo đúng quy tắc:
 * - Từ 8.0: Xanh lá đậm.
 * - Từ 7.0 đến dưới 8.0: Xanh lá.
 * - Từ 6.0 đến dưới 7.0: Vàng.
 * - Dưới 6.0: Đỏ.
 * - Chưa có điểm hoặc dự bị chưa vào sân: Xám, hiển thị "—".
 */
export const getRatingColorConfig = (
  rating?: number | null,
  hasPlayed: boolean = true
): RatingColorConfig => {
  if (!hasPlayed || rating == null || typeof rating !== 'number' || isNaN(rating)) {
    return {
      bg: '#2A2E33',
      text: '#94A3B8',
      label: '—',
    };
  }

  const val = Number(rating);
  const label = val.toFixed(1);

  if (val >= 8.0) {
    return {
      bg: '#059669', // Xanh lá đậm (Emerald 600)
      text: '#FFFFFF',
      label,
    };
  }

  if (val >= 7.0) {
    return {
      bg: '#10B981', // Xanh lá (Emerald 500)
      text: '#0D1117',
      label,
    };
  }

  if (val >= 6.0) {
    return {
      bg: '#F59E0B', // Vàng (Amber 500)
      text: '#0D1117',
      label,
    };
  }

  return {
    bg: '#DC2626', // Đỏ (Red 600)
    text: '#FFFFFF',
    label,
  };
};

interface PlayerRatingBadgeProps {
  rating?: number | null;
  size?: 'small' | 'medium';
  hasPlayed?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const PlayerRatingBadge: React.FC<PlayerRatingBadgeProps> = ({
  rating,
  size = 'small',
  hasPlayed = true,
  style,
}) => {
  const { bg, text, label } = getRatingColorConfig(rating, hasPlayed);
  const isSmall = size === 'small';

  return (
    <View
      style={[
        styles.badgeBase,
        isSmall ? styles.badgeSmall : styles.badgeMedium,
        { backgroundColor: bg },
        style,
      ]}
    >
      <Text
        style={[
          styles.textBase,
          isSmall ? styles.textSmall : styles.textMedium,
          { color: text },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badgeBase: {
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 3,
  },
  badgeSmall: {
    minWidth: 20,
    height: 13,
    paddingHorizontal: 3,
    borderRadius: 3.5,
  },
  badgeMedium: {
    minWidth: 28,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 4.5,
  },
  textBase: {
    fontWeight: '800',
    textAlign: 'center',
  },
  textSmall: {
    fontSize: 8.5,
    lineHeight: 10,
  },
  textMedium: {
    fontSize: 10.5,
    lineHeight: 13,
  },
});
