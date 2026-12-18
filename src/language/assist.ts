/**
 * Giảm dần trợ giúp tiếng Việt theo cấp HSK đang học (đặc tả: "Gradually reduce Vietnamese assistance").
 * HSK 1–2: hiện pinyin + nghĩa Việt. HSK 3: ẩn nghĩa Việt (bấm để xem). HSK 4+: ẩn cả pinyin và nghĩa.
 * Cài đặt "Luôn hiện pinyin/nghĩa" thắng mọi mức.
 */
export interface Assist { vi: boolean; pinyin: boolean; label: string }

export function assistFor(studyLevel: number, alwaysReveal = false): Assist {
  if (alwaysReveal || studyLevel <= 2) return { vi: true, pinyin: true, label: 'đầy đủ (pinyin + tiếng Việt)' };
  if (studyLevel === 3) return { vi: false, pinyin: true, label: 'pinyin, ẩn tiếng Việt' };
  return { vi: false, pinyin: false, label: 'chỉ chữ Hán' };
}
