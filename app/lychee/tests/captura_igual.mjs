// Cada janela e a primeira tela mostram o mesmo nos dois núcleos? Compara tamanho e claridade por quarto da imagem, nunca
// a imagem: é a tela de quem está no computador.   node captura_igual.mjs <porta do Rust> <porta do Lychee>   (precisa do PIL)
import { spawnSync } from 'node:child_process';
const K = process.env.BLUESCREEN_CHAVE || 'chave-de-teste-chave-de-teste-chave-de-teste', [, , rust, lychee] = process.argv;
const picture = (port, id) => new Promise(done => {
  const w = new WebSocket(`ws://127.0.0.1:${port}/api/capture/ws?src=${id}&fps=10`, { headers: { origin: `http://127.0.0.1:${port}`, 'x-bluescreen-token': K } }); w.binaryType = 'arraybuffer';
  let n = 0; w.onmessage = m => { if (typeof m.data !== 'string' && ++n === 4) { w.close(); done(Buffer.from(m.data)); } }; setTimeout(() => { w.close(); done(null); }, 4000);
});
const PY = "import sys,io,json;from PIL import Image,ImageStat;i=Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('L');w,h=i.size;print(json.dumps([w,h]+[round(ImageStat.Stat(i.crop((x*w//2,y*h//2,(x+1)*w//2,(y+1)*h//2))).mean[0]) for y in (0,1) for x in (0,1)]))";
const look = b => b && JSON.parse(spawnSync('python', ['-c', PY], { input: b, encoding: 'utf8' }).stdout || 'null');
const all = await (await fetch(`http://127.0.0.1:${lychee}/api/capture/sources?thumbs=0`, { headers: { 'x-bluescreen-token': K } })).json();
let bad = 0;
for (const x of [...all.windows.filter(w => !w.minimized), all.screens[0]]) {
  const a = look(await picture(rust, x.id)), b = look(await picture(lychee, x.id)), ok = !!a && !!b && a.every((v, i) => Math.abs(v - b[i]) <= 6);
  if (!ok) bad++; console.log(ok ? 'ok    ' : 'FALHOU', x.app || x.id, JSON.stringify(a), JSON.stringify(b));
}
process.exit(bad ? 1 : 0);
