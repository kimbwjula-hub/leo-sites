/* Abre qualquer imagem que a pessoa escolher e devolve um canvas. Tenta de três jeitos antes de desistir, e diz o motivo certo se não der. */
const espera = t => new Promise(k => setTimeout(k, t));
async function le(a) { // no Android a foto pode vir da nuvem ou de outro aplicativo e falhar na primeira leitura
  for (let i = 0; i < 3; i++) { try { const b = await a.arrayBuffer(); if (b.byteLength) return new Uint8Array(b); } catch {} await espera(250 * (i + 1)); }
  try { return await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => r.result.byteLength ? ok(new Uint8Array(r.result)) : no(); r.onerror = no; r.readAsArrayBuffer(a); }); } catch {}
  throw new Error('O celular não liberou essa imagem. Se ela está só na nuvem, abra na galeria, baixe e tente de novo. Um print dela também serve.');
}
/* o tipo sai do conteúdo, porque o nome do arquivo às vezes mente */
function tipo(d) {
  const t = (i, n) => String.fromCharCode(...d.subarray(i, i + n)), ini = t(0, 600).replace(/^\u00ef\u00bb\u00bf/, '').trimStart().toLowerCase();
  if (d[0] === 0xff && d[1] === 0xd8) return 'image/jpeg'; if (t(1, 3) === 'PNG') return 'image/png'; if (t(0, 3) === 'GIF') return 'image/gif'; if (t(0, 4) === 'RIFF' && t(8, 4) === 'WEBP') return 'image/webp'; if (t(0, 2) === 'BM') return 'image/bmp';
  if (t(4, 4) === 'ftyp') { const m = t(8, 24); return /avif|avis/.test(m) ? 'image/avif' : /hei[cxmsf]|hev|mif1|msf1/.test(m) ? 'image/heic' : 'video'; }
  if (t(0, 4) === '%PDF') return 'pdf'; if (t(0, 4) === 'II*\0' || t(0, 4) === 'MM\0*') return 'image/tiff'; if (ini.startsWith('<svg') || (ini.startsWith('<?xml') || ini.startsWith('<!')) && ini.includes('<svg')) return 'image/svg+xml';
  return ini.startsWith('<') ? 'pagina' : '';
}
function tela(o, w, h, max, svg) {
  if (!(w > 0 && h > 0)) { w = h = 1024; } let k = Math.min(1, max / Math.max(w, h)); if (svg) k = 1024 / Math.max(w, h);
  for (;;) { // imagem grande demais para a memória do celular: tenta menor
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); const x = c.getContext('2d');
    if (x) { x.imageSmoothingQuality = 'high'; x.drawImage(o, 0, 0, c.width, c.height); return c; } if ((k /= 2) * Math.max(w, h) < 200) throw 0;
  }
}
async function comImg(b, max, svg) {
  const u = URL.createObjectURL(b), i = new Image();
  try { await new Promise((ok, no) => { i.onload = ok; i.onerror = no; i.src = u; }); try { await i.decode(); } catch {} return tela(i, i.naturalWidth, i.naturalHeight, max, svg); } finally { URL.revokeObjectURL(u); }
}
async function comBitmap(b, max) { const i = await createImageBitmap(b); try { return tela(i, i.width, i.height, max); } finally { i.close?.(); } }
export async function abreImagem(a, max = 2600) {
  const d = await le(a), t = tipo(d), b = new Blob([d], { type: t.startsWith('image/') ? t : a.type || 'image/jpeg' });
  if (t === 'video') throw new Error('Isso é um vídeo. Tire um print e escolha o print.');
  if (t === 'pdf') throw new Error('Isso é um PDF. Abra ele, tire um print e escolha o print.');
  if (t === 'pagina') throw new Error('Esse arquivo é uma página, não a imagem. Tire um print dela e escolha o print.');
  try { return await comImg(b, max, t === 'image/svg+xml'); } catch {}
  try { return await comBitmap(b, max); } catch {}
  if (t === 'image/heic' || !t) try { const { heicTo } = await import('/heic.js'); return await comBitmap(await heicTo({ blob: new Blob([d], { type: 'image/heic' }), type: 'image/jpeg', quality: .92 }), max); } catch {}
  throw new Error(t === 'image/heic' ? 'Não deu para converter essa foto. Confira a internet ou tire um print dela.' : t ? 'Essa imagem está com defeito. Tire um print dela e escolha o print.' : 'Esse arquivo não é uma imagem. Tire um print e escolha o print.');
}
