const { open } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open({ quality: 'medium' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: '/tmp/pw/spawn.png' });
  console.log(await page.evaluate(() => JSON.stringify(window.__cn.cam)));
  await browser.close();
})();
