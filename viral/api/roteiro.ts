// Função de servidor (Vercel): gera ideias e roteiro com IA a partir de um produto.
// Precisa da variável de ambiente ANTHROPIC_API_KEY configurada na hospedagem.
// Sem a chave, responde 501 e o app usa o gerador local de modelos.
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'

const Line = z.object({ estilo: z.string(), texto: z.string() })
const Package = z.object({
  ideias: z.array(z.object({ titulo: z.string(), conceito: z.string(), cenario: z.string(), mostrar: z.array(z.string()) })),
  gancho: z.array(Line),
  corpo: z.array(Line),
  chamada: z.array(Line),
  dicas: z.array(z.string()),
})

const Input = z.object({
  name: z.string().min(1).max(300),
  category: z.string().max(100).optional(),
  price: z.number().optional(),
  rating: z.number().optional(),
  sales: z.number().optional(),
  description: z.string().max(3000).optional(),
  highlights: z.array(z.string().max(300)).max(20).optional(),
})

const SYSTEM = `Você é roteirista de vídeos curtos (15 a 40 segundos) para quem vende como afiliado no TikTok Shop Brasil.
A pessoa vai gravar sozinha, com o celular, lendo o seu texto num teleprompter.

Escreva em português do Brasil, falado, natural e direto, como um criador de conteúdo falaria para a câmera.
Frases curtas, fáceis de ler em voz alta. Sem hashtags, sem emojis no texto falado, sem marcações de cena dentro das falas.

Entregue:
- 3 ideias de vídeo diferentes entre si. Cada uma com título curto, conceito em uma frase, onde gravar (cenário) e 2 a 4 coisas para mostrar na câmera.
- 4 ganchos de no máximo 2 frases (cerca de 3 segundos falados), cada um num estilo diferente (por exemplo: atenção, curiosidade, problema e solução, prova social).
- 3 corpos de 3 a 5 frases que mostram o produto em uso e o principal benefício.
- 3 chamadas finais de 1 a 2 frases que mandam a pessoa tocar no carrinho laranja.
- 3 a 5 dicas práticas de gravação para esse produto.

Cada gancho, corpo e chamada precisa funcionar combinado com qualquer outro, porque eles são gravados separados e depois combinados.
Use só as informações do produto que foram dadas. Não invente características, resultados, garantias, descontos ou promessas de saúde que não estejam nos dados.
Números de vendas e nota podem ser usados como prova social, arredondados ("mais de 100 mil vendidos").`

export async function POST(req: Request): Promise<Response> {
  if (!process.env.ANTHROPIC_API_KEY) return Response.json({ error: 'ia_desligada' }, { status: 501 })

  const parsed = Input.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return Response.json({ error: 'produto_invalido' }, { status: 400 })
  const p = parsed.data

  const dados = [
    `Produto: ${p.name}`,
    p.category && `Categoria: ${p.category}`,
    p.price !== undefined && p.price > 0 && `Preço: R$ ${p.price.toFixed(2).replace('.', ',')}`,
    p.rating !== undefined && p.rating > 0 && `Nota: ${p.rating}`,
    p.sales !== undefined && p.sales > 0 && `Vendas no período: ${p.sales}`,
    p.description && `Descrição: ${p.description}`,
    p.highlights?.length && `Destaques: ${p.highlights.join('; ')}`,
  ].filter(Boolean).join('\n')

  const client = new Anthropic()
  try {
    const r = await client.beta.messages.parse({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: betaZodOutputFormat(Package) },
      system: SYSTEM,
      messages: [{ role: 'user', content: `Crie as ideias e o roteiro para este produto:\n\n${dados}` }],
    })
    if (r.stop_reason === 'refusal' || !r.parsed_output) return Response.json({ error: 'sem_resposta' }, { status: 502 })
    return Response.json({ ...r.parsed_output, fonte: 'ia' })
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) return Response.json({ error: 'chave_invalida' }, { status: 502 })
    if (error instanceof Anthropic.RateLimitError) return Response.json({ error: 'limite' }, { status: 429 })
    if (error instanceof Anthropic.APIError) return Response.json({ error: 'erro_ia', status: error.status }, { status: 502 })
    return Response.json({ error: 'erro_interno' }, { status: 500 })
  }
}
