import type { Intent, ItemDef, OrderLine } from '../nlu/matcher';

export interface Quest {
  id: string;
  scene: string;
  title: string;
  need: Record<string, number>;
  reward: number;
  xp?: number;
  hint: string;
}

export interface TrayLine {
  itemId: string;
  qty: number;
}

export type Mood = 'neutral' | 'happy' | 'asking' | 'confused';

export interface Reply {
  zh: string;
  vi: string;
  mood: Mood;
  /** Ghi chú cho người học (sai lượng từ, chưa đúng nhiệm vụ...) */
  tip?: string;
}

export interface StallState {
  tray: TrayLine[];
  /** Món vừa lấy mà chưa có số lượng: 老板 đang hỏi 要几个？ */
  pending: string | null;
  /** Món đưa gần nhất, để 不是，我要… sửa đúng món đó */
  lastItem: string | null;
  coins: number;
  questIndex: number;
  completed: string[];
}

/** Xu lúc bắt đầu: đủ mua vài món, sau đó phải làm việc để kiếm thêm. */
export const START_COINS = 10;

export const initialState: StallState = {
  tray: [],
  pending: null,
  lastItem: null,
  coins: START_COINS,
  questIndex: 0,
  completed: [],
};

const DIG = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

/** Số → chữ Hán; dùng 两 trước lượng từ (两个, 两块). */
export function numZh(n: number, beforeMeasure = true): string {
  if (n === 2 && beforeMeasure) return '两';
  if (n < 10) return DIG[n];
  if (n === 10) return '十';
  if (n < 20) return '十' + DIG[n % 10];
  const t = Math.floor(n / 10);
  const u = n % 10;
  return DIG[t] + '十' + (u ? DIG[u] : '');
}

function byId(items: ItemDef[], id: string): ItemDef {
  const it = items.find((i) => i.id === id);
  if (!it) throw new Error(`Không có món ${id}`);
  return it;
}

export function trayText(tray: TrayLine[], items: ItemDef[]): string {
  return tray.map((l) => {
    const it = byId(items, l.itemId);
    return `${numZh(l.qty)}${it.measure}${it.hanzi}`;
  }).join('，');
}

export function trayTotal(tray: TrayLine[], items: ItemDef[]): number {
  return tray.reduce((s, l) => s + l.qty * byId(items, l.itemId).price, 0);
}

function addLine(tray: TrayLine[], itemId: string, qty: number): TrayLine[] {
  const existing = tray.find((l) => l.itemId === itemId);
  if (existing) return tray.map((l) => (l.itemId === itemId ? { ...l, qty: l.qty + qty } : l));
  return [...tray, { itemId, qty }];
}

function setQty(tray: TrayLine[], itemId: string, qty: number): TrayLine[] {
  return tray.map((l) => (l.itemId === itemId ? { ...l, qty } : l));
}

export function questMatches(tray: TrayLine[], need: Record<string, number>): boolean {
  const have: Record<string, number> = {};
  for (const l of tray) have[l.itemId] = (have[l.itemId] ?? 0) + l.qty;
  const keys = new Set([...Object.keys(have), ...Object.keys(need)]);
  for (const k of keys) if ((have[k] ?? 0) !== (need[k] ?? 0)) return false;
  return true;
}

function measureTip(lines: OrderLine[], items: ItemDef[]): string | undefined {
  const bad = lines.filter((l) => !l.measureOk);
  if (bad.length === 0) return undefined;
  return bad.map((l) => {
    const it = byId(items, l.itemId);
    return `Lượng từ của ${it.hanzi} là ${it.measures.join(' / ')}, không dùng ${l.measure}.`;
  }).join(' ');
}

/**
 * Luật của quầy ăn sáng. Hàm thuần: nhận trạng thái + ý định, trả về trạng thái mới + câu 老板 nói.
 * LLM (sau này) chỉ được sinh Intent; tiền và đồ chỉ thay đổi ở đây.
 */
