// 게임 화면을 프레임 단위로 녹화한다 (가짜 시계로 시간을 1/30초씩 넘기며 스크린샷).
// 사용: node record.js <출력폴더>   (특정 장면만: ONLY=bake node record.js <출력폴더>)
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const OUT = process.argv[2] || 'frames';
const GAME = 'file://' + path.resolve(__dirname, '..', 'index.html');
const DT = 1000 / 30;
// ONLY=bake,walk 처럼 지정하면 그 장면만 다시 녹화 (나머지는 건너뜀)
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  p.on('pageerror', e => console.log('page error:', e.message));
  await p.clock.install({ time: new Date('2026-12-05T06:10:00+09:00') }); // 새벽 6시 10분
  await p.goto(GAME);
  await p.clock.runFor(1500);

  const domClick = sel => p.evaluate(s => { const el = typeof s === 'string' ? document.querySelector(s) : null; el && el.click(); }, sel);
  const skipTime = ms => p.clock.runFor(ms);

  // 장면 녹화: n프레임, 프레임마다 onFrame(i) 실행
  async function scene(name, n, onFrame = async () => {}) {
    if (ONLY && !ONLY.includes(name)) return;
    const dir = path.join(OUT, name);
    fs.mkdirSync(dir, { recursive: true });
    const t0 = Date.now();
    for (let i = 0; i < n; i++) {
      await onFrame(i);
      await p.clock.runFor(DT);
      await p.screenshot({ path: path.join(dir, String(i).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 92 });
    }
    console.log(`${name}: ${n} frames, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }

  // 1) 꾸미기 화면 — '아무렇게나' 버튼 연타
  await scene('custom', 120, async i => { if (i % 18 === 8) await domClick('#bRand'); });

  // 가게 열기 + 도움말/팝업 닫기 (녹화 안 함)
  await domClick('#bOpen'); await skipTime(800);
  await domClick('#hClose'); await skipTime(500);
  for (let k = 0; k < 8; k++) {
    const has = await p.evaluate(() => { const b = [...document.querySelectorAll('#mOk')].find(b => b.offsetParent); if (b) { b.click(); return true; } return false; });
    if (!has) break;
    await skipTime(700);
  }
  await skipTime(1000);

  // 2) 후킹 장면 — 골목에서 폴짝
  await scene('hook', 90, async i => { if (i === 20 || i === 55) await p.keyboard.press('Digit2'); });

  // 3) 골목 산책
  await scene('walk', 120, async i => {
    if (i === 0) await p.keyboard.down('ArrowLeft');
    if (i === 45) { await p.keyboard.up('ArrowLeft'); await p.keyboard.down('ArrowDown'); }
    if (i === 70) { await p.keyboard.up('ArrowDown'); await p.keyboard.down('ArrowRight'); }
    if (i === 115) await p.keyboard.up('ArrowRight');
  });

  // 4) 춤
  await scene('dance', 75, async i => { if (i === 3) await p.keyboard.press('Digit3'); if (i === 50) await p.keyboard.press('Digit1'); });

  // 5) 크루아상 미니게임 — 안내 버튼으로 빵집 이동 후 화살표 정답 입력
  await domClick('#guide'); await skipTime(3000);
  await p.evaluate(() => { const b = [...document.querySelectorAll('#oven button')].find(b => b.textContent.includes('크루아상')); b && b.click(); });
  await skipTime(300);
  const K = { '←': 'ArrowLeft', '↑': 'ArrowUp', '→': 'ArrowRight', '↓': 'ArrowDown' };
  await scene('bake', 120, async i => {
    if (i > 12 && i % 7 === 0) {
      const cur = await p.evaluate(() => { const c = document.querySelector('#seq .cur'); return c ? c.textContent.trim() : null; });
      if (cur && K[cur]) await p.keyboard.press(K[cur]);
    }
  });

  await browser.close();
})();
