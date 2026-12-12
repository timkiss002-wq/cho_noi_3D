import { pinyin } from 'pinyin-pro';

/** Pinyin có dấu để hiện gợi ý; 子 làm hậu tố (包子, 饺子) đọc thanh nhẹ zi. */
export function pinyinMarks(s: string): string {
  const parts = pinyin(s, { toneType: 'symbol', type: 'all' });
  return parts
    .map((p, i) => {
      if (!p.isZh) return p.origin;
      if (p.origin === '子' && i > 0 && parts[i - 1].isZh) return 'zi';
      return p.pinyin;
    })
    .join(' ')
    .replace(/ ([，。！？、,.!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}
