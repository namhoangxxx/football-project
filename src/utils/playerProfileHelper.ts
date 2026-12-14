import { normalizePositionCode, POS_META } from './playerPosition';

export interface MarketValueInfo {
  amount: number;
  currency: string;
  formatted?: string;
  source?: string;
  updatedAt?: string;
}

export interface PlayerPersonalInfo {
  id?: number | string;
  idSource?: 'ESPN' | 'FOOTBALL_DATA' | 'INTERNAL';
  fullName: string;
  displayName: string;
  jerseyNumber?: number;
  positionCode: string;
  positionDisplay: string;
  currentTeam: {
    id?: number | string;
    name: string;
    shortName?: string;
    crestUrl?: string;
  };
  nationality?: string;
  dateOfBirth?: string;
  age?: number;
  heightCm?: number | string;
  preferredFoot?: string;
  marketValue?: MarketValueInfo;
  photoUrl?: string;
}

/**
 * Định dạng ngày sinh theo dd/MM/yyyy.
 * Trả về "Chưa có thông tin" nếu thiếu hoặc sai định dạng.
 */
export const formatDateOfBirth = (raw?: string | null): string => {
  if (!raw || typeof raw !== 'string' || !raw.trim()) {
    return 'Chưa có thông tin';
  }

  const trimmed = raw.trim();
  // Nếu đã ở dạng dd/MM/yyyy
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) {
    return trimmed;
  }

  const parsed = new Date(trimmed);
  if (isNaN(parsed.getTime())) {
    return 'Chưa có thông tin';
  }

  const day = String(parsed.getDate()).padStart(2, '0');
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const year = parsed.getFullYear();

  // Kiểm tra năm hợp lệ
  if (year < 1920 || year > new Date().getFullYear()) {
    return 'Chưa có thông tin';
  }

  return `${day}/${month}/${year}`;
};

/**
 * Tính tuổi chính xác từ ngày sinh.
 * Nếu không có ngày sinh nhưng có tuổi từ nguồn dữ liệu (fallbackAge), hiển thị tuổi đó.
 * Không suy ngược ngày sinh từ tuổi.
 */
export const calculateExactAge = (
  dobRaw?: string | null,
  fallbackAge?: number | null
): string => {
  if (dobRaw && typeof dobRaw === 'string' && dobRaw.trim()) {
    const parsed = new Date(dobRaw.trim());
    if (!isNaN(parsed.getTime())) {
      const today = new Date();
      let age = today.getFullYear() - parsed.getFullYear();
      const m = today.getMonth() - parsed.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < parsed.getDate())) {
        age--;
      }
      if (age >= 10 && age <= 100) {
        return `${age} tuổi`;
      }
    }
  }

  if (
    fallbackAge != null &&
    typeof fallbackAge === 'number' &&
    !isNaN(fallbackAge) &&
    fallbackAge >= 10 &&
    fallbackAge <= 100
  ) {
    return `${Math.floor(fallbackAge)} tuổi`;
  }

  return 'Chưa có thông tin';
};

/**
 * Định dạng chiều cao theo đơn vị cm.
 * Hỗ trợ cả chuỗi cm ("185 cm", "185") và feet/inches ("6' 2\"", "6 ft 2 in").
 */
