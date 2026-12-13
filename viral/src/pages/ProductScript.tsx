import { Link, useNavigate, useParams } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { getProduct, brl, fmt, EMOJI, type Product } from '../data/catalog'
import { generatePackage, toScript } from '../lib/scriptgen'
import { saveProject, uid } from '../lib/storage'
import type { Script, ScriptPackage } from '../lib/types'
import ScriptEditor from '../components/ScriptEditor'

export default function ProductScript() {
  const { id } = useParams(); const nav = useNavigate()
  const [p, setP] = useState<Product | null>()
  const [pkg, setPkg] = useState<ScriptPackage>()
  const [script, setScript] = useState<Script>()
  const [idea, setIdea] = useState(0)
  const [busy, setBusy] = useState(false)

  const gen = async (prod: Product) => {
    setBusy(true); setPkg(undefined); setScript(undefined)
    const r = await generatePackage(prod)
    setPkg(r); setScript(toScript(r)); setIdea(0); setBusy(false)
  }
  useEffect(() => { if (id) getProduct(id).then(x => { setP(x ?? null); if (x) gen(x) }) }, [id])

  if (p === undefined) return <div className="p-4 text-zinc-400">Carregando…</div>
  if (p === null) return <div className="p-4 text-zinc-400">Produto não encontrado. <Link to="/" className="text-violet-400">Voltar</Link></div>

  const start = async () => {
    if (!pkg || !script) return
    const pid = uid()
    await saveProject({ id: pid, name: p.name, description: p.description, price: p.price, category: p.category, productId: p.id, ideas: pkg.ideias, ideaIndex: idea, tips: pkg.dicas, source: pkg.fonte, script, takes: [], createdAt: Date.now() })
    nav('/gravar/' + pid)
  }
  const ready = script && script.hook.length && script.body.length && script.cta.length

  return (
    <div className="pb-28">
      <div className="flex items-center gap-2 px-4 pt-4"><Link to="/" className="text-sm text-violet-400">‹ Produtos</Link></div>
      <div className="space-y-4 px-4 pt-2">
        <div className="card flex gap-3 p-3">
          {p.image
            ? <img src={p.image} alt="" referrerPolicy="no-referrer" className="h-16 w-16 shrink-0 rounded-xl bg-[#1d1d29] object-cover" />
            : <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-[#1d1d29] text-3xl">{EMOJI[p.category] ?? '🛍️'}</div>}
          <div className="min-w-0">
            <div className="text-sm font-semibold leading-snug">{p.name}</div>
            <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-zinc-400">{p.price > 0 && <span className="text-zinc-200">{brl(p.price)}</span>}{p.rating > 0 && <span>★ {p.rating}</span>}{p.sales > 0 && <span>{fmt(p.sales)} vendas</span>}{p.revenue > 0 && <span>R$ {fmt(p.revenue)} faturados</span>}</div>
            {p.url && <a href={p.url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-violet-300 underline">ver no TikTok</a>}
          </div>
        </div>

        {busy && <div className="card space-y-2 p-4 text-center"><div className="animate-pulse text-2xl">✨</div><div className="text-sm">Criando ideias e roteiro para este produto…</div></div>}

        {pkg && script && <>
          <div className="flex items-center justify-between">
            <span className="chip" style={pkg.fonte === 'ia' ? { background: '#14532d', color: '#86efac' } : undefined}>{pkg.fonte === 'ia' ? '✨ Criado por IA' : 'Modelo pronto (IA desligada)'}</span>
            <button className="text-sm text-violet-400" onClick={() => gen(p)}>🔄 Gerar outro</button>
          </div>

          <section className="space-y-2">
            <h2 className="font-semibold">💡 Ideias de vídeo</h2>
            <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1">
              {pkg.ideias.map((it, i) => (
                <button key={i} onClick={() => setIdea(i)} className={`card w-64 shrink-0 snap-start p-3 text-left ${i === idea ? '!border-violet-500' : ''}`}>
                  <div className="text-sm font-semibold">{i === idea ? '✓ ' : ''}{it.titulo}</div>
                  <div className="mt-1 text-xs text-zinc-300">{it.conceito}</div>
                  <div className="mt-2 text-xs text-zinc-400">📍 {it.cenario}</div>
                  <ul className="mt-1 list-disc pl-4 text-xs text-zinc-400">{it.mostrar.map(m => <li key={m}>{m}</li>)}</ul>
                </button>))}
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="font-semibold">✍️ Roteiro</h2>
            <p className="text-xs text-zinc-400">Você grava cada parte separada. Pode editar qualquer texto.</p>
            <ScriptEditor script={script} onChange={setScript} />
          </section>

          {pkg.dicas.length > 0 && <section className="card space-y-1 p-3">
            <h2 className="text-sm font-semibold">🎯 Dicas de gravação</h2>
            <ul className="list-disc space-y-1 pl-4 text-xs text-zinc-300">{pkg.dicas.map(d => <li key={d}>{d}</li>)}</ul>
          </section>}
        </>}
      </div>
      {pkg && <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-10 mx-auto max-w-md bg-gradient-to-t from-[#0b0b10] to-transparent px-4 pb-3 pt-6">
        <button className="btn w-full !py-4 text-base" disabled={!ready} onClick={start}>🎥 Começar a gravar</button>
      </div>}
    </div>
  )
}
