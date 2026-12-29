import { estilo, partes, marca } from '../site/visual.js';
import { aparencia } from './barbearia.js';
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const H = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin' };
export const acha = (env, slug) => /^[a-z0-9]{3,30}$/.test(slug) ? env.DB.prepare('SELECT * FROM lojas WHERE slug=?').bind(slug).first() : null;
export function pagina(env, linha, modo) {
  const l = aparencia(linha), [a, b] = partes(l.nome), m = marca(l), cli = modo === 'c', u = `${env.BASE}/${l.slug}`, img = l.logo ? env.BASE + l.logo : '';
  return new Response(`<!doctype html>
<html lang="pt-BR" data-modo="${modo}" data-loja="${l.slug}" style="${estilo(l.cor, l.fundo)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(l.nome)}${cli ? '' : ', painel'}</title><meta name="theme-color" content="${cli ? l.fundo : '#ffffff'}"><meta name="robots" content="noindex">${cli ? `<meta name="description" content="Agende seu horário"><meta property="og:title" content="${esc(l.nome)}"><meta property="og:description" content="Agende seu horário"><meta property="og:url" content="${u}">${img ? `<meta property="og:image" content="${img}">` : ''}` : ''}
<link rel="manifest" href="/${l.slug}/${cli ? 'app' : 'painel'}.webmanifest"><link rel="icon" href="${m}">${l.logo ? `<link rel="apple-touch-icon" href="${m}">` : ''}<link rel="stylesheet" href="/app.css">${cli ? '' : `<script>addEventListener('beforeinstallprompt',e=>{e.preventDefault();window.insta=e;dispatchEvent(new Event('podeinstalar'))})</script>`}</head>
<body data-mp-marketplace-page="checkout-api"><div class="app" id="app">
<div class="spl" id="spl" aria-hidden="true"><img class="lg${l.quad ? ' q' : ''}" src="${m}" alt=""><span>${esc(a)}</span><b>${esc(b)}</b></div>
<div class="to" id="to" role="status"></div><main class="v" id="v" tabindex="-1"></main><div class="ca" id="ca" role="region" aria-label="Seu pedido"></div><nav class="nv" id="nv" aria-label="Menu"></nav><section class="v fl" id="fl" hidden></section>
</div><script type="module" src="/app.js"></script></body></html>`, { headers: H });
}
export function manifesto(linha, modo) {
  const l = aparencia(linha), cli = modo === 'c', m = marca(l), n = (cli ? '' : 'Painel ') + l.nome;
  return new Response(JSON.stringify({ name: n, short_name: n.slice(0, 24), start_url: `/${l.slug}${cli ? '' : '/painel'}`, scope: `/${l.slug}`, display: 'standalone', background_color: cli ? l.fundo : '#ffffff', theme_color: cli ? l.fundo : '#ffffff', icons: [{ src: l.logo ? `/${l.slug}/icone-${linha.logo.slice(0, 8)}.svg` : m, sizes: 'any', type: 'image/svg+xml' }] }), { headers: { 'content-type': 'application/manifest+json', 'cache-control': 'no-cache' } });
}
export const nada = () => new Response('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Página não encontrada</title><style>body{margin:0;min-height:100dvh;display:grid;place-content:center;text-align:center;font:18px/1.5 system-ui,sans-serif;padding:24px;color:#17181a}h1{font-size:26px;margin:0 0 6px}p{margin:0;color:#686b71}</style><h1>Página não encontrada</h1><p>Confira o link com a sua barbearia.</p>', { status: 404, headers: H });
export async function icone(env, linha) {
  const f = linha.logo && await env.DB.prepare('SELECT dado FROM fotos WHERE id=?').bind(linha.logo).first(); if (!f?.dado) return nada();
  return new Response(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><image width="512" height="512" href="data:image/jpeg;base64,${f.dado}"/></svg>`, { headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=31536000, immutable', 'content-security-policy': "default-src 'none'; img-src data:", 'x-content-type-options': 'nosniff' } });
}
