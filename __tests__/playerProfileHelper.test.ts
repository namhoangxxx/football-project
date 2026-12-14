import {
  calculateExactAge,
  formatDateOfBirth,
  formatHeightCm,
  formatMarketValue,
  formatPositionDisplay,
  formatPreferredFoot,
} from '../src/utils/playerProfileHelper';

describe('playerProfileHelper', () => {
  describe('formatDateOfBirth', () => {
    it('định dạng ISO string yyyy-mm-dd thành dd/MM/yyyy', () => {
      expect(formatDateOfBirth('2000-07-21')).toBe('21/07/2000');
      expect(formatDateOfBirth('1998-12-20T00:00:00Z')).toBe('20/12/1998');
    });

    it('giữ nguyên chuỗi nếu đã đúng chuẩn dd/MM/yyyy', () => {
      expect(formatDateOfBirth('21/07/2000')).toBe('21/07/2000');
    });

    it('trả về "Chưa có thông tin" khi thiếu hoặc không hợp lệ', () => {
      expect(formatDateOfBirth(null)).toBe('Chưa có thông tin');
      expect(formatDateOfBirth(undefined)).toBe('Chưa có thông tin');
      expect(formatDateOfBirth('')).toBe('Chưa có thông tin');
      expect(formatDateOfBirth('invalid-date')).toBe('Chưa có thông tin');
    });
  });

  describe('calculateExactAge', () => {
    it('tính tuổi chính xác từ ngày sinh', () => {
      // Giả sử hôm nay là sau 21/07/2026 -> 26 tuổi
      const ageStr = calculateExactAge('2000-07-21');
      expect(ageStr).toMatch(/\d+ tuổi/);
    });

    it('hiển thị tuổi từ fallbackAge khi thiếu ngày sinh (không suy ngược ngày sinh)', () => {
      expect(calculateExactAge(null, 24)).toBe('24 tuổi');
      expect(calculateExactAge('', 22)).toBe('22 tuổi');
    });

    it('trả về "Chưa có thông tin" khi cả hai đều thiếu', () => {
      expect(calculateExactAge(null, null)).toBe('Chưa có thông tin');
      expect(calculateExactAge(undefined, undefined)).toBe('Chưa có thông tin');
    });
  });

  describe('formatHeightCm', () => {
    it('định dạng số cm', () => {
      expect(formatHeightCm(194)).toBe('194 cm');
      expect(formatHeightCm('185 cm')).toBe('185 cm');
      expect(formatHeightCm('180')).toBe('180 cm');
    });

    it('chuyển đổi feet và inches sang cm', () => {
      // 6' 4" = 6 * 30.48 + 4 * 2.54 = 182.88 + 10.16 = 193 cm
      expect(formatHeightCm("6' 4\"")).toBe('193 cm');
      expect(formatHeightCm("6'0\"")).toBe('183 cm');
      expect(formatHeightCm('6 ft 2 in')).toBe('188 cm');
    });

    it('trả về "Chưa có thông tin" khi dữ liệu thiếu hoặc không hợp lệ', () => {
      expect(formatHeightCm(null)).toBe('Chưa có thông tin');
      expect(formatHeightCm('')).toBe('Chưa có thông tin');
    });
  });

  describe('formatPreferredFoot', () => {
    it('định dạng các giá trị chân thuận', () => {
      expect(formatPreferredFoot('Left')).toBe('Trái');
      expect(formatPreferredFoot('right')).toBe('Phải');
      expect(formatPreferredFoot('Both')).toBe('Cả hai chân');
      expect(formatPreferredFoot('trái')).toBe('Trái');
      expect(formatPreferredFoot('phải')).toBe('Phải');
    });

    it('trả về "Chưa có thông tin" khi thiếu', () => {
      expect(formatPreferredFoot(null)).toBe('Chưa có thông tin');
      expect(formatPreferredFoot('')).toBe('Chưa có thông tin');
    });
  });

  describe('formatPositionDisplay', () => {
    it('trả về tên tiếng Việt kèm mã vị trí', () => {
      expect(formatPositionDisplay('CF')).toBe('Tiền đạo lùi (CF)');
      expect(formatPositionDisplay('ST')).toBe('Trung phong (ST)');
      expect(formatPositionDisplay('CM')).toBe('Tiền vệ trung tâm (CM)');
      expect(formatPositionDisplay('GK')).toBe('Thủ môn (GK)');
      expect(formatPositionDisplay('CB')).toBe('Trung vệ (CB)');
    });
  });

  describe('formatMarketValue', () => {
    it('định dạng đúng tiền tệ triệu / tỷ', () => {
      const res = formatMarketValue({
        amount: 25_000_000,
        currency: 'EUR',
        source: 'Transfermarkt',
        updatedAt: '2024-10-15',
      });
      expect(res.valueText).toBe('€25 triệu');
      expect(res.subText).toContain('Nguồn: Transfermarkt');
      expect(res.subText).toContain('15/10/2024');
      expect(res.disclaimer).toBe(
        'Giá trị thị trường ước tính, không phải phí chuyển nhượng.'
      );
      expect(res.hasValue).toBe(true);
    });

    it('xử lý khi chưa có thông tin giá trị thị trường', () => {
      const res = formatMarketValue(null);
      expect(res.valueText).toBe('Chưa có thông tin');
      expect(res.subText).toBe(
        'Nguồn hiện tại chưa cung cấp giá trị thị trường'
      );
      expect(res.disclaimer).toBe(
        'Giá trị thị trường ước tính, không phải phí chuyển nhượng.'
      );
      expect(res.hasValue).toBe(false);
    });
  });
});