export const formatHeightCm = (raw?: string | number | null): string => {
  if (raw == null) {
    return 'Chưa có thông tin';
  }

  if (typeof raw === 'number' && !isNaN(raw) && raw > 50 && raw < 260) {
    return `${Math.round(raw)} cm`;
  }

  const s = String(raw).trim();
  if (!s) return 'Chưa có thông tin';

  // Dạng feet và inches: ví dụ 6' 4", 6'4", 6 ft 4 in
  const feetInchesMatch = s.match(/^(\d+)\s*['ft]+\s*(\d+)?(?:\s*["in]*)?$/i);
  if (feetInchesMatch) {
    const feet = parseInt(feetInchesMatch[1], 10);
    const inches = feetInchesMatch[2] ? parseInt(feetInchesMatch[2], 10) : 0;
    const totalCm = Math.round(feet * 30.48 + inches * 2.54);
    if (totalCm > 50 && totalCm < 260) {
      return `${totalCm} cm`;
    }
  }

  // Dạng số có hoặc không có cm: "185 cm", "185"
  const cmMatch = s.match(/(\d{2,3})(?:\s*cm)?/i);
  if (cmMatch) {
    const val = parseInt(cmMatch[1], 10);
    if (val >= 100 && val <= 250) {
      return `${val} cm`;
    }
  }

  return 'Chưa có thông tin';
};

/**
 * Định dạng chân thuận: Trái, Phải hoặc Cả hai chân
 */
export const formatPreferredFoot = (raw?: string | null): string => {
  if (!raw || typeof raw !== 'string' || !raw.trim()) {
    return 'Chưa có thông tin';
  }

  const lower = raw.trim().toLowerCase();
  if (lower.includes('left') || lower.includes('trái')) {
    return 'Trái';
  }
  if (lower.includes('right') || lower.includes('phải')) {
    return 'Phải';
  }
  if (
    lower.includes('both') ||
    lower.includes('hai') ||
    lower.includes('cả hai') ||
    lower.includes('ambidextrous')
  ) {
    return 'Cả hai chân';
  }

  return 'Chưa có thông tin';
};

/**
 * Định dạng vị trí thi đấu: Tên tiếng Việt và mã vị trí, ví dụ "Tiền đạo lùi (CF)"
 */
export const formatPositionDisplay = (rawPos?: string | null): string => {
  const code = normalizePositionCode(rawPos || undefined);
  const meta = POS_META[code];
  return `${meta.label} (${code})`;
};

/**
 * Định dạng giá trị thị trường ước tính.
 * Nếu thiếu thông tin sẽ ghi rõ và luôn đính kèm lưu ý:
 * "Giá trị thị trường ước tính, không phải phí chuyển nhượng."
 */
export const formatMarketValue = (
  marketValue?: MarketValueInfo | null
): {
  valueText: string;
  subText: string;
  disclaimer: string;
  hasValue: boolean;
} => {
  const disclaimer = 'Giá trị thị trường ước tính, không phải phí chuyển nhượng.';

  if (!marketValue || typeof marketValue.amount !== 'number' || marketValue.amount <= 0) {
    return {
      valueText: 'Chưa có thông tin',
      subText: 'Nguồn hiện tại chưa cung cấp giá trị thị trường',
      disclaimer,
      hasValue: false,
    };
  }

  const { amount, currency = 'EUR', source, updatedAt } = marketValue;
  const sym =
    currency === 'EUR'
      ? '€'
      : currency === 'GBP'
      ? '£'
      : currency === 'USD'
      ? '$'
      : currency === 'VND'
      ? '₫'
      : `${currency} `;

  let formattedAmount = '';
  if (currency === 'VND') {
    if (amount >= 1_000_000_000) {
      formattedAmount = `${(amount / 1_000_000_000).toFixed(1)} tỷ`;
    } else if (amount >= 1_000_000) {
      formattedAmount = `${(amount / 1_000_000).toFixed(0)} triệu`;
    } else {
      formattedAmount = amount.toLocaleString('vi-VN');
    }
  } else {
    if (amount >= 1_000_000) {
      const millions = amount / 1_000_000;
      formattedAmount = `${millions % 1 === 0 ? millions.toFixed(0) : millions.toFixed(1)} triệu`;
    } else if (amount >= 1_000) {
      formattedAmount = `${(amount / 1_000).toFixed(0)} nghìn`;
    } else {
      formattedAmount = String(amount);
    }
  }

  const valueText = `${sym}${formattedAmount}`;
  const parts: string[] = [];
  if (source) parts.push(`Nguồn: ${source}`);
  if (updatedAt) parts.push(`Cập nhật: ${formatDateOfBirth(updatedAt)}`);
  const subText = parts.length > 0 ? parts.join(' • ') : 'Ước tính thị trường';

  return {
    valueText,
    subText,
    disclaimer,
    hasValue: true,
  };
};
