const { chromium } = require('playwright');
const FAKE = `
window.__say = ['你好'];
class FakeSR { constructor(){ this.onresult=null; this.onend=null; this.onerror=null; }
  start(){ this._on=true; }
  stop(){ const alts = window.__say || []; const res = alts.map(t=>({transcript:t})); res.isFinal = true;
    setTimeout(()=>{ if(alts.length) this.onresult && this.onresult({resultIndex:0, results:[res]}); this.onend && this.onend(); }, 30); }
  abort(){ this.onend && this.onend(); } }
window.SpeechRecognition = FakeSR; window.webkitSpeechRecognition = FakeSR;
window.speechSynthesis = { speak(u){ setTimeout(()=>u.onend&&u.onend(), 10); }, cancel(){}, getVoices(){ return []; }, addEventListener(){}, onvoiceschanged:null };
`;
async function open({ url = 'http://localhost:4173/?debug', quality = 'medium', clear = true } = {}) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.addInitScript(FAKE);
  await page.addInitScript(({ clear, quality }) => {
    if (clear && !sessionStorage.getItem('cleared')) { localStorage.clear(); sessionStorage.setItem('cleared', '1'); }
    localStorage.setItem('cho-noi.settings', JSON.stringify({ quality, sensitivity: 1, invertY: false, alwaysReveal: false, hudQuestOpen: true, hudHelpOpen: false, sound: false }));
  }, { clear, quality });
  await page.goto(url);
  await page.waitForSelector('button.primary.big:not([disabled])', { timeout: 120000 });
  await page.click('button.primary.big');
  await page.waitForTimeout(2500);
  return { browser, page, errors };
}
async function say(page, alts, key = 'KeyT') {
  await page.evaluate((a) => { window.__say = a; }, alts);
  await page.keyboard.down(key === 'KeyT' ? 't' : ' ');
  await page.waitForTimeout(150);
  await page.keyboard.up(key === 'KeyT' ? 't' : ' ');
  await page.waitForTimeout(700);
}
async function tp(page, x, z, heading) {
  await page.evaluate(([x, z, h]) => { const p = window.__cn.player; p.pos.set(x, 2, z); p.vy = 0; if (h !== undefined) p.heading = h; }, [x, z, heading]);
  await page.waitForTimeout(1500);
}
const st = (page, fn) => page.evaluate(fn);
module.exports = { open, say, tp, st };
