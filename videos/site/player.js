/* Mostra o vídeo de onde ele estiver: arquivo daqui, Drive, YouTube ou outro link. */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export function fonte(e, base) {
  if (e.arquivo) return { tipo: 'arq', src: base + e.arquivo, baixar: base + e.arquivo + '?baixar' };
  if (!e.url) return null; let u; try { u = new URL(e.url); } catch { return null; } const h = u.hostname.replace(/^(www|m)\./, '');
  if (h === 'drive.google.com') { const id = u.pathname.match(/\/file\/d\/([\w-]{10,})/)?.[1] || (/^\/(open|uc)$/.test(u.pathname) && u.searchParams.get('id')); if (id && /^[\w-]+$/.test(id)) return { tipo: 'frame', src: `https://drive.google.com/file/d/${id}/preview`, baixar: `https://drive.google.com/uc?export=download&id=${id}` }; }
  if (h === 'youtu.be' || h === 'youtube.com') { const m = h === 'youtu.be' ? u.pathname.slice(1) : u.searchParams.get('v') || u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1], deitado = !u.pathname.startsWith('/shorts/'); if (/^[\w-]{11}$/.test(m || '')) return { tipo: 'frame', deitado, src: `https://www.youtube-nocookie.com/embed/${m}` }; }
  return { tipo: 'link', src: u.href };
}
export function player(e, base) {
  const f = fonte(e, base); if (!f) return '';
  if (f.tipo === 'arq') return `<div class="pl"><video src="${f.src}#t=0.1" controls playsinline preload="metadata"></video></div>`;
  if (f.tipo === 'frame') return `<div class="pl fr${f.deitado ? ' dt' : ''}"><iframe src="${f.src}" title="${esc(e.nome || 'Vídeo')}" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>`;
  return `<a class="bt s" href="${esc(f.src)}" target="_blank" rel="noopener noreferrer">Abrir vídeo</a>`;
}
export async function copia(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch {}
  const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; a.readOnly = true; document.body.append(a); a.select(); a.setSelectionRange(0, t.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch {} a.remove(); return ok;
}
