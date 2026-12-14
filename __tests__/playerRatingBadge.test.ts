import { getRatingColorConfig } from '../src/components/match/PlayerRatingBadge';

describe('PlayerRatingBadge - getRatingColorConfig', () => {
  it('từ 8.0 trở lên: màu xanh lá đậm và format 1 chữ số thập phân', () => {
    const config80 = getRatingColorConfig(8.0, true);
    expect(config80.label).toBe('8.0');
    expect(config80.bg).toBe('#059669');
    expect(config80.text).toBe('#FFFFFF');

    const config94 = getRatingColorConfig(9.36, true);
    expect(config94.label).toBe('9.4');
    expect(config94.bg).toBe('#059669');
  });

  it('từ 7.0 đến dưới 8.0: màu xanh lá', () => {
    const config78 = getRatingColorConfig(7.8, true);
    expect(config78.label).toBe('7.8');
    expect(config78.bg).toBe('#10B981');
    expect(config78.text).toBe('#0D1117');

    const config70 = getRatingColorConfig(7.0, true);
    expect(config70.label).toBe('7.0');
    expect(config70.bg).toBe('#10B981');

    const config79 = getRatingColorConfig(7.99, true);
    expect(config79.label).toBe('8.0'); // toFixed(1)
  });

  it('từ 6.0 đến dưới 7.0: màu vàng', () => {
    const config65 = getRatingColorConfig(6.5, true);
    expect(config65.label).toBe('6.5');
    expect(config65.bg).toBe('#F59E0B');
    expect(config65.text).toBe('#0D1117');

    const config60 = getRatingColorConfig(6.0, true);
    expect(config60.label).toBe('6.0');
    expect(config60.bg).toBe('#F59E0B');
  });

  it('dưới 6.0: màu đỏ', () => {
    const config58 = getRatingColorConfig(5.8, true);
    expect(config58.label).toBe('5.8');
    expect(config58.bg).toBe('#DC2626');
    expect(config58.text).toBe('#FFFFFF');
  });

  it('chưa có điểm (null / undefined): màu xám và hiển thị "—", không hiển thị 0', () => {
    const configNull = getRatingColorConfig(null, true);
    expect(configNull.label).toBe('—');
    expect(configNull.bg).toBe('#2A2E33');
    expect(configNull.text).toBe('#94A3B8');

    const configUndefined = getRatingColorConfig(undefined, true);
    expect(configUndefined.label).toBe('—');
    expect(configUndefined.bg).toBe('#2A2E33');
  });

  it('cầu thủ dự bị chưa vào sân (hasPlayed = false): hiển thị "—" màu xám', () => {
    const configUnplayed = getRatingColorConfig(7.8, false);
    expect(configUnplayed.label).toBe('—');
    expect(configUnplayed.bg).toBe('#2A2E33');
    expect(configUnplayed.text).toBe('#94A3B8');
  });
});
