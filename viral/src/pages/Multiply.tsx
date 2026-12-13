import { Link, useParams } from 'react-router-dom'
import { useEffect, useMemo, useRef, useState } from 'react'
import { getProject, getTakeBlob } from '../lib/storage'
import { buildCombos, takesByBlock, type Combo } from '../lib/combos'
import { generateHeadlines } from '../lib/scriptgen'
import { BLOCKS, type Project } from '../lib/types'
import { Header } from '../components/ui'

function SeqPlayer({ combo }: { combo: Combo }) {
  const [urls, setUrls] = useState<string[]>([])
  const [i, setI] = useState(0)
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    let alive = true; const made: string[] = []
    setUrls([]); setI(0)
    Promise.all([combo.hook, combo.body, combo.cta].map(t => getTakeBlob(t.id))).then(bs => {
      if (!alive) return
      const u = bs.map(b => { const x = URL.createObjectURL(b!); made.push(x); return x }); setUrls(u)
    })
    return () => { alive = false; made.forEach(URL.revokeObjectURL) }
  }, [combo.key])
  useEffect(() => { ref.current?.play().catch(() => {}) }, [i, urls])
  if (!urls.length) return <div className="grid h-64 place-items-center text-sm text-zinc-400">Carregando…</div>
  return (
    <div className="relative overflow-hidden rounded-2xl bg-black" style={{ aspectRatio: '9/14' }}>
      <video key={i} ref={ref} src={urls[i]} playsInline controls={false} autoPlay onEnded={() => setI(n => (n + 1 < urls.length ? n + 1 : 0))} onClick={e => (e.currentTarget.paused ? e.currentTarget.play() : e.currentTarget.pause())} className="h-full w-full object-cover" />
      <div className="absolute inset-x-0 top-2 flex justify-center gap-1">{BLOCKS.map((b, k) => <span key={b.type} className={`chip ${k === i ? 'on' : ''}`}>{b.label}</span>)}</div>
    </div>
  )
}

function download(blob: Blob, name: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

export default function Multiply() {
  const { id } = useParams()
  const [p, setP] = useState<Project>()
  const [sel, setSel] = useState<string>()
  const [copied, setCopied] = useState(false)
  useEffect(() => { if (id) getProject(id).then(setP) }, [id])
  const combos = useMemo(() => (p ? buildCombos(p) : []), [p])
  if (!p) return <div className="p-4 text-zinc-400">Carregando…</div>
  const counts = BLOCKS.map(b => takesByBlock(p, b.type).length)
  const missing = BLOCKS.filter((_, i) => counts[i] === 0)
  const cur = combos.find(c => c.key === sel) ?? combos[0]
  const headlines = generateHeadlines(p.name)

  const saveParts = async (c: Combo) => {
    for (const [k, t] of [['gancho', c.hook], ['corpo', c.body], ['chamada', c.cta]] as const) {
      const b = await getTakeBlob(t.id); if (b) download(b, `${p.name}-${c.label.replace(/\s/g, '')}-${k}.${b.type.includes('mp4') ? 'mp4' : 'webm'}`)
    }
  }

  return (
    <div>
      <Header title="Multiplicador" sub={p.name} right={<Link to={'/gravar/' + p.id} className="text-sm text-violet-400">gravar mais</Link>} />
      <div className="space-y-4 px-4">
        <div className="card p-3 text-center">
          <div className="text-3xl font-bold">{combos.length}</div>
          <div className="text-xs text-zinc-400">vídeos diferentes · {counts[0]} ganchos × {counts[1]} corpos × {counts[2]} chamadas</div>
        </div>
        {missing.length > 0 && <div className="card p-3 text-sm text-amber-300">Falta gravar pelo menos 1 take de: {missing.map(m => m.label).join(', ')}. <Link to={'/gravar/' + p.id} className="underline">Ir gravar</Link></div>}

        {cur && <>
          <SeqPlayer combo={cur} />
          <div className="flex gap-2"><button className="btn ghost flex-1" onClick={() => saveParts(cur)}>⬇ Baixar as 3 partes</button></div>
          <p className="text-xs text-zinc-500">A junção em um único arquivo de vídeo é o próximo passo. Hoje você pré-visualiza a ordem completa e baixa as partes.</p>
          <div>
            <h2 className="mb-2 font-semibold">Combinações</h2>
            <div className="grid grid-cols-3 gap-2">
              {combos.map(c => <button key={c.key} onClick={() => setSel(c.key)} className={`chip text-center ${c.key === cur.key ? 'on' : ''}`}>{c.label}</button>)}
            </div>
          </div>
        </>}

        <section>
          <div className="mb-2 flex items-center justify-between"><h2 className="font-semibold">Headlines ({headlines.length})</h2>
            <button className="text-sm text-violet-400" onClick={async () => { await navigator.clipboard?.writeText(headlines.map(h => h.texto).join('\n')); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>{copied ? 'copiado!' : 'copiar todas'}</button></div>
          <div className="space-y-2">{headlines.map((h, i) => <div key={i} className="card p-3 text-sm"><span className="chip mr-2">{h.estilo}</span>{h.texto}</div>)}</div>
        </section>
      </div>
    </div>
  )
}
