// Своё содержание рейтингов (22.12.2026): у каждого рейтинга ниши есть блок «По данным города» и городские
// вопросы-ответы первыми в FAQ. Ловим: блок пропал, в тексте undefined/NaN или длинное тире. Нужен dist (npm run build).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const DIST = new URL('../dist/', import.meta.url).pathname;
const pages = () => {
  const out = [];
  for (const city of fs.existsSync(DIST) ? fs.readdirSync(DIST) : []) {
    const d = path.join(DIST, city);
    if (!fs.statSync(d).isDirectory()) continue;
    for (const p of fs.readdirSync(d)) {
      const f = path.join(d, p, 'index.html');
      if (fs.existsSync(f)) out.push(f);
    }
  }
  return out;
};

test('рейтинги ниш: блок «По данным города» на месте и без мусора', { skip: !fs.existsSync(DIST) && 'нет dist – сначала npm run build' }, () => {
  let n = 0;
  for (const f of pages()) {
    const t = fs.readFileSync(f, 'utf8');
    if (!t.includes('id="tablitsa"') || !t.includes('Как мы составляли рейтинг')) continue;
    const m = t.match(/id="po-dannym"[\s\S]*?<\/section>/);
    assert.ok(m, `нет блока «По данным города»: ${f}`);
    assert.ok(!/undefined|NaN|—/.test(m[0]), `мусор в блоке: ${f}`);
    assert.ok(t.includes('Кто на первом месте в рейтинге'), `нет городского вопроса в FAQ: ${f}`);
    n++;
  }
  assert.ok(n > 500, `рейтингов с блоком всего ${n}`);
});
