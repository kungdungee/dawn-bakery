// compose.html 을 프레임마다 seek(t) 해서 캡처 → ffmpeg 로 mp4 인코딩 (+배경음악)
// 사용: node render.js <작업폴더(frames 포함)> <출력.mp4> [music.wav]
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const WORK = path.resolve(process.argv[2] || 'work');
const OUT = path.resolve(process.argv[3] || 'dawn-bakery-shorts.mp4');
const MUSIC = process.argv[4];

(async () => {
  // compose.html 은 frames/ 를 상대 경로로 읽으므로 작업 폴더에 복사본을 둔다
  const html = fs.readFileSync(path.join(__dirname, 'compose.html'), 'utf8')
    .replaceAll('../jisu.woff2', 'file://' + path.resolve(__dirname, '..', 'jisu.woff2'))
    .replaceAll('../icon-512.png', 'file://' + path.resolve(__dirname, '..', 'icon-512.png'));
  fs.writeFileSync(path.join(WORK, 'compose.html'), html);
  const outDir = path.join(WORK, 'out');
  fs.mkdirSync(outDir, { recursive: true });

  const browser = await chromium.launch();
  const p = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  p.on('pageerror', e => console.log('page error:', e.message));
  await p.goto('file://' + path.join(WORK, 'compose.html'));
  await p.waitForFunction(() => window.READY);
  const { DURATION, FPS } = await p.evaluate(() => ({ DURATION: window.DURATION, FPS: window.FPS }));
  const n = Math.round(DURATION * FPS);
  for (let i = 0; i < n; i++) {
    await p.evaluate(t => window.seek(t), i / FPS);
    await p.screenshot({ path: path.join(outDir, String(i).padStart(4, '0') + '.png') });
    if (i % 90 === 0) console.log(`frame ${i}/${n}`);
  }
  await browser.close();

  const args = ['-y', '-framerate', String(FPS), '-i', path.join(outDir, '%04d.png')];
  if (MUSIC) args.push('-i', MUSIC);
  args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'medium', '-movflags', '+faststart');
  if (MUSIC) args.push('-c:a', 'aac', '-b:a', '160k', '-shortest');
  args.push(OUT);
  execFileSync('ffmpeg', args, { stdio: 'inherit' });
  console.log('done:', OUT);
})();
