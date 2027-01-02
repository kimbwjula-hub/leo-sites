/* Logo, fotos e vídeos dos clientes. */
import { Erro, sorteia, imagem, bytes } from './base.js';
export async function arquivo(x, id, mini) {
  const a = /^[0-9a-f]{32}$/.test(id) && await x.db.prepare(`SELECT tipo,nome,mime,${mini ? 'mini' : 'dado'} d FROM arquivos WHERE id=? AND tipo<>'link'`).bind(id).first(); if (!a) throw new Erro('Arquivo não encontrado.', 404);
  const h = { 'content-type': a.mime, 'cache-control': 'private, max-age=31536000, immutable', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox" };
  if (x.url.searchParams.has('baixar')) h['content-disposition'] = `attachment; filename="${(a.nome || a.tipo).normalize('NFD').replace(/[^\w.-]+/g, '-').replace(/\.[a-z0-9]+$/i, '')}.${{ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'video/quicktime': 'mov', 'video/webm': 'webm' }[a.mime] || 'mp4'}"`;
  if (mini && a.d) h['content-type'] = 'image/jpeg'; if (a.d) return new Response(bytes(a.d), { headers: h }); if (!x.env.ARQ || mini) throw new Erro('Arquivo não encontrado.', 404);
  const o = await x.env.ARQ.get(id, { range: x.req.headers }); if (!o) throw new Erro('Arquivo não encontrado.', 404); h['accept-ranges'] = 'bytes'; const r = x.req.headers.has('range') && o.range;
  if (r) { const i = r.offset ?? o.size - r.suffix, n = r.length ?? o.size - i; h['content-range'] = `bytes ${i}-${i + n - 1}/${o.size}`; } return new Response(o.body, { status: r ? 206 : 200, headers: h });
}
export async function poeLogo(x, id, d) {
  const i = imagem(d, 6e5, 'Essa logo ficou pesada demais. Tente outra imagem.'), k = sorteia(), v = await x.db.prepare('SELECT logo FROM clientes WHERE id=?').bind(id).first();
  await x.db.batch([x.db.prepare("INSERT INTO arquivos (id,cliente,tipo,mime,dado,criado) VALUES (?,?,'logo',?,?,?)").bind(k, id, i.mime, i.dado, Date.now()), x.db.prepare('UPDATE clientes SET logo=? WHERE id=?').bind(k, id), x.db.prepare('DELETE FROM arquivos WHERE id=?').bind(v?.logo ?? '')]); return k;
}
