/* deixa o painel virar aplicativo; não guarda nada, só avisa quando está sem internet */
addEventListener('install',()=>skipWaiting());
addEventListener('activate',e=>e.waitUntil(clients.claim()));
addEventListener('fetch',e=>{if(e.request.mode!='navigate')return;
 e.respondWith(fetch(e.request).catch(()=>new Response('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sem internet</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:14px;text-align:center;font:17px system-ui;color:#17181a;background:#fff"><b style="font-size:22px">Sem internet</b><span>Confira a conexão e tente de novo.</span><button onclick="location.reload()" style="font:600 17px system-ui;border:0;border-radius:14px;padding:15px 24px;background:#17181a;color:#fff">Tentar de novo</button></body></html>',{status:503,headers:{'content-type':'text/html;charset=utf-8'}})))});
