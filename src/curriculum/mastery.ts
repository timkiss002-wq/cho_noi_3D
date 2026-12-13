/**
 * Trạng thái học từng từ + lặp lại ngắt quãng.
 * Một từ KHÔNG thành MASTERED chỉ vì đã mở bài: phải trả lời đúng ở nhiều kiểu bài khác nhau, liên tiếp.
 */
export type WordState = 'LOCKED' | 'INTRODUCED' | 'LEARNING' | 'PRACTICING' | 'MASTERED' | 'NEEDS_REVIEW';

/** Các kiểu bài kiểm tra (theo đặc tả). */
export type AssessKind =
  | 'zh2vi' // chữ Hán → nghĩa Việt
  | 'vi2zh' // nghĩa Việt → chữ Hán (chọn/nói)
  | 'zh2py' // chữ Hán → pinyin
  | 'audio2zh' // nghe → chữ Hán
  | 'speak' // chữ Hán → phát âm (nhận dạng giọng nói)
  | 'write' // viết nét
  | 'blank' // điền chỗ trống
  | 'context' // chọn từ đúng ngữ cảnh
  | 'order' // sắp xếp câu
  | 'sentence'; // đặt câu

export interface WordProgress {
  state: Exclude<WordState, 'LOCKED'>;
  introducedAt: number;
  correct: number;
  wrong: number;
  /** số lần đúng liên tiếp */
  streak: number;
  /** số lần đúng theo kiểu bài */
  kinds: Partial<Record<AssessKind, number>>;
  /** hạn ôn tiếp theo (ms) */
  due: number;
  /** 12 kết quả gần nhất: [thời điểm, kiểu, đúng?] */
  history: [number, AssessKind, boolean][];
}

export type LearningBook = Record<string, WordProgress>;

/** Ngưỡng thuộc từ (chỉnh được). */
export interface MasteryConfig {
  /** số kiểu bài khác nhau phải đúng */
  kinds: number;
  /** số lần đúng liên tiếp */
  streak: number;
  /** tỉ lệ đúng tối thiểu */
  accuracy: number;
  /** phần từ của cấp phải MASTERED để được thi lên cấp (1 = tất cả) */
  levelShare: number;
  /** điểm đạt bài thi tổng hợp */
  examPass: number;
}
export const MASTERY: MasteryConfig = { kinds: 3, streak: 3, accuracy: 0.75, levelShare: 1, examPass: 0.8 };

const MIN = 60_000;
/** Khoảng ôn theo chuỗi đúng: 10 phút, 1 giờ, 1 ngày, 3 ngày, 7 ngày, 21 ngày */
export const SRS_STEPS = [10 * MIN, 60 * MIN, 1440 * MIN, 3 * 1440 * MIN, 7 * 1440 * MIN, 21 * 1440 * MIN];

export function introduce(book: LearningBook, zh: string, now: number): LearningBook {
  if (book[zh]) return book;
  return { ...book, [zh]: { state: 'INTRODUCED', introducedAt: now, correct: 0, wrong: 0, streak: 0, kinds: {}, due: now, history: [] } };
}

const isMastered = (p: WordProgress, cfg: MasteryConfig) => {
  const kinds = Object.values(p.kinds).filter((n) => (n ?? 0) > 0).length;
  const acc = p.correct / Math.max(1, p.correct + p.wrong);
  return kinds >= cfg.kinds && p.streak >= cfg.streak && acc >= cfg.accuracy;
};

/** Ghi một lần làm bài. Từ chưa giới thiệu sẽ được giới thiệu trước. */
export function recordAttempt(book: LearningBook, zh: string, kind: AssessKind, ok: boolean, now: number, cfg: MasteryConfig = MASTERY): LearningBook {
  const base = introduce(book, zh, now)[zh];
  const p: WordProgress = {
    ...base,
    correct: base.correct + (ok ? 1 : 0),
    wrong: base.wrong + (ok ? 0 : 1),
    streak: ok ? base.streak + 1 : 0,
    kinds: ok ? { ...base.kinds, [kind]: (base.kinds[kind] ?? 0) + 1 } : base.kinds,
    history: [...base.history, [now, kind, ok] as [number, AssessKind, boolean]].slice(-12),
  };
  if (!ok) {
    p.state = base.state === 'MASTERED' || base.state === 'PRACTICING' || base.state === 'NEEDS_REVIEW' ? 'NEEDS_REVIEW' : 'LEARNING';
    p.due = now + SRS_STEPS[0];
  } else {
    if (isMastered(p, cfg)) p.state = 'MASTERED';
    else if (base.state === 'NEEDS_REVIEW') p.state = p.streak >= 2 ? 'PRACTICING' : 'NEEDS_REVIEW';
    else p.state = p.streak >= 2 ? 'PRACTICING' : 'LEARNING';
    p.due = now + SRS_STEPS[Math.min(p.streak - 1, SRS_STEPS.length - 1)];
  }
  return { ...book, [zh]: p };
}

/** Trạng thái hiển thị: từ đã thuộc nhưng quá hạn ôn lâu (gấp đôi khoảng ôn) cần ôn lại. */
export function stateOf(book: LearningBook, zh: string, now: number): WordState {
  const p = book[zh];
  if (!p) return 'LOCKED';
  if (p.state === 'MASTERED') {
    const step = SRS_STEPS[Math.min(Math.max(p.streak - 1, 0), SRS_STEPS.length - 1)];
    if (now > p.due + step) return 'NEEDS_REVIEW';
  }
  return p.state;
}

/**
 * Chọn từ để ôn: từ cần ôn lại và từ hay sai được ưu tiên (trọng số), sau đó tới hạn sớm nhất.
 */
export function reviewQueue(book: LearningBook, now: number, limit = 10, only?: (zh: string) => boolean): string[] {
  return Object.entries(book)
    .filter(([zh, p]) => (!only || only(zh)) && (p.due <= now || stateOf(book, zh, now) === 'NEEDS_REVIEW'))
    .map(([zh, p]) => {
      const st = stateOf(book, zh, now);
      const weight = (st === 'NEEDS_REVIEW' ? 3 : 0) + p.wrong / Math.max(1, p.correct + p.wrong) * 2 + (st === 'MASTERED' ? 0 : 1);
      return { zh, weight, due: p.due };
    })
    .sort((a, b) => b.weight - a.weight || a.due - b.due)
    .slice(0, limit)
    .map((x) => x.zh);
}
