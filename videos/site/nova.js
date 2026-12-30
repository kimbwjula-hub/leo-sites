/* O aplicativo baixado fica aberto na memória e não busca a versão nova sozinho.
   Aqui ele compara os arquivos com os do site e recarrega quando mudou, sem atrapalhar quem está no meio de algo. */
let arq, base, velha = false, toque = 0, livre = () => true, indo;
const ler = async () => (await Promise.all(arq.map(async u => {
  const r = await fetch(u, { method: 'HEAD', cache: 'no-store' }), e = r.headers.get('etag'); if (!r.ok || !e) throw 0; return u + e.replace(/^W\//, '');
}))).join();
function troca() {
  try { const u = +sessionStorage.getItem('nova') || 0; if (Date.now() - u < 6e4) return false; sessionStorage.setItem('nova', Date.now()); } catch {}
  location.reload(); return true;
}
/* agora: a pessoa acabou de abrir o aplicativo ou tocou em Atualizar */
export async function confere(agora) {
  if (indo) return false; indo = true;
  try { const n = await ler(); base ??= n; velha ||= n !== base; } catch {} finally { indo = false; }
  return velha && !document.hidden && livre() && (agora || Date.now() - toque > 15e3) ? troca() : false;
}
export function vigia(f) {
  livre = f;
  arq = [...new Set([...document.querySelectorAll('script[src],link[rel=stylesheet]')].map(e => e.src || e.href).concat(performance.getEntriesByType('resource').map(e => e.name)).map(u => new URL(u, location.href)).filter(u => u.origin === location.origin && /\.(js|css)$/.test(u.pathname)).map(u => u.pathname))].sort();
  confere(); addEventListener('pointerdown', () => { toque = Date.now(); }, true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) confere(true); });
  setInterval(() => { if (!document.hidden) confere(); }, 6e4);
}
