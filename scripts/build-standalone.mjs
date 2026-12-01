import { readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const asset = url => resolve(dist, url.replace(/^\//, ''));
const types = { '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.png': 'image/png' };
async function dataUrl(path) {
 const bytes = await readFile(path);
 return `data:${types[extname(path)] || 'application/octet-stream'};base64,${bytes.toString('base64')}`;
}
let html = await readFile(resolve(dist, 'index.html'), 'utf8');
const script = html.match(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/);
const stylesheet = html.match(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/);
if (!script || !stylesheet) throw new Error('Expected one Vite entry script and stylesheet');
let css = await readFile(asset(stylesheet[1]), 'utf8');
for (const match of [...css.matchAll(/url\(([^)]+)\)/g)]) {
 const url = match[1].trim().replace(/^["']|["']$/g, '');
 if (url.startsWith('data:') || url.startsWith('#')) continue;
 const path = url.startsWith('/') ? asset(url) : resolve(dirname(asset(stylesheet[1])), url);
 css = css.replace(match[0], `url("${await dataUrl(path)}")`);
}
const js = await readFile(asset(script[1]), 'utf8');
html = html.replace(script[0], () => `<script type="module">${js.replace(/<\/script/gi, '<\\/script')}</script>`);
html = html.replace(stylesheet[0], () => `<style>${css}</style>`);
const favicon = html.match(/<link\b[^>]*rel="icon"[^>]*href="([^"]+)"/);
if (favicon) html = html.replace(favicon[1], await dataUrl(asset(favicon[1])));
// The chat client may open HTML links as previews. Save from inside that preview.
html = html.replace('<body>', `<body>
<div id="file-save-bar" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:12px;padding:14px 20px;background:#dfe7d5;color:#34412a;font:13px sans-serif">
 <span>이 모션 그래픽을 내 컴퓨터에 저장하기</span>
 <button id="save-html" style="padding:11px 18px;background:#34412a;color:white;border:0;border-radius:4px;font:inherit;cursor:pointer">HTML 파일 다운로드 ↓</button>
</div>
<script>
document.getElementById('save-html').addEventListener('click', async function () {
 const copy = document.documentElement.cloneNode(true);
 copy.querySelector('#root').replaceChildren();
 const blob = new Blob(['<!doctype html>\\n' + copy.outerHTML], { type: 'text/html;charset=utf-8' });
 if (window.showSaveFilePicker) {
  try {
   const handle = await window.showSaveFilePicker({ suggestedName: 'afterimage.html', types: [{ description: 'HTML', accept: { 'text/html': ['.html'] } }] });
   const stream = await handle.createWritable(); await stream.write(blob); await stream.close(); return;
  } catch (error) { if (error.name === 'AbortError') return; }
 }
 const url = URL.createObjectURL(blob);
 const link = document.createElement('a'); link.href = url; link.download = 'afterimage.html';
 document.body.appendChild(link); link.click(); link.remove();
 setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
});
</script>`);
const output = resolve(dist, 'afterimage.html');
await writeFile(output, html);
console.log(`Standalone HTML: ${output} (${(Buffer.byteLength(html) / 1024 / 1024).toFixed(1)} MB)`);
