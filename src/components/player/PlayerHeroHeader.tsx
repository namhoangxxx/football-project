import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { PlayerPositionCode, POS_META } from '../../utils/playerPosition';

interface PlayerHeroHeaderProps {
  name: string;
  teamName: string;
  teamLogoUrl?: string;
  number: number;
  pos: PlayerPositionCode;
  nationality?: string;
  age?: number;
  height?: string;
  photoUrl?: string;
}

export const PlayerHeroHeader: React.FC<PlayerHeroHeaderProps> = ({
  name,
  teamName,
  teamLogoUrl,
  number,
  pos,
  nationality,
  age,
  height,
  photoUrl,
}) => {
  const meta = POS_META[pos] || POS_META.CM;
  const [imageFailed, setImageFailed] = useState(false);

  const hasValidPhoto = Boolean(photoUrl && photoUrl.trim() && !imageFailed);

  return (
    <View style={styles.banner}>
      {hasValidPhoto ? (
        <Image
          source={{ uri: photoUrl! }}
          style={styles.avatarImg}
          onError={() => setImageFailed(true)}
        />
      ) : (
        <View style={styles.jerseyCircle}>
          <Text style={styles.jerseyNum}>{number || '-'}</Text>
        </View>
      )}

      {/* Tên cầu thủ đầy đủ */}
      <Text style={styles.playerName} numberOfLines={2}>
        {number ? `#${number} ` : ''}
        {name}
      </Text>

      {/* CLB hiện tại kèm logo */}
      <View style={styles.clubRow}>
        {teamLogoUrl ? (
          <Image
            source={{ uri: teamLogoUrl }}
            style={styles.clubLogo}
            resizeMode="contain"
          />
        ) : null}
        <Text style={styles.clubText} numberOfLines={1}>
          {teamName}
        </Text>
      </View>

      <View style={styles.metaRow}>
        <View style={[styles.posBadge, { borderColor: meta.color }]}>
          <Text style={[styles.posText, { color: meta.color }]}>
            {pos} • {meta.label}
          </Text>
        </View>
        {nationality ? <Text style={styles.bioChip}>{nationality}</Text> : null}
        {age ? <Text style={styles.bioChip}>{age} tuổi</Text> : null}
        {height ? <Text style={styles.bioChip}>{height}</Text> : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
    backgroundColor: '#161616',
    borderBottomWidth: 1,
    borderBottomColor: '#242424',
  },
  avatarImg: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#262626',
    borderWidth: 2,
    borderColor: '#00E676',
    marginBottom: 8,
  },
  jerseyCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#262626',
    borderWidth: 1.5,
    borderColor: '#00E676',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  jerseyNum: { color: '#00E676', fontSize: 20, fontWeight: '800' },
  playerName: {
    color: '#FFF',
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
  },
  clubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
    paddingHorizontal: 16,
  },
  clubLogo: {
    width: 15,
    height: 15,
  },
  clubText: {
    color: '#94A3B8',
    fontSize: 12.5,
    fontWeight: '500',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  posBadge: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
  },
  posText: { fontSize: 11, fontWeight: '700' },
  bioChip: {
    backgroundColor: '#242424',
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '600',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#333333',
  },
});
