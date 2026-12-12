/** Đọc số 一..十 (và lớn hơn một chút: 十二, 二十) hoặc chữ số Ả Rập. */
const DIGIT: Record<string, number> = {
  零: 0, 一: 1, 二: 2, 两: 2, 俩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9,
};

export function isNumberChar(ch: string): boolean {
  return ch in DIGIT || ch === '十' || /^[0-9]$/.test(ch);
}

/** Chuyển một chuỗi ký tự số (đã tách) thành giá trị; trả về null nếu không đọc được. */
export function parseNumber(s: string): number | null {
  if (!s) return null;
  if (/^[0-9]+$/.test(s)) return Number(s);
  if (s === '十') return 10;
  const ten = s.indexOf('十');
  if (ten >= 0) {
    const left = s.slice(0, ten);
    const right = s.slice(ten + 1);
    const l = left === '' ? 1 : DIGIT[left];
    const r = right === '' ? 0 : DIGIT[right];
    if (l === undefined || r === undefined) return null;
    return l * 10 + r;
  }
  if (s.length === 1 && s in DIGIT) return DIGIT[s];
  return null;
}

/** Lượng từ dùng trong cảnh chợ; khoá là pinyin không dấu để bắt cả chữ đồng âm (背 → 杯). */
export const MEASURES: Record<string, string> = {
  ge: '个',
  bei: '杯',
  wan: '碗',
  fen: '份',
  pan: '盘',
  long: '笼',
  zhi: '只',
  ping: '瓶',
};
