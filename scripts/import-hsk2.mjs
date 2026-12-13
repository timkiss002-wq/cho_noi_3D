/**
 * Nhập danh sách từ HSK 2.0 (cấp 1–6) vào src/data/hsk2/words.json.
 *
 * Nguồn (tải về thư mục DIR rồi chạy: node scripts/import-hsk2.mjs DIR):
 *  - complete.json  của drkameleon/complete-hsk-vocabulary (MIT): nhãn old-1…old-6 = HSK 2.0, pinyin, từ loại, nghĩa Anh.
 *  - hsk1.json…hsk6.json của clem109/hsk-vocabulary: chỉ dùng để ĐỐI CHIẾU số dòng mỗi cấp (và bù từ mà nguồn chính sót nhãn).
 *  - CVDICT.u8 của ph0ngp/CVDICT (CC BY-SA 4.0): nghĩa tiếng Việt (dịch máy từ CC-CEDICT, tác giả đã rà một phần).
 * Nghĩa viết tay trong src/data/vocab.json được ưu tiên hơn CVDICT.
 */
import fs from 'node:fs';
import path from 'node:path';

const DIR = process.argv[2];
if (!DIR) { console.error('usage: node scripts/import-hsk2.mjs <download-dir>'); process.exit(1); }
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));

const complete = read('complete.json');
const clem = [1, 2, 3, 4, 5, 6].map((l) => read(`hsk${l}.json`));
const game = JSON.parse(fs.readFileSync(path.join(root, 'src/data/vocab.json'), 'utf8'));
const gameVi = new Map(game.map((w) => [w.zh, w.vi]));
const reviewed = JSON.parse(fs.readFileSync(path.join(root, 'src/data/hsk2/vi-overrides.json'), 'utf8'));
// Nghĩa thô tục / tiếng lóng / phương ngữ không đưa vào giáo trình cho người mới
const CRUDE_EN = /penis|vagina|prostitut|fuck|sexual|intercourse|slang|vulgar|homosexual|lesbian|damn/i;
const CRUDE_VI = /tiếng lóng|\(lóng\)|lóng Internet|mại dâm|dương vật|âm hộ|âm đạo|tình dục|giao cấu|đồng tính|chết tiệt|tiếng Bắc Kinh|tiếng địa phương|\(nhấn mạnh\)|cắm sừng|cần sa|^Lượng từ|^bộ "/i;

// CVDICT: simp -> [{num, defs}]
const cv = new Map();
for (const line of fs.readFileSync(path.join(DIR, 'CVDICT.u8'), 'utf8').split('\n')) {
  if (!line || line.startsWith('#')) continue;
  const m = line.match(/^(\S+) (\S+) \[([^\]]*)\] \/(.*)\/$/);
  if (!m) continue;
  const [, , simp, num, defs] = m;
  if (!cv.has(simp)) cv.set(simp, []);
  cv.get(simp).push({ num: num.toLowerCase().replace(/u:/g, 'v').replace(/\s+/g, ''), cap: /^[A-Z]/.test(num), defs: defs.split('/') });
}

const normNum = (s) => s.toLowerCase().replace(/u:/g, 'v').replace(/ü/g, 'v').replace(/\s+/g, '').replace(/5/g, '');
const viOf = (zh, nums) => {
  const all = cv.get(zh) ?? [];
  const list = all.some((e) => !e.cap) ? all.filter((e) => !e.cap) : all;
  const pick = nums.map((n) => list.find((e) => normNum(e.num) === normNum(n))).find(Boolean) ?? list[0];
  if (!pick) return null;
  // bỏ nghĩa kiểu "biến thể của …", "xem …"
  const defs = pick.defs.filter((d) => d && !/^(biến thể|xem |cũng viết|dạng phồn thể|CL:|LT:)/i.test(d) && !CRUDE_VI.test(d)).slice(0, 3);
  const out = defs.join('; ');
  return out ? (out.length > 90 ? out.slice(0, 90).replace(/[;,]?\s*\S*$/, '') + '…' : out) : null;
};

