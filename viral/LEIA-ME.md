# App Viral (PWA para celular)

Fluxo: **escolher produto → ideias e roteiro saem prontos → gravar com teleprompter**.

## Rodar no computador
    npm install
    npm run dev        # http://localhost:5173  (sem IA e com catálogo de exemplo)
    npm run build      # gera dist/

## Publicar (Vercel)
O projeto já tem as funções de servidor em `api/`:
- `api/roteiro.ts` — gera ideias + roteiro com IA (Claude Opus 5.5, saída validada em JSON,
  com troca automática de modelo se a resposta for recusada).
- `api/produtos.ts` — catálogo de produtos.
- `api/produto-link.ts` — recebe o link de um produto do TikTok e devolve as informações dele
  (1º fornecedor EchoTik pelo ID do produto; 2º dados públicos de compartilhamento da página;
  3º só o ID, e a pessoa completa).

Variáveis de ambiente na Vercel (Settings → Environment Variables):
| Variável | Para quê | Sem ela |
|---|---|---|
| `ANTHROPIC_API_KEY` | IA do roteiro (chave em console.anthropic.com) | usa modelos prontos de texto |
| `ECHOTIK_USERNAME`, `ECHOTIK_PASSWORD` | catálogo real do TikTok Shop (conta de API EchoTik) | usa catálogo de exemplo |
| `ECHOTIK_PRODUCT_LIST_URL` | opcional: endereço da lista de produtos | usa o padrão do código |
| `ECHOTIK_PRODUCT_DETAIL_URL` | opcional: endereço do detalhe de um produto (para "colar link") | usa o padrão do código |

As chaves ficam só no servidor; nunca vão para o celular.

**Atenção:** a integração com a EchoTik (`api/produtos.ts`, funções `GET` e `fromEchoTik`)
(`shared/echotik.ts`, `api/produtos.ts`, `api/produto-link.ts`) foi escrita sem acesso à documentação oficial.
A leitura da página do TikTok foi testada com páginas simuladas: o TikTok pode bloquear ou mudar a página. Confira endereço, parâmetros e nomes de
campos na documentação da sua conta antes de usar.

## Usar no celular
A câmera só funciona em HTTPS. Abra o link publicado no celular e use
"Adicionar à tela inicial" para instalar como app.

## O que já funciona
- Colar link do produto no TikTok (inclusive link curto vt.tiktok.com, com texto junto).
- Catálogo com busca, categorias e ordenação (mais vendidos / decolando).
- Ao tocar num produto: 3 ideias de vídeo (cenário e o que mostrar), roteiro com
  4 ganchos, 3 corpos e 3 chamadas (editáveis) e dicas de gravação.
- Produto fora do catálogo: tela "Meu produto" para descrever e gerar.
- Gravação em tela cheia com teleprompter: rolagem automática, velocidade e tamanho
  da letra ajustáveis, contagem 3-2-1, revisão do take, gravação guiada gancho → corpo → chamada.
- Tudo salvo no aparelho (IndexedDB). Multiplicador continua disponível em "Meus roteiros".
