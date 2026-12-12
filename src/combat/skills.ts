import { wantsLesson } from '../language/lesson';
import type { Reply } from '../game/stall';
import { numZh } from '../game/stall';
import { saysAny } from '../nlu/phrase';

export interface SkillDef {
  id: string; zh: string; pinyin: string; vi: string; key: number;
  cooldown: number; stamina: number; price: number;
  effect: 'projectile' | 'heal' | 'haste' | 'shield' | 'freeze' | 'lightning';
  /** Hệ số sát thương / tỉ lệ hồi / hệ số tốc độ / tỉ lệ giảm sát thương / số giây đóng băng */
  power: number;
  /** Tầm (m) hoặc thời gian hiệu lực (s) với haste/shield */
  range: number;
  desc: string;
}

/** Kỹ năng sẵn sàng chưa: đã học, hết hồi chiêu, đủ thể lực. */
export function canCast(s: SkillDef, learned: string[], readyAt: Record<string, number>, now: number, stamina: number): 'ok' | 'unlearned' | 'cooldown' | 'stamina' {
  if (!learned.includes(s.id)) return 'unlearned';
  if (now < (readyAt[s.id] ?? 0)) return 'cooldown';
  if (stamina < s.stamina) return 'stamina';
  return 'ok';
}

/** Kỹ năng được gọi tên trong câu nói (hold T: 火球！). Ưu tiên chữ Hán khớp, sau đó pinyin. */
export function skillFromSpeech(text: string, skills: SkillDef[]): SkillDef | null {
  return skills.find((s) => text.includes(s.zh)) ?? skills.find((s) => saysAny(text, [s.zh])) ?? null;
}

export interface TeachOut { reply: Reply; coins: number; learned: string[]; pending: string | null }

/**
 * 赵老师 dạy kỹ năng: 我要学火球 → trả tiền, cô đọc mẫu, người chơi nói lại tên kỹ năng thì học xong.
 * `pending` là kỹ năng đang chờ người chơi nói lại.
 */
export function teachTalk(text: string, coins: number, learned: string[], pending: string | null, skills: SkillDef[], priceOf: (s: SkillDef) => number = (s) => s.price): TeachOut | null {
  const keep = (reply: Reply): TeachOut => ({ reply, coins: 0, learned, pending });
  if (pending) {
    const s = skills.find((x) => x.id === pending)!;
    if (text.includes(s.zh) || saysAny(text, [s.zh])) {
      return { reply: { zh: `很好！你学会了“${s.zh}”！`, vi: `Giỏi lắm! Bạn đã học được ${s.zh} (${s.vi}). Phím ${s.key} hoặc giữ T nói ${s.zh} để dùng.`, mood: 'happy' }, coins: 0, learned: [...learned, s.id], pending: null };
    }
    return keep({ zh: `再说一次：${s.zh}。`, vi: `Nói lại: ${s.zh} (${s.pinyin}).`, mood: 'confused' });
  }
  const wantsLearn = /学|教|书|技能/.test(text) || saysAny(text, ['学', '技能']);
  const s = skillFromSpeech(text, skills);
  if (!s) {
    // Xin học từ mới (新词, 读书, 学习) là bài đọc HSK, không phải kỹ năng
    if (!wantsLearn || wantsLesson(text)) return null;
    return keep({ zh: '你想学什么？火球、治疗、快跑、保护、冰冻、雷电。', vi: 'Em muốn học gì? Ví dụ: 我要学火球.', mood: 'asking' });
  }
  if (!wantsLearn && !/要|买/.test(text)) return null;
  if (learned.includes(s.id)) return keep({ zh: `你已经会“${s.zh}”了。`, vi: `Em đã biết ${s.zh} rồi.`, mood: 'neutral' });
  const price = priceOf(s);
  if (price < 0) return keep({ zh: `你先去书架上读“${s.zh}”这本书。`, vi: `Hãy tới giá sách đọc cuốn ${s.zh} trước (đứng gần, nhìn vào tên sách).`, mood: 'asking' });
  if (coins < price) return keep({ zh: `学“${s.zh}”要${numZh(price)}块钱。`, vi: `Học ${s.zh} cần ${price} xu, em có ${coins}.`, mood: 'confused' });
  return {
    reply: { zh: `好。跟我说：${s.zh}。`, vi: `Được${price ? ` (-${price} xu)` : ' (miễn phí)'}. Nói theo: ${s.zh} (${s.pinyin}) = ${s.vi}.`, mood: 'asking' },
    coins: -price, learned, pending: s.id,
  };
}
