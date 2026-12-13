import type { ReactNode } from 'react'
export const Header = ({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) => (
  <header className="sticky top-0 z-10 flex items-start justify-between gap-3 bg-[#0b0b10]/95 px-4 pb-3 pt-4 backdrop-blur">
    <div className="min-w-0"><h1 className="text-xl font-bold">{title}</h1>{sub && <p className="text-sm text-zinc-400">{sub}</p>}</div>{right}
  </header>
)
export const DemoBadge = () => <span className="chip shrink-0" style={{ background: '#3b2a05', color: '#fbbf24' }}>dados de exemplo</span>
