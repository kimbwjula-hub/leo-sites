/* Sobe um vídeo em partes. Cada parte tenta de novo sozinha se a internet falhar. */
const TIPO = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', '3gp': 'video/3gpp', mkv: 'video/x-matroska', avi: 'video/x-msvideo' };
export const mimeV = f => { const t = f.type.split(';')[0]; return t === 'video/x-m4v' ? 'video/mp4' : t.startsWith('video/') ? t : t ? '' : TIPO[f.name.split('.').pop().toLowerCase()] || ''; };
const ESPERA = [0, 1500, 4000, 8000];
export async function sobeVideo(api, f, id, tipo, conta) {
  conta(0); const { k, parte } = await api('video-inicio', { id, tipo, nome: f.name, mime: mimeV(f), tam: f.size }), n = Math.ceil(f.size / parte), partes = [];
  for (let i = 0; i < n; i++) {
    let erro; const corpo = f.slice(i * parte, (i + 1) * parte);
    for (const t of ESPERA) {
      if (t) await new Promise(r => setTimeout(r, t));
      try {
        const r = await fetch(`/api/video-parte?k=${k}&n=${i + 1}`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: corpo }), j = await r.json().catch(() => ({}));
        if (r.ok) { partes.push(j.etag); erro = null; break; } erro = j.erro; if (r.status < 500) break;
      } catch { erro = 'A internet caiu no meio do envio. Tente de novo.'; }
    }
    if (erro !== null) throw new Error(erro || 'O vídeo não chegou inteiro. Envie de novo.');
    conta(Math.round((i + 1) / n * 100));
  }
  return (await api('video-fim', { k, partes })).arquivo;
}
