// Sharded deterministic render harness for GitHub Actions (Chrome + SwiftShader).
// usage:
//   node render.cjs --start 0 --end 45 --out frames
//   node render.cjs --frames 0,360,719 --out idframes
// Frames are named by GLOBAL index: f_0000.png ... Times are exact: t = index / fps.
const puppeteer = require('puppeteer');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const FPS = Number(args.fps || 60), DUR = Number(args.dur || 12);
const OUT = path.resolve(args.out || 'frames');
const PORT = Number(args.port || 8932);
let indices;
if (args.frames) indices = args.frames.split(',').map(Number);
else { const s = Number(args.start || 0), e = Number(args.end || FPS * DUR); indices = Array.from({ length: e - s }, (_, k) => s + k); }

const log = (s) => console.log(s);

async function openPage(browser) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1080, height: 1920 });
  page.on('pageerror', e => log('[pageerror] ' + e.message));
  await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction('window.__ready === true', { timeout: 120000 });
  return page;
}

(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: __dirname, stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 1200));
  const launch = () => puppeteer.launch({
    headless: true, protocolTimeout: 900000,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader',
           '--use-gl=angle', '--use-angle=swiftshader', '--hide-scrollbars'],
  });
  let browser = await launch();
  let page = await openPage(browser);
  fs.mkdirSync(OUT, { recursive: true });
  const t0 = Date.now();
  let sinceRestart = 0;
  for (const idx of indices) {
    const name = `f_${String(idx).padStart(4, '0')}.png`;
    const dest = path.join(OUT, name);
    const f0 = Date.now();
    await page.evaluate((t) => window.__render(t), idx / FPS);
    await page.screenshot({ path: dest, type: 'png' });
    log(`frame idx=${idx} t=${idx / FPS}s ${((Date.now() - f0) / 1000).toFixed(1)}s`);
    if (++sinceRestart >= 60 && indices.length > 60) {
      sinceRestart = 0;
      await browser.close(); browser = await launch(); page = await openPage(browser);
      log('browser restarted (memory cap)');
    }
  }
  log(`TOTAL ${(Date.now() - t0) / 1000}s for ${indices.length} frames`);
  await browser.close(); server.kill();
})().catch(e => { console.error('RENDER FAIL', e); process.exit(1); });
