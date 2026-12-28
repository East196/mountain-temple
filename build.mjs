// 把 src/ 下的片段拼成单个自包含 HTML：index.html（GitHub Pages 的入口）
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, 'src');
const files = readdirSync(src).sort();
const head = readFileSync(join(src, 'head.html'), 'utf8');
const tail = readFileSync(join(src, 'tail.html'), 'utf8');
const js = files.filter(f => f.endsWith('.js')).map(f => '// ===== ' + f + ' =====\n' + readFileSync(join(src, f), 'utf8')).join('\n');
const out = head.replace('/*__APP_JS__*/', () => js) + '\n' + tail;
const outPath = join(here, 'index.html');
writeFileSync(outPath, out);
console.log('built', outPath, (out.length / 1024).toFixed(1) + ' KB');
