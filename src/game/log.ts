/** Nhật ký lời nói (bảng utterances). Chỉ lưu chữ, không lưu âm thanh. Lưu ở localStorage cho tới khi có Supabase. */
export interface Utterance {
  time: string;
  scene: string;
  source: 'voice' | 'text';
  heard: string;
  alternatives: string[];
  pinyin: string;
  intent: string;
  understood: boolean;
  questId: string | null;
}

const KEY = 'cho-noi.utterances';

export function loadLog(): Utterance[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
}

export function appendLog(u: Utterance) {
  const all = loadLog();
  all.push(u);
  localStorage.setItem(KEY, JSON.stringify(all.slice(-5000)));
}

export function clearLog() { localStorage.removeItem(KEY); }

export function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return '';
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = Array.isArray(v) ? v.join(' | ') : String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
}

export async function downloadCsv(name: string, rows: Record<string, unknown>[]) {
  // BOM để Excel / Power BI đọc đúng UTF-8 chữ Hán và tiếng Việt
  const text = '\ufeff' + toCsv(rows);
  const claude = (window as unknown as { claude?: { use(n: string): Promise<unknown> } }).claude;
  if (claude?.use) {
    // Trong Artifact claude.ai, tải tệp phải qua khả năng "downloads".
    const dl = (await claude.use('downloads')) as { save(f: { filename: string; data: string }): Promise<unknown> } | null;
    if (dl) { try { await dl.save({ filename: name, data: text }); } catch { /* người xem từ chối */ } }
    return;
  }
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