export function step(
  state: StallState,
  intent: Intent,
  items: ItemDef[],
  quests: Quest[],
): { state: StallState; reply: Reply; bought?: TrayLine[] } {
  const quest = quests[state.questIndex] ?? null;

  switch (intent.type) {
    case 'greet':
      return { state, reply: { zh: '你好！要点儿什么？', vi: 'Chào cháu! Muốn mua gì nào?', mood: 'happy' } };

    case 'thanks':
      return { state, reply: { zh: '不客气！', vi: 'Không có gì!', mood: 'happy' } };

    case 'order': {
      let tray = state.tray;
      let pending: string | null = null;
      for (const l of intent.lines) {
        tray = addLine(tray, l.itemId, l.qty ?? 1);
        if (l.qty === null) pending = l.itemId;
      }
      const last = intent.lines[intent.lines.length - 1].itemId;
      const tip = measureTip(intent.lines, items);
      if (pending) {
        const it = byId(items, pending);
        return {
          state: { ...state, tray, pending, lastItem: last },
          reply: { zh: `${it.hanzi}，要几${it.measure}？`, vi: `${it.vi}, lấy mấy ${it.measure}?`, mood: 'asking', tip },
        };
      }
      return {
        state: { ...state, tray, pending: null, lastItem: last },
        reply: { zh: `好的，${trayText(tray, items)}。还要别的吗？`, vi: 'Được rồi. Còn gì nữa không?', mood: 'happy', tip },
      };
    }

    case 'set_qty': {
      const target = state.pending ?? state.lastItem;
      if (!target) {
        return { state, reply: { zh: '你要什么？', vi: 'Cháu muốn mua gì?', mood: 'confused' } };
      }
      const it = byId(items, target);
      const tray = setQty(state.tray, target, intent.qty);
      const tip = intent.measure && !it.measures.includes(intent.measure)
        ? `Lượng từ của ${it.hanzi} là ${it.measures.join(' / ')}, không dùng ${intent.measure}.`
        : undefined;
      return {
        state: { ...state, tray, pending: null },
        reply: { zh: `好，${numZh(intent.qty)}${it.measure}${it.hanzi}。还要别的吗？`, vi: 'Được. Còn gì nữa không?', mood: 'happy', tip },
      };
    }

    case 'correct': {
      // Bỏ món đưa nhầm gần nhất, lấy món mới; nếu không nói số lượng thì giữ số lượng cũ.
      const wrong = state.lastItem ? state.tray.find((l) => l.itemId === state.lastItem) : undefined;
      let tray = wrong ? state.tray.filter((l) => l !== wrong) : state.tray;
      for (const l of intent.lines) tray = addLine(tray, l.itemId, l.qty ?? wrong?.qty ?? 1);
      const last = intent.lines[intent.lines.length - 1].itemId;
      return {
        state: { ...state, tray, pending: null, lastItem: last },
        reply: {
          zh: `哦，不好意思！${trayText(tray, items)}。`,
          vi: 'Ồ, xin lỗi nhé! Đổi lại cho cháu rồi.',
          mood: 'happy',
          tip: measureTip(intent.lines, items),
        },
      };
    }

    case 'cancel': {
      const tray = state.tray.filter((l) => !intent.itemIds.includes(l.itemId));
      const names = intent.itemIds.map((id) => byId(items, id).hanzi).join('、');
      return {
        state: { ...state, tray, pending: null, lastItem: tray.at(-1)?.itemId ?? null },
        reply: { zh: `好，不要${names}了。`, vi: `Được, bỏ ${names}.`, mood: 'neutral' },
      };
    }

    case 'ask_price': {
      if (intent.itemId) {
        const it = byId(items, intent.itemId);
        return {
          state,
          reply: { zh: `${it.hanzi}${numZh(it.price)}块钱一${it.measure}。`, vi: `${it.vi}: ${it.price} tệ một ${it.measure}.`, mood: 'neutral' },
        };
      }
      if (state.tray.length === 0) {
        return { state, reply: { zh: '包子两块，饺子八块，豆浆三块。', vi: 'Bánh bao 2 tệ, sủi cảo 8 tệ, sữa đậu nành 3 tệ.', mood: 'neutral' } };
      }
      const total = trayTotal(state.tray, items);
      return { state, reply: { zh: `一共${numZh(total)}块。`, vi: `Tổng cộng ${total} tệ.`, mood: 'neutral' } };
    }

    case 'done': {
      if (state.tray.length === 0) {
        return { state, reply: { zh: '你还没买东西呢。', vi: 'Cháu chưa mua gì cả.', mood: 'confused' } };
      }
      const total = trayTotal(state.tray, items);
      if (state.coins < total) {
        // Không đủ tiền: không bán, đồ vẫn trên quầy để người chơi bớt món bằng lời.
        return {
          state,
          reply: {
            zh: `一共${numZh(total)}块。你的钱不够。`,
            vi: `Tổng ${total} tệ. Cháu không đủ tiền.`,
            mood: 'confused',
            tip: `Bạn có ${state.coins} xu, cần ${total} xu. Bớt món (不要…) hoặc làm việc cho 王奶奶 để kiếm xu.`,
          },
        };
      }
      const matched = !!quest && questMatches(state.tray, quest.need);
      const reward = matched ? quest!.reward : 0;
      const needText = quest
        ? Object.entries(quest.need).map(([id, n]) => `${n} ${byId(items, id).hanzi}`).join(', ')
        : '';
      return {
        state: {
          ...state,
          tray: [],
          pending: null,
          lastItem: null,
          coins: state.coins - total + reward,
          questIndex: matched ? state.questIndex + 1 : state.questIndex,
          completed: matched ? [...state.completed, quest!.id] : state.completed,
        },
        bought: state.tray,
        reply: {
          zh: `一共${numZh(total)}块。谢谢，慢走！`,
          vi: `Tổng ${total} tệ. Cảm ơn, đi cẩn thận nhé!` + (matched ? ` (Xong nhiệm vụ: +${reward} xu thưởng)` : ''),
          mood: 'happy',
          tip: quest && !matched ? `Đồ đã vào túi, nhưng chưa khớp nhiệm vụ (cần ${needText}) nên chưa có thưởng.` : undefined,
        },
      };
    }

    case 'unknown':
    default:
      return { state, reply: { zh: '你说什么？', vi: 'Cháu nói gì cơ?', mood: 'confused' } };
  }
}
