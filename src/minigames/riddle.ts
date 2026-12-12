import { sylOf } from '../nlu/phrase';
import { syllables, syllableSimilarity } from '../nlu/pinyin';

/** 猜灯谜 kiểu ghép chữ: 日 + 月 = 明. Người chơi nói chữ đáp án (một mình hoặc trong một từ). */
export interface Riddle { id: string; parts: [string, string, string][]; answer: string; pinyin: string; vi: string; word: string; wordVi: string }

export function riddleCorrect(text: string, r: Riddle): boolean {
  if (text.includes(r.answer)) return true;
  const target = syllables(r.answer)[0];
  // Nhận diện giọng hay trả về chữ đồng âm (名 thay 明): so theo pinyin, phải đúng gần như hoàn toàn.
  return sylOf(text).some((s) => syllableSimilarity(s, target) >= 0.99);
}

/** Lấy n câu đố, không lặp, theo hàm ngẫu nhiên cho trước. */
export function pickRiddles(all: Riddle[], n: number, rand: () => number): Riddle[] {
  return [...all].sort(() => rand() - 0.5).slice(0, n);
}
