import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '../common/AppIcon';
import {
  calculateExactAge,
  formatDateOfBirth,
  formatHeightCm,
  formatMarketValue,
  formatPositionDisplay,
  formatPreferredFoot,
  MarketValueInfo,
} from '../../utils/playerProfileHelper';

export interface PlayerPersonalInfoCardProps {
  nationality?: string | null;
  dateOfBirth?: string | null;
  age?: number | null;
  height?: string | number | null;
  pos?: string | null;
  preferredFoot?: string | null;
  currentTeamName?: string | null;
  currentTeamLogoUrl?: string | null;
  marketValue?: MarketValueInfo | null;
}

export const PlayerPersonalInfoCard: React.FC<PlayerPersonalInfoCardProps> = ({
  nationality,
  dateOfBirth,
  age,
  height,
  pos,
  preferredFoot,
  currentTeamName,
  currentTeamLogoUrl,
  marketValue,
}) => {
  const formattedDob = formatDateOfBirth(dateOfBirth);
  const formattedAge = calculateExactAge(dateOfBirth, age);
  const formattedHeight = formatHeightCm(height);
  const formattedFoot = formatPreferredFoot(preferredFoot);
  const formattedPos = formatPositionDisplay(pos);
  const mv = formatMarketValue(marketValue);

  return (
    <View style={styles.card}>
      {/* Tiêu đề khối */}
      <View style={styles.cardHeader}>
        <View style={styles.headerLeft}>
          <AppIcon name="user" size={16} color="#00E676" />
          <Text style={styles.cardTitle}>Thông tin cá nhân</Text>
        </View>
        <Text style={styles.sourceTag}>Hồ sơ chính thức</Text>
      </View>

      {/* Lưới 2 cột thông tin */}
      <View style={styles.grid}>
        {/* Cột 1 */}
        <View style={styles.column}>
          {/* Quốc tịch */}
          <View style={styles.infoRow}>
            <Text style={styles.label}>Quốc tịch</Text>
            <Text style={styles.value} numberOfLines={1}>
              {nationality && nationality.trim() ? nationality : 'Chưa có thông tin'}
            </Text>
          </View>

          {/* Ngày sinh */}
          <View style={styles.infoRow}>
            <Text style={styles.label}>Ngày sinh</Text>
            <Text style={styles.value} numberOfLines={1}>
              {formattedDob}
            </Text>
          </View>

          {/* Tuổi */}
          <View style={styles.infoRow}>
            <Text style={styles.label}>Tuổi</Text>
            <Text style={styles.value} numberOfLines={1}>
              {formattedAge}
            </Text>
          </View>

          {/* Chiều cao */}
          <View style={styles.infoRow}>
            <Text style={styles.label}>Chiều cao</Text>
            <Text style={styles.value} numberOfLines={1}>
              {formattedHeight}
            </Text>
          </View>
        </View>

        {/* Đường kẻ chia 2 cột */}
        <View style={styles.divider} />

        {/* Cột 2 */}
        <View style={styles.column}>
          {/* Vị trí thi đấu */}
          <View style={styles.infoRow}>
            <Text style={styles.label}>Vị trí thi đấu</Text>
            <Text style={[styles.value, styles.posValue]} numberOfLines={1}>
              {formattedPos}
            </Text>
          </View>

          {/* Chân thuận */}
          <View style={styles.infoRow}>
            <Text style={styles.label}>Chân thuận</Text>
            <Text style={styles.value} numberOfLines={1}>
              {formattedFoot}
            </Text>
          </View>

          {/* CLB hiện tại */}
          <View style={styles.infoRow}>
            <Text style={styles.label}>CLB hiện tại</Text>
            <View style={styles.clubValueRow}>
              {currentTeamLogoUrl ? (
                <Image
                  source={{ uri: currentTeamLogoUrl }}
                  style={styles.clubLogo}
                  resizeMode="contain"
                />
              ) : null}
              <Text style={styles.value} numberOfLines={1}>
                {currentTeamName && currentTeamName.trim()
                  ? currentTeamName
                  : 'Chưa có thông tin'}
              </Text>
            </View>
          </View>

          {/* Giá trị thị trường tóm tắt */}
          <View style={styles.infoRow}>
            <Text style={styles.label}>Giá trị ước tính</Text>
            <Text
              style={[
                styles.value,
                mv.hasValue ? styles.mvValueActive : styles.mvValueMuted,
              ]}
              numberOfLines={1}
            >
              {mv.valueText}
            </Text>
          </View>
        </View>
      </View>

      {/* Khối chi tiết giá trị thị trường ước tính */}
      <View style={styles.mvBanner}>
        <View style={styles.mvRow}>
          <Text style={styles.mvTitle}>💰 Định giá thị trường:</Text>
          <Text style={mv.hasValue ? styles.mvTextValue : styles.mvTextMuted}>
            {mv.valueText}
          </Text>
        </View>
        <Text style={styles.mvSubText}>{mv.subText}</Text>
        <Text style={styles.mvDisclaimer}>* {mv.disclaimer}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#262626',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#242424',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700',
  },
  sourceTag: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  column: {
    flex: 1,
    gap: 10,
  },
  divider: {
    width: 1,
    backgroundColor: '#262626',
    marginHorizontal: 10,
    alignSelf: 'stretch',
  },
  infoRow: {
    minHeight: 38,
    justifyContent: 'center',
  },
  label: {
    color: '#888888',
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 2,
  },
  value: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '700',
  },
  posValue: {
    color: '#38BDF8',
  },
  clubValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  clubLogo: {
    width: 14,
    height: 14,
  },
  mvValueActive: {
    color: '#00E676',
    fontWeight: '800',
  },
  mvValueMuted: {
    color: '#94A3B8',
    fontWeight: '500',
  },
  mvBanner: {
    marginTop: 12,
    paddingTop: 10,
    paddingHorizontal: 10,
    paddingBottom: 8,
    backgroundColor: '#161616',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#242424',
  },
  mvRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mvTitle: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
  mvTextValue: {
    color: '#00E676',
    fontSize: 13,
    fontWeight: '800',
  },
  mvTextMuted: {
    color: '#64748B',
    fontSize: 12,
  },
  mvSubText: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 3,
  },
  mvDisclaimer: {
    color: '#555555',
    fontSize: 10.5,
    fontStyle: 'italic',
    marginTop: 4,
  },
});
