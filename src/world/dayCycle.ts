import { START_HOUR, worldHour } from '../npc/schedule';

/**
 * Ngày đêm và thời tiết (Stage 4). Thuần, không phụ thuộc three/React để test được.
 * Giờ game: 1 phút thật = 1 giờ (xem npc/schedule). Thời tiết đổi theo từng ngày game, cố định theo số ngày.
 */
export type Weather = 'qing' | 'yin' | 'yu';
export const WEATHER_ZH: Record<Weather, { zh: string; pinyin: string; vi: string }> = {
  qing: { zh: '晴天', pinyin: 'qíngtiān', vi: 'trời nắng' },
  yin: { zh: '阴天', pinyin: 'yīntiān', vi: 'trời âm u' },
  yu: { zh: '下雨', pinyin: 'xià yǔ', vi: 'trời mưa' },
};

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export interface DayLight {
  /** độ cao mặt trời −1..1 (dương: ban ngày) */
  elev: number;
  /** 0 = đêm, 1 = ngày */
  day: number;
  /** 0..1 ánh hoàng hôn / bình minh */
  dusk: number;
}

export function dayLight(h: number): DayLight {
  const elev = Math.sin(((h - 6) / 12) * Math.PI);
  const day = smooth(-0.28, 0.12, elev);
  const dusk = Math.exp(-Math.pow((elev - 0.05) / 0.22, 2));
  return { elev, day, dusk };
}

/** Số ngày game đã qua (ngày 0 bắt đầu lúc START_HOUR) */
export function dayIndex(sec: number): number {
  return Math.floor((START_HOUR + sec / 60) / 24);
}

/** Thời tiết của một ngày: hash cố định; ngày 0 luôn nắng để người mới dễ chơi. */
export function weatherOfDay(d: number): Weather {
  if (d <= 0) return 'qing';
  const x = Math.sin(d * 127.1 + 31.7) * 43758.5453;
  const r = x - Math.floor(x);
  return r < 0.5 ? 'qing' : r < 0.75 ? 'yin' : 'yu';
}

export interface WeatherNow { kind: Weather; /** 0..1 mức mưa hiện tại (mưa từ 9 h tới 17 h, tăng giảm dần) */ rain: number; /** 0..1 mức âm u */ cloud: number }

export function weatherAt(sec: number): WeatherNow {
  const kind = weatherOfDay(dayIndex(sec));
  const h = worldHour(sec);
  const span = smooth(8, 10, h) * (1 - smooth(16, 18, h));
  if (kind === 'yu') return { kind: span > 0.05 ? 'yu' : 'yin', rain: span, cloud: 0.4 + 0.6 * span };
  if (kind === 'yin') return { kind, rain: 0, cloud: 0.6 };
  return { kind, rain: 0, cloud: 0 };
}

/**
 * Hỏi giờ / thời tiết với bất kỳ dân làng nào: 现在几点 / 今天天气怎么样.
 * Trả null nếu câu không hỏi chuyện đó.
 */
export function timeWeatherReply(text: string, sec: number, hourText: (h: number) => string): { zh: string; vi: string; mood: 'happy' | 'neutral' } | null {
  const h = worldHour(sec);
  if (/几点|什么时候/.test(text) && !/天气/.test(text)) {
    return { zh: `现在${hourText(h)}。`, vi: `Bây giờ là ${Math.floor(h)} giờ (giờ trong game).`, mood: 'neutral' };
  }
  if (/天气|下雨|下不下雨|晴天/.test(text)) {
    const w = weatherAt(sec);
    const k = WEATHER_ZH[w.kind];
    const tail = w.kind === 'yu' ? '你要小心，路上很滑。' : w.kind === 'yin' ? '可能会下雨。' : dayLight(h).day < 0.5 ? '晚上森林里的花会发光。' : '天气很好，去森林走走吧！';
    const viTail = w.kind === 'yu' ? 'Cẩn thận đường trơn.' : w.kind === 'yin' ? 'Có thể sẽ mưa.' : dayLight(h).day < 0.5 ? 'Ban đêm hoa trong rừng phát sáng.' : 'Thời tiết đẹp, đi dạo rừng đi!';
    return { zh: `今天${k.zh}。${tail}`, vi: `Hôm nay ${k.vi}. ${viTail}`, mood: w.kind === 'qing' ? 'happy' : 'neutral' };
  }
  return null;
}
