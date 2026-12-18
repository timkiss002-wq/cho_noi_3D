const { open, say, tp } = require('./lib.cjs');
(async () => {
  const { browser, page, errors } = await open();
  const shot = (n) => page.screenshot({ path: `/tmp/pw/${n}.png` });
  const S = () => page.evaluate(() => { const s = window.__cn.useGame.getState(); return { coins: s.stall.coins, bag: s.bag, farm: s.farm.plots.slice(0,2), near: s.nearFarm, water: s.nearWater, fishing: s.fishing.phase, missions: Object.keys(s.missions), friend: s.friendship.points }; });
  // 1. Farm overview from the bridge head
  await tp(page, -29.5, 18.5, -2.2);
  await shot('f1-farm');
  // 2. Farmer dialogue: accept mission liu_cai via text input
  await page.evaluate(() => window.__cn.useGame.getState().openDialogue('liudashu'));
  await page.waitForTimeout(1200);
  await shot('f2-farmer');
  const txt = async (t) => { await page.fill('.dialogue input[type=text], .dialogue input:not([type=checkbox])', t); await page.keyboard.press('Enter'); await page.waitForTimeout(700); };
  // lesson words must be said first: 种, 菜, 浇水 (voice path to see pronunciation card)
  await say(page, ['中'], 'Space');
  await shot('f3-pron-wrong');
  await say(page, ['种'], 'Space');
  await say(page, ['菜'], 'Space');
  await say(page, ['浇水'], 'Space');
  await say(page, ['好的'], 'Space');
  console.log('after accept', JSON.stringify(await S()));
  await txt('我要买两包西瓜种子');
  console.log('after buy', JSON.stringify(await S()));
  await shot('f4-trade');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  // 3. Plot 0
  const plots = await page.evaluate(() => 0);
  await tp(page, -41, 21.0, 0);
  console.log('near plot', JSON.stringify(await S()));
  await say(page, ['种菜']);
  await say(page, ['浇水']);
  await tp(page, -38.4, 21.0, 0);
  await say(page, ['种西瓜']);
  await say(page, ['浇水']);
  await shot('f5-plots');
  // fast-forward growth
  await page.evaluate(() => { const g = window.__cn.useGame; const s = g.getState(); g.setState({ farm: { ...s.farm, plots: s.farm.plots.map((p) => p.crop ? { ...p, wateredAt: p.wateredAt - 200000 } : p) } }); });
  await page.waitForTimeout(800);
  await shot('f6-ripe');
  await say(page, ['收西瓜']);
  await tp(page, -41, 21.0, 0);
  await say(page, ['收菜']);
  console.log('after harvest', JSON.stringify(await S()));
  // coop + cow
  await tp(page, -33.6, 28.2, 0);
  await say(page, ['喂鸡']);
  await tp(page, -41.4, 27.6, 2.4);
  await say(page, ['牛奶']);
  await shot('f7-cow');
  console.log('after animals', JSON.stringify(await S()));
  // Turn in
  await tp(page, -35.5, 22.4, -2.3);
  await page.evaluate(() => window.__cn.useGame.getState().openDialogue('liudashu'));
  await page.waitForTimeout(900);
  await txt('给你');
  await txt('送你一个鸡蛋');
  await shot('f8-gift');
  console.log('after turn in + gift', JSON.stringify(await S()));
  await page.keyboard.press('Escape');
  console.log('ERRORS', errors.slice(0, 10));
  await browser.close();
})();
