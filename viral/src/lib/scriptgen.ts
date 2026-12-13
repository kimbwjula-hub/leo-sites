import type { Idea, Line, ScriptPackage, Script } from './types'
import { uid } from './storage'
import { fmt } from '../data/catalog'

export interface ScriptInput { name: string; category?: string; price?: number; rating?: number; sales?: number; description?: string; highlights?: string[] }

// 1) Tenta a IA (função de servidor /api/roteiro). 2) Se não houver, usa o gerador local.
export async function generatePackage(p: ScriptInput): Promise<ScriptPackage> {
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 90000)
    const r = await fetch('/api/roteiro', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(p), signal: ctl.signal })
    clearTimeout(t)
    if (r.ok && (r.headers.get('content-type') ?? '').includes('json')) {
      const body = await r.json() as ScriptPackage
      if (body.gancho?.length && body.corpo?.length && body.chamada?.length) return { ...body, fonte: 'ia' }
    }
  } catch { /* sem servidor ou sem chave */ }
  return localPackage(p)
}

export function toScript(pkg: ScriptPackage): Script {
  const v = (l: Line) => ({ id: uid(), style: l.estilo, text: l.texto })
  return { hook: pkg.gancho.map(v), body: pkg.corpo.map(v), cta: pkg.chamada.map(v) }
}

// ---------- Gerador local (sem IA) ----------
type Group = 'beleza' | 'casa' | 'cozinha' | 'moda' | 'eletronicos' | 'pet' | 'geral'
const groupOf = (c = ''): Group => {
  const s = c.toLowerCase()
  if (/beleza|cabelo|pele|skin|maquia|perfum/.test(s)) return 'beleza'
  if (/cozinha|panela|aliment/.test(s)) return 'cozinha'
  if (/casa|têxt|text|móve|organiz|decor|limp/.test(s)) return 'casa'
  if (/moda|roupa|calç|tênis|íntim/.test(s)) return 'moda'
  if (/eletr|celular|fone|tech/.test(s)) return 'eletronicos'
  if (/pet/.test(s)) return 'pet'
  return 'geral'
}

