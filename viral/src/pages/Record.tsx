import { Link, useParams } from 'react-router-dom'
import { useCallback, useEffect, useRef, useState } from 'react'
import { getProject, putTakeBlob, saveProject, deleteTake, getTakeBlob, uid } from '../lib/storage'
import { BLOCKS, type BlockType, type Project, type Take } from '../lib/types'

function pickMime() {
  const c = ['video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
  return c.find(m => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) ?? ''
}
const pref = (k: string, d: number) => Number(localStorage.getItem('tp:' + k)) || d

function TakeRow({ take, onDelete }: { take: Take; onDelete: () => void }) {
  const [url, setUrl] = useState('')
  useEffect(() => { let u = ''; getTakeBlob(take.id).then(b => { if (b) { u = URL.createObjectURL(b); setUrl(u) } }); return () => { if (u) URL.revokeObjectURL(u) } }, [take.id])
  return (
    <div className="card flex items-center gap-3 p-2">
      <video src={url} controls playsInline className="h-20 w-12 rounded-lg bg-black object-cover" />
      <div className="flex-1 text-xs text-zinc-400">Take de {take.seconds}s · {new Date(take.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div>
      <button onClick={onDelete} className="btn ghost !px-3 !py-2" aria-label="Apagar take">🗑</button>
    </div>
  )
}

export default function Record() {
  const { id } = useParams()
  const [p, setP] = useState<Project>()
  const [block, setBlock] = useState<BlockType>('hook')
  const [vi, setVi] = useState(0)
  const [facing, setFacing] = useState<'user' | 'environment'>('user')
  const [err, setErr] = useState('')
  const [rec, setRec] = useState(false)
  const [count, setCount] = useState(0)
  const [secs, setSecs] = useState(0)
  const [pending, setPending] = useState<{ blob: Blob; url: string; seconds: number }>()
  const [done, setDone] = useState(false)
  const [size, setSize] = useState(() => pref('size', 26))
  const [speed, setSpeed] = useState(() => pref('speed', 28))
  const videoRef = useRef<HTMLVideoElement>(null)
  const telRef = useRef<HTMLDivElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const recRef = useRef<MediaRecorder | null>(null)
  const timer = useRef(0)
  const raf = useRef(0)

  useEffect(() => { if (id) getProject(id).then(setP) }, [id])
  useEffect(() => { localStorage.setItem('tp:size', String(size)); localStorage.setItem('tp:speed', String(speed)) }, [size, speed])
  useEffect(() => { if (telRef.current) telRef.current.scrollTop = 0 }, [block, vi, pending])

  const startCam = useCallback(async () => {
    streamRef.current?.getTracks().forEach(t => t.stop())
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1080 }, height: { ideal: 1920 } }, audio: true })
      streamRef.current = s
      if (videoRef.current) { videoRef.current.srcObject = s; await videoRef.current.play().catch(() => {}) }
      setErr('')
    } catch { setErr('Não consegui abrir a câmera. Permita câmera e microfone no navegador e tente de novo.') }
  }, [facing])
  useEffect(() => { startCam(); return () => { streamRef.current?.getTracks().forEach(t => t.stop()); clearInterval(timer.current); cancelAnimationFrame(raf.current) } }, [startCam])
  // Ao voltar da revisão, religa a imagem da câmera no <video>.
  useEffect(() => { if (!pending && videoRef.current && streamRef.current) { videoRef.current.srcObject = streamRef.current; videoRef.current.play().catch(() => {}) } }, [pending])

  if (!p) return <div className="p-4 text-zinc-400">Carregando…</div>
  const variants = p.script[block]
  const cur = variants[Math.min(vi, variants.length - 1)]
  const meta = BLOCKS.find(b => b.type === block)!
  const idea = p.ideas?.[p.ideaIndex ?? 0]
  const takesFor = (variantId: string) => p.takes.filter(t => t.block === block && t.variantId === variantId)
  const persist = async (np: Project) => { setP(np); await saveProject(np) }

  const scrollLoop = () => {
    // Acumula em decimal: o navegador arredonda scrollTop e descartaria passos < 1px.
    let last = performance.now(), pos = telRef.current?.scrollTop ?? 0
    const step = (now: number) => {
      const el = telRef.current
      if (el && el.scrollHeight > el.clientHeight) { pos = Math.min(pos + (speed * (now - last)) / 1000, el.scrollHeight - el.clientHeight); el.scrollTop = pos }
      last = now
      raf.current = requestAnimationFrame(step)
    }
    raf.current = requestAnimationFrame(step)
  }

  const begin = async () => {
    if (!streamRef.current) return
    setDone(false)
    if (telRef.current) telRef.current.scrollTop = 0
    for (let n = 3; n > 0; n--) { setCount(n); await new Promise(r => setTimeout(r, 800)) }
    setCount(0)
    const mime = pickMime()
    const mr = new MediaRecorder(streamRef.current, mime ? { mimeType: mime } : undefined)
    const chunks: BlobPart[] = []
    mr.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
    const t0 = Date.now()
    mr.onstop = () => {
      clearInterval(timer.current); cancelAnimationFrame(raf.current)
      const blob = new Blob(chunks, { type: mr.mimeType || 'video/webm' })
      setPending({ blob, url: URL.createObjectURL(blob), seconds: Math.max(1, Math.round((Date.now() - t0) / 1000)) })
      setRec(false)
    }
    recRef.current = mr; mr.start(); setRec(true); setSecs(0)
    timer.current = window.setInterval(() => setSecs(Math.round((Date.now() - t0) / 1000)), 250)
    scrollLoop()
  }
  const stop = () => { if (recRef.current?.state === 'recording') recRef.current.stop() }

  const save = async () => {
    if (!pending || !cur) return
    const take: Take = { id: uid(), block, variantId: cur.id, mime: pending.blob.type, seconds: pending.seconds, createdAt: Date.now() }
    await putTakeBlob(take, pending.blob)
    await persist({ ...p, takes: [...p.takes, take] })
    URL.revokeObjectURL(pending.url); setPending(undefined)
    // Gravação guiada: gancho → corpo → chamada.
    if (block === 'hook') { setBlock('body'); setVi(v => Math.min(v, p.script.body.length - 1)) }
    else if (block === 'body') { setBlock('cta'); setVi(v => Math.min(v, p.script.cta.length - 1)) }
    else setDone(true)
  }
  const discard = () => { if (pending) URL.revokeObjectURL(pending.url); setPending(undefined) }
  const remove = async (t: Take) => { await deleteTake(t); await persist({ ...p, takes: p.takes.filter(x => x.id !== t.id) }) }

  return (
    <div>
    <div className="flex h-[100dvh] flex-col gap-2 pb-[max(12px,env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between gap-2 px-4 pt-3">
        <div className="min-w-0"><h1 className="text-lg font-bold">Gravar</h1><p className="truncate text-xs text-zinc-400">{p.name}</p></div>
        <Link to="/projetos" className="shrink-0 text-sm text-violet-400">Meus roteiros</Link>
      </div>

      <div className="flex gap-2 px-4">
        {BLOCKS.map((b, i) => {
          const n = p.takes.filter(t => t.block === b.type).length
          return <button key={b.type} disabled={rec} onClick={() => { setBlock(b.type); setVi(0); setDone(false) }} className={`chip flex-1 text-center ${block === b.type ? 'on' : ''}`}>{i + 1}. {b.label}{n ? ` ✓${n}` : ''}</button>
        })}
      </div>
      <div className="flex gap-2 overflow-x-auto px-4">
        {variants.map((v, i) => <button key={v.id} disabled={rec} onClick={() => setVi(i)} className={`chip ${i === vi ? 'on' : ''}`}>{meta.short}{i + 1} · {v.style}{takesFor(v.id).length ? ' ✓' : ''}</button>)}
      </div>
      {idea && <div className="px-4 text-xs text-zinc-400">💡 {idea.titulo} · 📍 {idea.cenario}</div>}

      <div className="relative mx-4 min-h-0 flex-1 overflow-hidden rounded-2xl bg-black">
        {pending
          ? <video src={pending.url} controls playsInline autoPlay className="h-full w-full object-cover" />
          : <video ref={videoRef} muted playsInline autoPlay className="h-full w-full object-cover" style={{ transform: facing === 'user' ? 'scaleX(-1)' : undefined }} />}

        {!pending && cur && (
          <div ref={telRef} data-testid="teleprompter" className="absolute inset-x-0 top-0 max-h-[45%] overflow-y-auto bg-black/60 px-4 pt-3 text-center font-semibold leading-snug" style={{ fontSize: size, scrollbarWidth: 'none' }}>
            <div className="mb-1 text-xs font-normal uppercase tracking-wide text-violet-300">{meta.label} · {meta.short}{vi + 1}</div>
            {cur.text}
            <div className="h-6" />
          </div>
        )}
        {count > 0 && <div className="absolute inset-0 grid place-items-center bg-black/40 text-7xl font-bold">{count}</div>}
        {rec && <div className="absolute bottom-3 right-3 rounded-full bg-red-600 px-2 py-1 text-xs font-bold">● {secs}s</div>}
        {err && <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-zinc-300">{err}</div>}
        {done && <div className="card absolute inset-x-3 bottom-3 space-y-2 p-4 text-center">
          <div className="text-2xl">🎉</div>
          <div className="font-semibold">Vídeo gravado: gancho, corpo e chamada.</div>
          <div className="text-xs text-zinc-400">Grave outras versões das partes para ter mais combinações, ou veja em Meus roteiros.</div>
          <div className="flex gap-2"><button className="btn ghost flex-1" onClick={() => { setBlock('hook'); setVi(v => Math.min(v + 1, p.script.hook.length - 1)); setDone(false) }}>Gravar outra versão</button><Link to="/projetos" className="btn flex-1">Meus roteiros</Link></div>
        </div>}
      </div>

      {!pending && <div className="flex items-center justify-between gap-2 px-4 text-xs text-zinc-400">
        <div className="flex items-center gap-1">Letra
          <button className="btn ghost !px-2 !py-1" onClick={() => setSize(s => Math.max(16, s - 2))}>A−</button>
          <button className="btn ghost !px-2 !py-1" onClick={() => setSize(s => Math.min(44, s + 2))}>A+</button></div>
        <div className="flex items-center gap-1">Rolagem
          <button className="btn ghost !px-2 !py-1" onClick={() => setSpeed(s => Math.max(0, s - 6))}>−</button>
          <span className="w-6 text-center text-zinc-200">{Math.round(speed / 6)}</span>
          <button className="btn ghost !px-2 !py-1" onClick={() => setSpeed(s => Math.min(120, s + 6))}>+</button></div>
      </div>}

      <div className="flex items-center justify-center gap-3 px-4">
        {pending ? <>
          <button className="btn ghost flex-1" onClick={discard}>↩ Regravar</button>
          <button className="btn flex-1" onClick={save}>✓ Usar este take</button>
        </> : <>
          <button className="btn ghost" disabled={rec} onClick={() => setFacing(f => f === 'user' ? 'environment' : 'user')} aria-label="Trocar câmera">🔄</button>
          {!rec
            ? <button className="btn flex-1 !bg-red-600 !py-4" disabled={!!err || count > 0} onClick={begin}>● Gravar {meta.label.toLowerCase()}</button>
            : <button className="btn flex-1 !py-4" onClick={stop}>■ Parar</button>}
        </>}
      </div>


    </div>
      {cur && takesFor(cur.id).length > 0 && <div className="space-y-2 px-4 pb-6">
        <div className="text-xs text-zinc-400">Takes de {meta.short}{vi + 1}</div>
        {takesFor(cur.id).map(t => <TakeRow key={t.id} take={t} onDelete={() => remove(t)} />)}
      </div>}
    </div>
  )
}
