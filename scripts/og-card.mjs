// og-card.svg → og-card.png (1200×630), the picture a shared link shows,
// drawn by headless Chrome (muted) as the app's own screenshots are.
//   node scripts/og-card.mjs
import { readFileSync } from 'node:fs';
import { open, sleep } from './cdp.mjs';

const svg = readFileSync(new URL('../og-card.svg', import.meta.url), 'utf8');
const b = await open({ width: 1200, height: 630, scale: 1 });
try {
  await b.js(`document.documentElement.innerHTML = '<body style="margin:0">' + ${JSON.stringify(svg)} + '</body>';
    await document.fonts.load('128px Anton'); await document.fonts.load('700 28px "PT Sans"'); await document.fonts.load('25px "PT Sans"'); await document.fonts.load('24px "Noto Naskh Arabic"', 'مرغ سحر گل گندم بارون جان مریم');
    await document.fonts.ready; return true;`);
  await sleep(800);
  await b.shot(new URL('../og-card.png', import.meta.url).pathname);
} finally { b.close(); }