const IDEAS: Record<Group, Idea[]> = {
  beleza: [
    { titulo: 'Antes e depois', conceito: 'Mostre a diferença do resultado na hora.', cenario: 'Banheiro ou penteadeira, perto de uma janela com luz natural.', mostrar: ['Como estava antes', 'A aplicação de perto', 'O resultado no espelho'] },
    { titulo: 'Rotina rápida', conceito: 'Encaixe o produto numa rotina de 1 minuto.', cenario: 'Em frente ao espelho, celular apoiado na altura dos olhos.', mostrar: ['Pegando o produto', 'Aplicando passo a passo', 'Pronta para sair'] },
    { titulo: 'Teste de textura', conceito: 'Close na textura e na sensação do produto.', cenario: 'Mesa clara com luz de frente.', mostrar: ['Embalagem', 'Textura na mão', 'Como absorve ou espalha'] },
  ],
  casa: [
    { titulo: 'Problema do dia a dia', conceito: 'Mostre o problema e resolva com o produto.', cenario: 'O cômodo onde o problema acontece.', mostrar: ['A bagunça ou o incômodo', 'Instalando ou usando', 'Como ficou'] },
    { titulo: 'Organização em 1 minuto', conceito: 'Transformação rápida do ambiente.', cenario: 'Armário, geladeira ou banheiro.', mostrar: ['Antes', 'Arrumando com o produto', 'Depois, com calma'] },
    { titulo: 'Teste de verdade', conceito: 'Prove que funciona testando na frente da câmera.', cenario: 'Ambiente real da casa, sem produção.', mostrar: ['O teste', 'O detalhe que convence', 'Sua reação'] },
  ],
  cozinha: [
    { titulo: 'Receita rápida', conceito: 'Faça algo simples usando o produto.', cenario: 'Bancada da cozinha, luz de cima ou de janela.', mostrar: ['Ingredientes', 'O produto em ação', 'O prato pronto'] },
    { titulo: 'Teste na prática', conceito: 'Mostre o principal benefício funcionando.', cenario: 'Fogão ou bancada.', mostrar: ['O desafio', 'O produto resolvendo', 'A limpeza depois'] },
    { titulo: 'Unboxing', conceito: 'Abra e mostre tudo que vem.', cenario: 'Mesa limpa.', mostrar: ['A caixa', 'Cada peça', 'Primeira impressão'] },
  ],
  moda: [
    { titulo: 'Provador', conceito: 'Vista e mostre o caimento.', cenario: 'Espelho de corpo inteiro com boa luz.', mostrar: ['Peça na mão', 'Vestindo', 'Girando para mostrar o caimento'] },
    { titulo: '3 jeitos de usar', conceito: 'Mesma peça em três combinações.', cenario: 'Quarto ou closet.', mostrar: ['Look 1', 'Look 2', 'Look 3'] },
    { titulo: 'Teste de qualidade', conceito: 'Mostre tecido, costura e detalhes.', cenario: 'Mesa ou cama com luz natural.', mostrar: ['Tecido de perto', 'Esticando', 'Detalhes e etiqueta'] },
  ],
  eletronicos: [
    { titulo: 'Uso no dia a dia', conceito: 'Mostre o produto resolvendo algo da rotina.', cenario: 'Onde você usaria de verdade (rua, mesa, academia).', mostrar: ['O problema', 'Usando', 'O detalhe que surpreende'] },
    { titulo: 'Unboxing e primeira vez', conceito: 'Abra e ligue pela primeira vez.', cenario: 'Mesa limpa com luz de frente.', mostrar: ['A caixa', 'Ligando', 'Primeira reação'] },
    { titulo: 'Teste de resistência', conceito: 'Teste o ponto forte do produto.', cenario: 'Ambiente seguro para o teste.', mostrar: ['Preparando o teste', 'O teste', 'O resultado'] },
  ],
  pet: [
    { titulo: 'Reação do pet', conceito: 'Mostre o pet usando o produto.', cenario: 'Onde o pet fica em casa.', mostrar: ['O pet antes', 'Usando o produto', 'A reação dele'] },
    { titulo: 'Problema resolvido', conceito: 'Mostre o incômodo e a solução.', cenario: 'Sofá, cama ou área do pet.', mostrar: ['O problema', 'Usando', 'Resultado'] },
    { titulo: 'Rotina com o pet', conceito: 'Produto encaixado no dia a dia.', cenario: 'Casa, em um momento natural.', mostrar: ['Momento da rotina', 'O produto', 'Pet feliz'] },
  ],
  geral: [
    { titulo: 'Problema e solução', conceito: 'Mostre o incômodo e resolva com o produto.', cenario: 'Onde o problema acontece.', mostrar: ['O problema', 'O produto em uso', 'O resultado'] },
    { titulo: 'Unboxing', conceito: 'Abra e mostre tudo.', cenario: 'Mesa limpa.', mostrar: ['A caixa', 'O produto', 'Primeira impressão'] },
    { titulo: 'Teste sincero', conceito: 'Use de verdade e dê sua opinião.', cenario: 'Ambiente real, sem produção.', mostrar: ['Usando', 'O ponto forte', 'Sua opinião'] },
  ],
}

const TIPS: Record<Group, string[]> = {
  beleza: ['Grave perto de uma janela: luz natural mostra melhor o resultado.', 'Faça um close de 2 segundos na aplicação.', 'Mostre o rosto ou o cabelo antes de começar.'],
  casa: ['Mostre o antes por pelo menos 2 segundos.', 'Grave o ambiente real, sem arrumar demais: parece mais verdadeiro.', 'Termine com o resultado parado na tela.'],
  cozinha: ['Deixe a bancada limpa e com luz de frente.', 'Mostre o resultado de perto, com movimento.', 'Som de cozinha ajuda: não coloque música alta.'],
  moda: ['Use um espelho de corpo inteiro.', 'Gire devagar para mostrar o caimento.', 'Mostre o tecido de perto com a mão.'],
  eletronicos: ['Grave a tela sem reflexo, de lado para a janela.', 'Mostre o produto funcionando nos primeiros segundos.', 'Fale de um uso real seu.'],
  pet: ['Tenha um petisco à mão para chamar a atenção do pet.', 'Grave na altura do pet.', 'Deixe a reação dele aparecer sem cortes.'],
  geral: ['Celular na vertical, na altura dos olhos.', 'Fale olhando para a câmera, não para a tela.', 'Mostre o produto nos 3 primeiros segundos.'],
}

