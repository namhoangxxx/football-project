import { isSameClubName, normalizeSearchText } from './textNormalize';

/**
 * Danh mục huấn luyện viên trưởng (HLV) các CLB hàng đầu châu Âu
 * Dùng làm nguồn dự phòng chính xác khi live feed / match_lineups chưa có trường coach.
 */
export const CLUB_COACHES: Array<{ clubs: string[]; coach: string }> = [
  // Ngoại hạng Anh (Premier League)
  { clubs: ['Manchester City', 'Man City'], coach: 'Pep Guardiola' },
  { clubs: ['Arsenal'], coach: 'Mikel Arteta' },
  { clubs: ['Liverpool'], coach: 'Arne Slot' },
  { clubs: ['Chelsea'], coach: 'Enzo Maresca' },
  { clubs: ['Manchester United', 'Man United', 'Man Utd'], coach: 'Rúben Amorim' },
  { clubs: ['Tottenham Hotspur', 'Tottenham', 'Spurs'], coach: 'Ange Postecoglou' },
  { clubs: ['Aston Villa'], coach: 'Unai Emery' },
  { clubs: ['Newcastle United', 'Newcastle'], coach: 'Eddie Howe' },
  { clubs: ['Nottingham Forest', 'Nottingham'], coach: 'Nuno Espírito Santo' },
  { clubs: ['Brighton & Hove Albion', 'Brighton'], coach: 'Fabian Hürzeler' },
  { clubs: ['Fulham'], coach: 'Marco Silva' },
  { clubs: ['West Ham United', 'West Ham'], coach: 'Julen Lopetegui' },
  { clubs: ['Bournemouth', 'AFC Bournemouth'], coach: 'Andoni Iraola' },
  { clubs: ['Brentford'], coach: 'Thomas Frank' },
  { clubs: ['Everton'], coach: 'Sean Dyche' },
  { clubs: ['Crystal Palace'], coach: 'Oliver Glasner' },
  { clubs: ['Wolverhampton Wanderers', 'Wolves'], coach: 'Gary O\'Neil' },
  { clubs: ['Leicester City', 'Leicester'], coach: 'Steve Cooper' },
  { clubs: ['Ipswich Town', 'Ipswich'], coach: 'Kieran McKenna' },
  { clubs: ['Southampton'], coach: 'Russell Martin' },

  // La Liga
  { clubs: ['Real Madrid'], coach: 'Carlo Ancelotti' },
  { clubs: ['Barcelona', 'FC Barcelona'], coach: 'Hansi Flick' },
  { clubs: ['Atletico Madrid', 'Atlético de Madrid', 'Atletico'], coach: 'Diego Simeone' },
  { clubs: ['Athletic Club', 'Athletic Bilbao'], coach: 'Ernesto Valverde' },
  { clubs: ['Real Sociedad'], coach: 'Imanol Alguacil' },
  { clubs: ['Villarreal'], coach: 'Marcelino' },
  { clubs: ['Real Betis', 'Betis'], coach: 'Manuel Pellegrini' },
  { clubs: ['Girona'], coach: 'Míchel' },
  { clubs: ['Sevilla'], coach: 'García Pimienta' },
  { clubs: ['Valencia'], coach: 'Rubén Baraja' },

  // Serie A
  { clubs: ['Inter Milan', 'Internazionale', 'Inter'], coach: 'Simone Inzaghi' },
  { clubs: ['Juventus'], coach: 'Thiago Motta' },
  { clubs: ['AC Milan', 'Milan'], coach: 'Paulo Fonseca' },
  { clubs: ['Napoli'], coach: 'Antonio Conte' },
  { clubs: ['Atalanta'], coach: 'Gian Piero Gasperini' },
  { clubs: ['AS Roma', 'Roma'], coach: 'Claudio Ranieri' },
  { clubs: ['Lazio'], coach: 'Marco Baroni' },
  { clubs: ['Fiorentina'], coach: 'Raffaele Palladino' },

  // Bundesliga
  { clubs: ['Bayern Munich', 'Bayern München', 'Bayern'], coach: 'Vincent Kompany' },
  { clubs: ['Bayer Leverkusen', 'Leverkusen'], coach: 'Xabi Alonso' },
  { clubs: ['Borussia Dortmund', 'Dortmund'], coach: 'Nuri Şahin' },
  { clubs: ['RB Leipzig', 'Leipzig'], coach: 'Marco Rose' },
  { clubs: ['Eintracht Frankfurt', 'Frankfurt'], coach: 'Dino Toppmöller' },
  { clubs: ['VfB Stuttgart', 'Stuttgart'], coach: 'Sebastian Hoeneß' },

  // Ligue 1
  { clubs: ['Paris Saint-Germain', 'Paris SG', 'PSG'], coach: 'Luis Enrique' },
  { clubs: ['Monaco', 'AS Monaco'], coach: 'Adi Hütter' },
  { clubs: ['Marseille', 'Olympique de Marseille'], coach: 'Roberto De Zerbi' },
  { clubs: ['Lille', 'LOSC Lille'], coach: 'Bruno Génésio' },
  { clubs: ['Lyon', 'Olympique Lyonnais'], coach: 'Pierre Sage' },
];

/**
 * Tra cứu tên Huấn luyện viên trưởng của đội bóng.
 * Ưu tiên:
 * 1. Tên HLV trực tiếp từ nguồn dữ liệu trận đấu (nếu có).
 * 2. Tra cứu theo tên CLB trong từ điển huấn luyện viên các giải đấu hàng đầu.
 */
export function resolveClubCoach(teamName?: string | null, directCoachName?: string | null): string | undefined {
  if (directCoachName && directCoachName.trim()) {
    return directCoachName.trim();
  }

  if (!teamName || !teamName.trim()) {
    return undefined;
  }

  const cleanTeamName = teamName.trim();
  const normTarget = normalizeSearchText(cleanTeamName);

  // 1. So khớp chính xác hoặc qua aliases
  for (const entry of CLUB_COACHES) {
    if (entry.clubs.some((c) => isSameClubName(c, cleanTeamName))) {
      return entry.coach;
    }
  }

  // 2. So khớp từ khóa con (substring)
  for (const entry of CLUB_COACHES) {
    for (const c of entry.clubs) {
      const normC = normalizeSearchText(c);
      if (normTarget.includes(normC) || normC.includes(normTarget)) {
        return entry.coach;
      }
    }
  }

  return undefined;
}
