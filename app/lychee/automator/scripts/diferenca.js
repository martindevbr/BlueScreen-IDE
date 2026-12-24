async (a, b) => {
  const load = (s) => createImageBitmap(new Blob([Uint8Array.from(atob(s), c => c.charCodeAt(0))], { type: 'image/png' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const x = await load(a), y = await load(b);
  if (x.width !== y.width || x.height !== y.height) return { percent: 100, why: `o tamanho mudou: a referência tem ${x.width}x${x.height} e a tela agora tem ${y.width}x${y.height}` };
  const px = (im) => { const g = new OffscreenCanvas(im.width, im.height).getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return g.getImageData(0, 0, im.width, im.height).data; };
  const p = px(x), q = px(y), c = new OffscreenCanvas(x.width, x.height), g = c.getContext('2d'), out = g.createImageData(x.width, x.height), o = out.data;
  let diff = 0;
  for (let i = 0; i < p.length; i += 4) {
    if (Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > 32) { diff++; o[i] = 235; o[i + 1] = 40; o[i + 2] = 60; }
    else o[i] = o[i + 1] = o[i + 2] = Math.min(255, 168 + (((q[i] + q[i + 1] + q[i + 2]) / 3) >> 2));
    o[i + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  const bytes = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer());
  let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
  return { percent: Math.round(diff / (x.width * x.height) * 10000) / 100, image: btoa(s) };
}