export function localPackage(p: ScriptInput): ScriptPackage {
  const g = groupOf(p.category)
  const n = p.name.trim() || 'esse produto'
  const destaque = p.highlights?.[0] ?? (p.description ? p.description.split(/[.\n]/)[0] : 'ele resolve um problema do dia a dia')
  const destaque2 = p.highlights?.[1]
  const prova = p.sales && p.sales >= 1000 ? `mais de ${fmt(Math.floor(p.sales / 1000) * 1000)} pessoas já compraram` : 'muita gente está comprando'
  const preco = p.price ? `R$ ${p.price.toFixed(2).replace('.', ',')}` : ''
  return {
    fonte: 'modelo',
    ideias: IDEAS[g],
    gancho: [
      { estilo: 'Atenção', texto: `Para tudo! Você precisa conhecer ${n}.` },
      { estilo: 'Curiosidade', texto: `Eu não acreditei até testar ${n}. Olha isso.` },
      { estilo: 'Problema e solução', texto: `Se você sofre com isso, ${n} resolve.` },
      { estilo: 'Prova social', texto: `${prova[0].toUpperCase() + prova.slice(1)}. Eu fui ver por quê.` },
    ],
    corpo: [
      { estilo: 'Demonstração', texto: `Olha como funciona. ${destaque}. ${destaque2 ? destaque2 + '. ' : ''}Estou mostrando na prática, sem corte.` },
      { estilo: 'Benefício', texto: `O que mais me ganhou foi isso: ${destaque.toLowerCase()}. É simples de usar e faz diferença no dia a dia.` },
      { estilo: 'Opinião sincera', texto: `Vou falar a verdade: comprei sem muita expectativa. ${destaque}. Agora entendo por que ${prova}.` },
    ],
    chamada: [
      { estilo: 'Oferta', texto: `${preco ? `Está saindo por ${preco}. ` : ''}Toca no carrinho laranja e garante o seu.` },
      { estilo: 'Urgência', texto: 'Esse preço não fica assim por muito tempo. Toca no carrinho laranja agora.' },
      { estilo: 'Direta', texto: 'O link está no carrinho laranja aqui embaixo. Depois me conta o que achou.' },
    ],
    dicas: TIPS[g],
  }
}

const HL_STYLES = ['Atenção', 'Curiosidade', 'Problema e solução', 'Benefício', 'Demonstração', 'Prova social']
export function generateHeadlines(name: string, n = 15) {
  const p = name.trim() || 'esse produto'
  const t: Record<string, string[]> = {
    'Atenção': [`PARE antes de comprar ${p}`, `Ninguém te conta isso sobre ${p}`],
    'Curiosidade': [`O que ${p} faz que eu não esperava`, `Por que todo mundo quer ${p}?`],
    'Problema e solução': [`Chega de sofrer: ${p} resolve`, `Esse problema acaba com ${p}`],
    'Benefício': [`${p} em 1 minuto`, `Mais prático com ${p}`],
    'Demonstração': [`Testei ${p} na prática`, `${p}: veja funcionando`],
    'Prova social': [`${p} está esgotando`, `Por que ${p} virou febre`],
  }
  return Array.from({ length: n }, (_, k) => { const s = HL_STYLES[k % HL_STYLES.length]; const l = t[s]; return { estilo: s, texto: l[Math.floor(k / HL_STYLES.length) % l.length] } })
}
