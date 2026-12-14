import {
  calculateGoalsPerMatch,
  PlayerLeaderboardEntry,
  sortPlayerLeaderboard,
} from '../src/services/playerLeaderboardService';

describe('playerLeaderboardService', () => {
  describe('calculateGoalsPerMatch', () => {
    it('tính đúng tỷ lệ bàn/trận với 2 chữ số thập phân', () => {
      expect(calculateGoalsPerMatch(14, 16)).toBe(0.88);
      expect(calculateGoalsPerMatch(20, 20)).toBe(1.0);
      expect(calculateGoalsPerMatch(1, 3)).toBe(0.33);
    });

    it('trả về null nếu thiếu số trận ra sân hoặc mẫu số bằng 0', () => {
      expect(calculateGoalsPerMatch(5, null)).toBeNull();
      expect(calculateGoalsPerMatch(5, undefined)).toBeNull();
      expect(calculateGoalsPerMatch(5, 0)).toBeNull();
      expect(calculateGoalsPerMatch(5, -1)).toBeNull();
    });
  });

  describe('sortPlayerLeaderboard', () => {
    const dummyEntries: PlayerLeaderboardEntry[] = [
      {
        id: 1,
        name: 'Erling Haaland',
        teamName: 'Man City',
        goals: 14,
        assists: 2,
        playedMatches: 16,
        goalsPerMatch: 0.88,
      },
      {
        id: 2,
        name: 'Cole Palmer',
        teamName: 'Chelsea',
        goals: 11,
        assists: 6,
        playedMatches: 15,
        goalsPerMatch: 0.73,
      },
      {
        id: 3,
        name: 'Bryan Mbeumo',
        teamName: 'Brentford',
        goals: 11,
        assists: 1,
        playedMatches: 16,
        goalsPerMatch: 0.69,
      },
      {
        id: 4,
        name: 'Bukayo Saka',
        teamName: 'Arsenal',
        goals: 5,
        assists: 10,
        playedMatches: 14,
        goalsPerMatch: 0.36,
      },
      {
        id: 5,
        name: 'Super Sub',
        teamName: 'Wolves',
        goals: 3,
        assists: 0,
        playedMatches: null, // Thiếu số trận ra sân
        goalsPerMatch: null,
      },
    ];

    it('sắp xếp theo Bàn thắng: giảm dần, tie-break theo kiến tạo', () => {
      const sorted = sortPlayerLeaderboard(dummyEntries, 'GOALS');
      expect(sorted[0].name).toBe('Erling Haaland'); // 14 bàn
      // Palmer và Mbeumo cùng 11 bàn -> Palmer (6 kiến tạo) đứng trước Mbeumo (1 kiến tạo)
      expect(sorted[1].name).toBe('Cole Palmer');
      expect(sorted[2].name).toBe('Bryan Mbeumo');
      expect(sorted[3].name).toBe('Bukayo Saka'); // 5 bàn
      expect(sorted[4].name).toBe('Super Sub'); // 3 bàn
    });

    it('sắp xếp theo Kiến tạo: giảm dần, tie-break theo bàn thắng', () => {
      const sorted = sortPlayerLeaderboard(dummyEntries, 'ASSISTS');
      expect(sorted[0].name).toBe('Bukayo Saka'); // 10 kiến tạo
      expect(sorted[1].name).toBe('Cole Palmer'); // 6 kiến tạo
      expect(sorted[2].name).toBe('Erling Haaland'); // 2 kiến tạo
      expect(sorted[3].name).toBe('Bryan Mbeumo'); // 1 kiến tạo
      expect(sorted[4].name).toBe('Super Sub'); // 0 kiến tạo
    });

    it('sắp xếp theo Bàn/trận: tỷ lệ giảm dần, cầu thủ thiếu mẫu số xuống cuối', () => {
      const sorted = sortPlayerLeaderboard(dummyEntries, 'RATIO');
      expect(sorted[0].name).toBe('Erling Haaland'); // 0.88
      expect(sorted[1].name).toBe('Cole Palmer'); // 0.73
      expect(sorted[2].name).toBe('Bryan Mbeumo'); // 0.69
      expect(sorted[3].name).toBe('Bukayo Saka'); // 0.36
      expect(sorted[4].name).toBe('Super Sub'); // null -> xếp cuối cùng
      expect(sorted[4].goalsPerMatch).toBeNull();
    });

    it('nếu cùng bàn thắng và cùng kiến tạo, sắp xếp theo tên theo alphabet', () => {
      const tied: PlayerLeaderboardEntry[] = [
        {
          id: 10,
          name: 'Zack',
          teamName: 'Team A',
          goals: 5,
          assists: 2,
          playedMatches: 10,
          goalsPerMatch: 0.5,
        },
        {
          id: 11,
          name: 'Alex',
          teamName: 'Team B',
          goals: 5,
          assists: 2,
          playedMatches: 10,
          goalsPerMatch: 0.5,
        },
      ];

      const sorted = sortPlayerLeaderboard(tied, 'GOALS');
      expect(sorted[0].name).toBe('Alex');
      expect(sorted[1].name).toBe('Zack');
    });
  });
});
