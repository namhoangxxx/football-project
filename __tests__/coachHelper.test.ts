import { resolveClubCoach } from '../src/utils/coachHelper';

describe('coachHelper', () => {
  it('ưu tiên trả về directCoachName nếu đã có', () => {
    expect(resolveClubCoach('Nottingham Forest', 'Steve Cooper')).toBe('Steve Cooper');
    expect(resolveClubCoach('Chelsea', 'Frank Lampard')).toBe('Frank Lampard');
  });

  it('tra cứu đúng HLV các đội Premier League theo tên CLB', () => {
    expect(resolveClubCoach('Nottingham Forest')).toBe('Nuno Espírito Santo');
    expect(resolveClubCoach('Chelsea')).toBe('Enzo Maresca');
    expect(resolveClubCoach('Manchester City')).toBe('Pep Guardiola');
    expect(resolveClubCoach('Arsenal')).toBe('Mikel Arteta');
    expect(resolveClubCoach('Liverpool')).toBe('Arne Slot');
    expect(resolveClubCoach('Tottenham Hotspur')).toBe('Ange Postecoglou');
  });

  it('tra cứu đúng các đội châu Âu khác', () => {
    expect(resolveClubCoach('Real Madrid')).toBe('Carlo Ancelotti');
    expect(resolveClubCoach('Barcelona')).toBe('Hansi Flick');
    expect(resolveClubCoach('Bayern Munich')).toBe('Vincent Kompany');
    expect(resolveClubCoach('Bayer Leverkusen')).toBe('Xabi Alonso');
    expect(resolveClubCoach('Paris Saint-Germain')).toBe('Luis Enrique');
  });

  it('trả về undefined nếu không có thông tin và CLB lạ', () => {
    expect(resolveClubCoach('Unknown FC')).toBeUndefined();
    expect(resolveClubCoach(null)).toBeUndefined();
    expect(resolveClubCoach('')).toBeUndefined();
  });
});
