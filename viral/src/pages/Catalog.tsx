import { Link, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { searchProducts, productFromLink, remember, brl, fmt, EMOJI, type Product } from '../data/catalog'
import { CATEGORIES } from '../../shared/catalog'
import { Header, DemoBadge } from '../components/ui'

const LINK_ERR: Record<string, string> = {
  link_invalido: 'Esse não parece um link do TikTok. Copie o link do produto no app do TikTok (Compartilhar → Copiar link).',
  sem_id_de_produto: 'Não achei um produto nesse link. Use o link da página do produto, não de um vídeo.',
  sem_servidor: 'A busca por link só funciona com o app publicado (servidor ligado).',
  sem_conexao: 'Sem conexão. Tente de novo.',
}

function PasteLink() {
  const nav = useNavigate()
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const go = async () => {
    setBusy(true); setMsg('')
    const r = await productFromLink(url)
    setBusy(false)
    if ('error' in r) return setMsg(LINK_ERR[r.error] ?? 'Não consegui ler esse link.')
    if (r.origem === 'so_id') return nav('/roteiro', { state: { aviso: 'Achei o produto, mas não consegui as informações dele. Complete o nome e a descrição abaixo.', url: r.produto.url } })
    remember(r.produto); nav('/produto/' + r.produto.id)
  }
  return (
    <div className="card space-y-2 p-3">
      <div className="text-sm font-semibold">🔗 Colar link do produto no TikTok</div>
      <div className="flex gap-2">
        <input value={url} onChange={e => setUrl(e.target.value)} inputMode="url" placeholder="https://vt.tiktok.com/…" className="min-w-0 flex-1 rounded-lg bg-[#0f0f16] px-3 py-2 text-sm outline-none" />
        <button className="btn !py-2" disabled={!url.trim() || busy} onClick={go}>{busy ? '…' : 'Buscar'}</button>
      </div>
      {msg && <div className="text-xs text-amber-300">{msg}</div>}
    </div>
  )
}

export default function Catalog() {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [ordem, setOrdem] = useState<'vendas' | 'decolando'>('vendas')
  const [list, setList] = useState<Product[]>([])
  const [demo, setDemo] = useState(true)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    setLoading(true)
    const t = setTimeout(() => searchProducts(q, cat, ordem).then(r => { setList(r.produtos); setDemo(r.demo); setLoading(false) }), 250)
    return () => clearTimeout(t)
  }, [q, cat, ordem])

  return (
    <div>
      <Header title="Produtos" sub="Escolha um produto. O roteiro sai pronto." right={demo ? <DemoBadge /> : undefined} />
      <div className="space-y-3 px-4">
        <PasteLink />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔎 Buscar produto pelo nome…" className="card w-full px-3 py-3 text-sm outline-none" />
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4">
          <button onClick={() => setCat('')} className={`chip ${!cat ? 'on' : ''}`}>Todos</button>
          {CATEGORIES.map(c => <button key={c} onClick={() => setCat(c)} className={`chip ${cat === c ? 'on' : ''}`}>{EMOJI[c]} {c}</button>)}
        </div>
        <div className="flex gap-2">
          <button onClick={() => setOrdem('vendas')} className={`chip ${ordem === 'vendas' ? 'on' : ''}`}>Mais vendidos</button>
          <button onClick={() => setOrdem('decolando')} className={`chip ${ordem === 'decolando' ? 'on' : ''}`}>🚀 Decolando</button>
        </div>
        {loading && <div className="py-6 text-center text-sm text-zinc-500">Carregando…</div>}
        {!loading && list.length === 0 && <div className="card p-4 text-sm text-zinc-400">Nenhum produto encontrado.</div>}
        {!loading && list.map((p, i) => (
          <Link key={p.id} to={`/produto/${p.id}`} className="card flex items-center gap-3 p-3 active:bg-[#1b1b26]">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-[#1d1d29] text-2xl">{EMOJI[p.category] ?? '🛍️'}</div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-zinc-500">#{i + 1} · {p.category}</div>
              <div className="line-clamp-2 text-sm font-medium leading-snug">{p.name}</div>
              <div className="mt-0.5 flex gap-3 text-xs text-zinc-400"><span className="text-zinc-200">{brl(p.price)}</span><span>{fmt(p.sales)} vendas</span>
                <span className={p.weekVsMonth >= 0 ? 'text-emerald-400' : 'text-rose-400'}>{p.weekVsMonth > 0 ? '↑' : p.weekVsMonth < 0 ? '↓' : ''}{Math.abs(p.weekVsMonth)}%</span></div>
            </div>
            <span className="text-violet-400">›</span>
          </Link>))}
        <Link to="/roteiro" className="card block p-3 text-center text-sm text-violet-300">Seu produto não está na lista? Descreva ele aqui →</Link>
      </div>
    </div>
  )
}
