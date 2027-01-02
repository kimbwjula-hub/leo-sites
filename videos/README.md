# Nitro Vídeos

SaaS de vídeos prontos para empresas de energia solar. O cliente coloca a marca uma vez, o aparelho dele monta o vídeo.

- `src/` telas (app do cliente, painel do dono, entrada). `node constroi.mjs` gera `site/c/*`, `site/entrada.js` e `site/entrada.css`; `--teste` gera legível e aceita localhost. Depende de `esbuild` e `javascript-obfuscator` (pasta na variável `FERR`).
- `functions/` e `lib/` servidor. `/api/p/*` só com a sessão do painel, `/api/a/*` só com a do cliente. `/c/*`, `/modelos/*`, `/app` e `/painel` também só saem com sessão. `_routes.json` libera por nome o que é público; o resto passa pelo servidor.
- Bancos D1: `DB` (principal, `schema.sql`; quem tinha o antigo roda `migra-3.sql` uma vez) e `MODELOS1` (pedaços dos vídeos, `modelos.sql`; dá para somar `MODELOS2`...).
- R2 com o nome `ARQ`: quando existir, liga o envio de arquivo de vídeo exclusivo.
- Regra do mês: `lib/conta.js` e `lib/datas.js`. Pagamento: `POST caiu` e `POST desfazer` em `lib/painel.js`.
- Publicar só este site: commit com `[CF-Pages-Skip]` e depois refazer a publicação do projeto `nitrovideos` no Cloudflare (raiz `videos`, saída `site`, sem comando de build).
