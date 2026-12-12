import type { Reply } from '../game/stall';
import type { SignEntry } from './signs';

/** Câu trả lời cho 这个汉字是什么意思？: đọc mẫu chữ, nghĩa tiếng Việt, tách từng từ. */
export function meaningReply(entry: SignEntry | null): Reply {
  if (!entry) {
    return {
      zh: '你问哪个字？',
      vi: 'Bạn hỏi chữ nào? Hãy nhìn vào một biển hiệu (hiện thẻ đọc) rồi hỏi lại.',
      mood: 'asking',
    };
  }
  const parts = entry.words.map(([w, p, v]) => `${w} (${p}): ${v}`).join(' · ');
  return {
    zh: `这是“${entry.zh}”。`,
    vi: `“${entry.zh}” đọc là ${entry.pinyin}${entry.vi ? `, nghĩa là: ${entry.vi}` : ''}.`,
    mood: 'happy',
    tip: parts || undefined,
  };
}