// Gom theo chữ: cấp thấp nhất là cấp "từ mới", số dòng mỗi cấp = số nhãn old-N (từ đa âm/đa loại có nhiều dòng)
const byZh = new Map();
for (const e of complete) {
  const olds = e.level.filter((l) => l.startsWith('old-')).map((l) => Number(l.slice(4)));
  if (!olds.length) continue;
  // bỏ cách đọc tên riêng, cách đọc chỉ là "biến thể của …" hoặc mang nghĩa thô tục (ví dụ 鸟 diǎo)
  const clean = (f) => !/^[A-Z]/.test(f.transcriptions.pinyin) && !f.meanings.every((m) => /^(variant of|old variant|see )/i.test(m) || CRUDE_EN.test(m));
  const forms = e.forms.filter(clean);
  byZh.set(e.simplified, { zh: e.simplified, olds, forms: forms.length ? forms : e.forms, pos: e.pos });
}
// Bù từ có trong danh sách đối chiếu nhưng nguồn chính thiếu nhãn old-N (ghi lại trong meta)
const patched = [];
clem.forEach((rows, i) => {
  const lv = i + 1;
  for (const r of rows) {
    const cur = byZh.get(r.hanzi);
    if (cur && cur.olds.includes(lv)) continue;
    if (cur && cur.olds.some((o) => o !== lv)) continue; // đã có ở cấp khác: giữ nguồn chính
    const src = complete.find((e) => e.simplified === r.hanzi);
    byZh.set(r.hanzi, { zh: r.hanzi, olds: [lv], forms: src ? src.forms.filter((f) => !/^[A-Z]/.test(f.transcriptions.pinyin)) : [], pos: src?.pos ?? [], fallbackPy: r.pinyin, fallbackEn: r.translations });
    patched.push({ zh: r.hanzi, level: lv });
  }
});

const words = [];
for (const w of byZh.values()) {
  const level = Math.min(...w.olds);
  const rows = w.olds.filter((o) => o === level).length;
  const py = [...new Set(w.forms.map((f) => f.transcriptions.pinyin.replace(/\s+/g, '')))];
  const nums = w.forms.map((f) => f.transcriptions.numeric);
  const en = (w.forms[0]?.meanings ?? w.fallbackEn ?? []).filter((m) => !CRUDE_EN.test(m)).slice(0, 2).join('; ').slice(0, 70);
  const gv = gameVi.get(w.zh);
  const rv = reviewed[w.zh];
  const vi = gv ?? rv ?? viOf(w.zh, nums);
  words.push({
    zh: w.zh,
    py: py.length ? py : [String(w.fallbackPy).replace(/\s+/g, '')],
    lv: level,
    rows,
    ...(w.olds.some((o) => o !== level) ? { also: [...new Set(w.olds.filter((o) => o !== level))] } : {}),
    pos: w.pos,
    en,
    vi,
    viSrc: gv ? 'game' : rv ? 'reviewed' : vi ? 'cvdict' : null,
  });
}
words.sort((a, b) => a.lv - b.lv || a.zh.localeCompare(b.zh, 'zh'));

const per = [1, 2, 3, 4, 5, 6].map((lv) => {
  const ws = words.filter((w) => w.lv === lv);
  return { level: lv, words: ws.length, rows: ws.reduce((s, w) => s + w.rows, 0), checkRows: clem[lv - 1].length,
    vi: ws.filter((w) => w.vi).length, viGame: ws.filter((w) => w.viSrc === 'game').length, viReviewed: ws.filter((w) => w.viSrc === 'reviewed').length };
});
const meta = {
  standard: 'HSK 2.0 (汉语水平考试词汇, 2012/2013 — 150/150/300/600/1300/2500 dòng mới mỗi cấp)',
  official: [150, 150, 300, 600, 1300, 2500],
  sources: {
    words: 'drkameleon/complete-hsk-vocabulary (MIT), nhãn old-1…old-6',
    check: 'clem109/hsk-vocabulary (chỉ đối chiếu số dòng, bù từ thiếu nhãn)',
    vi: 'ph0ngp/CVDICT (CC BY-SA 4.0) — dịch máy từ CC-CEDICT, cần duyệt; nghĩa trong vocab.json ưu tiên',
  },
  imported: new Date().toISOString().slice(0, 10),
  patched,
  per,
};
fs.writeFileSync(path.join(root, 'src/data/hsk2/words.json'), JSON.stringify(words));
fs.writeFileSync(path.join(root, 'src/data/hsk2/meta.json'), JSON.stringify(meta, null, 1));
console.log(JSON.stringify(per), 'patched', JSON.stringify(patched), 'total', words.length);
