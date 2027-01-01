# Nitro Vídeos (assinatura de vídeos)

- `site/` telas do dono: clientes, assinatura, vídeos a entregar, materiais. `functions/` e `lib/` servidor; `schema.sql` banco D1.
- O mês de cada cliente vai de um pagamento ao outro (`clientes.vence`); as entregas contam nesse ciclo.
- Fotos ficam no D1. Para aceitar vídeo, ativar o R2 e ligar um bucket com o nome `ARQ`.
- Cloudflare Pages: diretório raiz `videos`, saída `site`, sem comando de build.
- Publicar só este site: commit com `[CF-Pages-Skip]` e depois o gatilho de publicação do projeto.
- `site/cliente.html` área do cliente, aberta por `/cliente#<clientes.chave>`, sem senha: vê, aprova, pede ajuste, copia a legenda e paga no Pix.
- Vídeo sobe em partes (`video-inicio`, `video-parte`, `video-fim`) para o R2.
- Antes de publicar esta versão, rodar `migra-2.sql` uma vez no banco que já existe. Banco novo usa só o `schema.sql`.
