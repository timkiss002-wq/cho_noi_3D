const { open, say, tp } = require('./lib.cjs');
(async () => {
  const { browser, page, errors } = await open();
  const shot = (n) => page.screenshot({ path: `/tmp/pw/${n}.png` });
  const S = () => page.evaluate(() => { const s = window.__cn.useGame.getState(); return { coins: s.stall.coins, bag: s.bag, water: s.nearWater, fishing: s.fishing.phase, missions: s.missions, jobs: s.jobs, friend: s.friendship }; });
  const txt = async (t) => { await page.fill('.dialogue input:not([type=checkbox])', t); await page.keyboard.press('Enter'); await page.waitForTimeout(700); };
  const bubble = () => page.textContent('.dl-bubble .bz');
  // --- 王奶奶 theo kịch bản ---
  await page.evaluate(() => window.__cn.useGame.getState().openDialogue('wangnainai'));
  await page.waitForTimeout(900);
  await txt('你好'); console.log('W1', await bubble());
  await txt('好的'); console.log('W2', await bubble());
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.evaluate(() => { const g = window.__cn.useGame; g.setState({ bag: { ...g.getState().bag, cao: 5 } }); });
  await page.evaluate(() => window.__cn.useGame.getState().openDialogue('wangnainai'));
  await page.waitForTimeout(900);
  console.log('W3 opening', await bubble());
  await txt('找到了'); console.log('W4', await bubble(), JSON.stringify((await S()).coins));
  await shot('w-wang');
  await txt('你好'); console.log('W5', await bubble());
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // --- 李师傅: nhận việc câu cá (dạy 钓鱼 鱼 条 拉) ---
  await tp(page, 4.2, 6.2, 0);
  await page.evaluate(() => window.__cn.useGame.getState().openDialogue('lishifu'));
  await page.waitForTimeout(900);
  for (const w of ['钓鱼', '鱼', '条', '拉', '好的']) await say(page, [w], 'Space');
  console.log('L1', await bubble(), JSON.stringify((await S()).bag));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // --- câu cá ở bờ sông ---
  await tp(page, 7.0, 7.6, 0);
  console.log('water?', (await S()).water);
  await say(page, ['钓鱼']);
  await shot('c1-cast');
  // chờ cá cắn
  for (let i = 0; i < 20 && (await S()).fishing !== 'bite'; i++) await page.waitForTimeout(500);
  console.log('phase', (await S()).fishing);
  await shot('c2-bite');
  await say(page, ['啦']);
  await shot('c3-catch');
  console.log('after catch', JSON.stringify((await S()).bag));
  // kéo sớm
  await say(page, ['钓鱼']); await say(page, ['拉']);
  console.log('early', (await S()).fishing);
  // --- ô gõ lệnh Enter ---
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await shot('c4-type');
  await page.fill('.vc-type input', '药店在哪儿？');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  console.log('typed reply', await page.textContent('.voicecmd .bz').catch(() => 'none'));
  // HSK 4 learner: Vietnamese hidden
  await page.evaluate(() => { const g = window.__cn.useGame; g.setState({ hsk: { ...g.getState().hsk, passed: [1, 2, 3] } }); g.getState().openDialogue('zhangayi'); });
  await page.waitForTimeout(900);
  console.log('HSK4 vi shown?', await page.$('.dl-bubble .bv') !== null, 'py shown?', await page.$('.dl-bubble .bp') !== null);
  await shot('h4-assist');
  console.log('ERRORS', errors.slice(0, 10));
  await browser.close();
})();
