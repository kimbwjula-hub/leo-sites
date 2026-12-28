# Leão Arte — agendamento com Mercado Pago

- `site/` telas (cliente em `/`, barbeiro em `/painel/`); `functions/` e `lib/` servidor; `schema.sql` banco D1.
- Cloudflare Pages: diretório raiz `leao`, saída `site`, sem comando de build.
- `wrangler.toml`: `BASE`, `MP_APP_ID` (público) e o `database_id`.
- Segredos, só no painel do Cloudflare: `MP_CLIENT_SECRET` e `MP_WEBHOOK_SECRET`. Opcional: `MP_TOKEN_ENCRYPTION_KEY`.
- No aplicativo do Mercado Pago: redirecionamento `BASE/api/mp/retorno`; aviso `BASE/api/mp/aviso` (Pagamentos e Vinculação de aplicações).

## Publicar só este site
O repositório é dividido com outros sites. Para não republicar todos, a mensagem do commit leva `[CF-Pages-Skip]` e a publicação é feita pelo gatilho `publicar-leao`, em Settings > Deploy Hooks do projeto `leaoarte-app`.
