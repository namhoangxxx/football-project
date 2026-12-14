import { Match } from '../src/types/football';
import { MatchEventItem } from '../src/types/matchDetail';
import { MatchTeamIdentities } from '../src/types/tactical';
import {
  buildMatchHighlights,
  compareTime,
  formatEventMinute,
  isDisallowedOrMissed,
  isGoalEvent,
  isOwnGoal,
  isPenaltyGoal,
  resolveCardType,
} from '../src/utils/matchHighlightsHelper';

describe('matchHighlightsHelper', () => {
  const dummyMatch: Match = {
    event_id: '12345',
    home_team: 'Nottingham',
    away_team: 'Chelsea',
    home_team_id: 100,
    away_team_id: 200,
    home_score: 3,
    away_score: 2,
    status: 'FINISHED',
  };

  const dummyIdentities: MatchTeamIdentities = {
    home: {
      footballDataId: 100,
      teamName: 'Nottingham',
      espnId: 393,
      espnName: 'Nottingham Forest',
    },
    away: {
      footballDataId: 200,
      teamName: 'Chelsea',
      espnId: 363,
      espnName: 'Chelsea',
    },
  };

  describe('formatEventMinute', () => {
    it('định dạng phút thi đấu thông thường chính xác', () => {
      expect(formatEventMinute({ elapsed: 23 })).toBe("23'");
      expect(formatEventMinute({ elapsed: 45 })).toBe("45'");
    });

    it('định dạng phút bù giờ chính xác', () => {
      expect(formatEventMinute({ elapsed: 45, extra: 2 })).toBe("45+2'");
      expect(formatEventMinute({ elapsed: 90, extra: 5 })).toBe("90+5'");
    });
  });

  describe('compareTime', () => {
    it('sắp xếp theo elapsed trước, sau đó theo extra (không phải chuỗi)', () => {
      // 45' < 45+1' < 45+2' < 46'
      expect(compareTime(45, 0, 45, 2)).toBeLessThan(0);
      expect(compareTime(45, 2, 45, 1)).toBeGreaterThan(0);
      expect(compareTime(45, 2, 46, 0)).toBeLessThan(0);
      expect(compareTime(9, 0, 45, 0)).toBeLessThan(0);
      // Chuỗi "9" > "45", nhưng số 9 < 45
      expect(compareTime(9, 0, 45, 0)).toBe(-36);
    });
  });

  describe('Phân loại sự kiện', () => {
    it('loại bỏ sút hỏng phạt đền và bàn thắng bị hủy', () => {
      expect(isDisallowedOrMissed('Goal', 'Penalty - Missed')).toBe(true);
      expect(isDisallowedOrMissed('Goal', 'Penalty - Saved')).toBe(true);
      expect(isDisallowedOrMissed('Var', 'Disallowed Goal')).toBe(true);
      expect(isDisallowedOrMissed('Goal', 'VAR: Goal Cancelled')).toBe(true);

      const missedPenaltyEvent: MatchEventItem = {
        time: { elapsed: 15 },
        team: { id: 393, name: 'Nottingham Forest' },
        player: { id: 1, name: 'Player X' },
        type: 'Goal',
        detail: 'Penalty - Missed',
      };
      expect(isGoalEvent(missedPenaltyEvent)).toBe(false);
    });

    it('nhận diện phạt đền thành công (P)', () => {
      const penEvent: MatchEventItem = {
        time: { elapsed: 30 },
        team: { id: 393, name: 'Nottingham Forest' },
        player: { id: 2, name: 'Morgan Gibbs-White' },
        type: 'Goal',
        detail: 'Penalty - Scored',
      };
      expect(isGoalEvent(penEvent)).toBe(true);
      expect(isPenaltyGoal(penEvent)).toBe(true);
    });

    it('nhận diện phản lưới nhà (OG)', () => {
      const ogEvent: MatchEventItem = {
        time: { elapsed: 35 },
        team: { id: 363, name: 'Chelsea' },
        player: { id: 3, name: 'Axel Disasi' },
        type: 'Goal',
        detail: 'Own Goal',
      };
      expect(isGoalEvent(ogEvent)).toBe(true);
      expect(isOwnGoal(ogEvent)).toBe(true);
    });

    it('nhận diện các loại thẻ: vàng, đỏ, vàng thứ hai', () => {
      expect(
        resolveCardType({
          time: { elapsed: 10 },
          team: { id: 363, name: 'Chelsea' },
          player: { id: 4, name: 'Player Y' },
          type: 'Card',
          detail: 'Yellow Card',
        })
      ).toBe('YELLOW_CARD');

      expect(
        resolveCardType({
          time: { elapsed: 70 },
          team: { id: 363, name: 'Chelsea' },
          player: { id: 5, name: 'Player Z' },
          type: 'Card',
          detail: 'Red Card',
        })
      ).toBe('RED_CARD');

      expect(
        resolveCardType({
          time: { elapsed: 85 },
          team: { id: 363, name: 'Chelsea' },
          player: { id: 6, name: 'Player W' },
          type: 'Card',
          detail: 'Second Yellow Card',
        })
      ).toBe('SECOND_YELLOW_CARD');
    });
  });

  describe('buildMatchHighlights', () => {
    it('gộp nhiều bàn thắng của cùng 1 cầu thủ vào 1 dòng', () => {
      const events: MatchEventItem[] = [
        {
          time: { elapsed: 12 },
          team: { id: 393, name: 'Nottingham Forest' },
          player: { id: 10, name: 'Chris Wood' },
          type: 'Goal',
          detail: 'Goal - Normal',
        },
        {
          time: { elapsed: 56 },
          team: { id: 393, name: 'Nottingham Forest' },
          player: { id: 10, name: 'Chris Wood' },
          type: 'Goal',
          detail: 'Goal - Normal',
        },
      ];

      const res = buildMatchHighlights(events, dummyIdentities, dummyMatch);
      expect(res.home.length).toBe(1);
      const wood = res.home[0];
      expect(wood.playerName).toBe('Chris Wood');
      if (wood.type === 'GOAL') {
        expect(wood.minutesDisplay).toBe("12', 56'");
      }
    });

    it('gộp bàn thắng thường và penalty (P)', () => {
      const events: MatchEventItem[] = [
        {
          time: { elapsed: 12 },
          team: { id: 393, name: 'Nottingham Forest' },
          player: { id: 10, name: 'Chris Wood' },
          type: 'Goal',
          detail: 'Goal - Normal',
        },
        {
          time: { elapsed: 65 },
          team: { id: 393, name: 'Nottingham Forest' },
          player: { id: 10, name: 'Chris Wood' },
          type: 'Goal',
          detail: 'Penalty - Scored',
        },
      ];

      const res = buildMatchHighlights(events, dummyIdentities, dummyMatch);
      expect(res.home.length).toBe(1);
      const wood = res.home[0];
      if (wood.type === 'GOAL') {
        expect(wood.minutesDisplay).toBe("12', 65' (P)");
      }
    });

    it('phản lưới nhà: gán cho đội được hưởng bàn thắng và giữ tên cầu thủ phản lưới', () => {
      // Cầu thủ Chelsea phản lưới nhà -> Nottingham được hưởng bàn thắng
      const events: MatchEventItem[] = [
        {
          time: { elapsed: 28 },
          team: { id: 363, name: 'Chelsea' },
          player: { id: 99, name: 'Benoit Badiashile' },
          type: 'Goal',
          detail: 'Goal - Own Goal',
        },
      ];

      const res = buildMatchHighlights(events, dummyIdentities, dummyMatch);
      expect(res.home.length).toBe(1);
      expect(res.away.length).toBe(0);

      const ogItem = res.home[0];
      expect(ogItem.playerName).toBe('Benoit Badiashile');
      if (ogItem.type === 'GOAL') {
        expect(ogItem.minutesDisplay).toBe("28' (OG)");
      }
    });

    it('thẻ vàng và thẻ đỏ hiển thị thành các dòng riêng biệt', () => {
      const events: MatchEventItem[] = [
        {
          time: { elapsed: 45, extra: 2 },
          team: { id: 393, name: 'Nottingham Forest' },
          player: { id: 11, name: 'Ryan Yates' },
          type: 'Card',
          detail: 'Yellow Card',
        },
        {
          time: { elapsed: 78 },
          team: { id: 393, name: 'Nottingham Forest' },
          player: { id: 11, name: 'Ryan Yates' },
          type: 'Card',
          detail: 'Second Yellow Card',
        },
      ];

      const res = buildMatchHighlights(events, dummyIdentities, dummyMatch);
      expect(res.home.length).toBe(2);
      expect(res.home[0].type).toBe('YELLOW_CARD');
      if (res.home[0].type === 'YELLOW_CARD') {
        expect(res.home[0].minuteDisplay).toBe("45+2'");
      }
      expect(res.home[1].type).toBe('SECOND_YELLOW_CARD');
      if (res.home[1].type === 'SECOND_YELLOW_CARD') {
        expect(res.home[1].minuteDisplay).toBe("78'");
      }
    });

    it('không tự gán sự kiện khi không xác định được đội', () => {
      const events: MatchEventItem[] = [
        {
          time: { elapsed: 50 },
          team: { id: 99999, name: 'Unknown FC' },
          player: { id: 100, name: 'Mystery Player' },
          type: 'Goal',
          detail: 'Goal',
        },
      ];

      const res = buildMatchHighlights(events, dummyIdentities, dummyMatch);
      expect(res.home.length).toBe(0);
      expect(res.away.length).toBe(0);
      expect(res.hasHighlights).toBe(false);
    });

    it('xử lý danh sách rỗng / chưa có dữ liệu sự kiện', () => {
      const res = buildMatchHighlights([], dummyIdentities, dummyMatch);
      expect(res.home).toEqual([]);
      expect(res.away).toEqual([]);
      expect(res.hasHighlights).toBe(false);
    });
  });
});
