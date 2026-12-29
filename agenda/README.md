# Agenda para barbearias (várias em um sistema só)

- `/<link>` app do cliente, `/<link>/painel` painel do barbeiro, `/admin/` painel de quem vende.
- `site/` telas; `functions/` e `lib/` servidor; `schema.sql` banco D1.
- Cada barbearia só enxerga o que é dela: toda consulta passa por `cerca()` (lib/base.js), que recusa consulta sem `$L`.
- Cloudflare Pages: diretório raiz `agenda`, saída `site`, sem comando de build. `wrangler.toml`: `BASE` (endereço de todos), `MP_APP_ID` e o banco.
- Segredos, só no painel do Cloudflare: `MP_CLIENT_SECRET` e `MP_WEBHOOK_SECRET`.
- No aplicativo do Mercado Pago, uma vez só: redirecionamento `BASE/api/mp/retorno`. O aviso de pagamento vai junto em cada cobrança.
- Publicar só este site: commit com `[CF-Pages-Skip]` e depois o gatilho de publicação do projeto.
