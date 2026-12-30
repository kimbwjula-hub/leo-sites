/* o endereço da foto é sorteado: só abre quem recebeu a lista */
export async function onRequest({ env, params }) {
  const f = /^[0-9a-f]{32}$/.test(params.id) && await env.DB.prepare('SELECT dado FROM fotos WHERE id=?').bind(params.id).first();
  if (!f) return new Response('não encontrada', { status: 404 });
  return new Response(Uint8Array.from(atob(f.dado), c => c.charCodeAt(0)), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff' } });
}
