import { pagina, manifesto, acha, nada } from '../../lib/pagina.js';
// /barbearia abre o app do cliente; /barbearia/painel, o do barbeiro.
export async function onRequestGet({ env, params, request }) {
  const slug = String(params.loja), r = [].concat(params.resto || []).join('/');
  const l = await acha(env, slug.toLowerCase());
  if (!l) return nada();
  if (slug !== l.slug) return Response.redirect(`${env.BASE}/${l.slug}${r ? '/' + r : ''}${new URL(request.url).search}`, 302);
  if (r === '' || r === 'agendamento' || r === 'agendar') return pagina(env, l, 'c');
  if (r === 'painel') return pagina(env, l, 'b');
  if (r === 'app.webmanifest') return manifesto(l, 'c');
  if (r === 'painel.webmanifest') return manifesto(l, 'b');
  return nada();
}
