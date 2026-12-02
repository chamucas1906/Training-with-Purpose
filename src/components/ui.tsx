import React, { useEffect, useId, useLayoutEffect, useRef } from 'react'
import type { RecStatus, Tri } from '../types'
import { STATUS_LABEL, fmtTime } from '../lib/utils'
import { useStore } from '../store'

export function Logo({ size = 34, descriptor = true }: { size?: number; descriptor?: boolean }) {
  // Monograma RC em Black Ops One — R off-white, C dourado, sobreposição 0,30 (versão provisória: pacote de ativos por fechar)
  const w = size * 1.45
  return (
    <div className="flex items-center gap-3 select-none">
      <svg width={w} height={size} viewBox={`0 0 ${w} ${size}`} aria-label="RC">
        <text x={0} y={size * 0.86} fontFamily="'Black Ops One', Oswald, sans-serif" fontSize={size} fill="rgb(var(--c-off))">R</text>
        <text x={size * 0.49} y={size * 0.86} fontFamily="'Black Ops One', Oswald, sans-serif" fontSize={size} fill="#C9A961" stroke="rgb(var(--c-navy))" strokeWidth={size * 0.06} paintOrder="stroke">C</text>
      </svg>
      {descriptor && (
        <div className="leading-tight">
          <div className="font-mono text-[12px] tracking-[0.22em] text-off">PERSONAL TRAINING</div>
          <div className="font-mono text-[12px] tracking-[0.18em] text-slate mt-0.5">HYBRID PERFORMANCE ASSESSMENT</div>
        </div>
      )}
    </div>
  )
}

export function PageHeader({ n, title, sub, right }: { n: string; title: string; sub?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-6 pb-5 mb-7 border-b hair">
      <div>
        <div className="label mb-2">{n}</div>
        <h1 className="h-display text-[34px] leading-none font-medium">{title}</h1>
        {sub && <div className="text-slate mt-2 text-[13.5px]">{sub}</div>}
      </div>
      {right && <div className="flex items-center gap-2 shrink-0">{right}</div>}
    </header>
  )
}

export function SectionTitle({ n, title, right, className = '' }: { n?: string; title: string; right?: React.ReactNode; className?: string }) {
  return (
    <div className={`flex items-center justify-between mb-4 ${className}`}>
      <div className="flex items-baseline gap-3">
        {n && <span className="font-mono text-[12px] text-goldink">{n}</span>}
        <h2 className="font-display uppercase tracking-[0.04em] text-[15px] text-off">{title}</h2>
      </div>
      {right}
    </div>
  )
}

export function Panel({ children, className = '', pad = true }: { children: React.ReactNode; className?: string; pad?: boolean }) {
  return <section className={`border hair ${pad ? 'p-5' : ''} ${className}`}>{children}</section>
}

export function GoldRule({ className = '' }: { className?: string }) {
  return <div className={`h-px bg-gold/70 ${className}`} />
}

const statusStyle: Record<RecStatus, string> = {
  RECOMENDADO: 'border-gold text-ink bg-gold',
  CONDICIONAL: 'border-gold text-goldink',
  NAO_PRIORITARIO: 'hair-strong text-slate',
  BLOQUEADO: 'border-off/40 text-off/70 line-through decoration-off/40',
}
const statusSym: Record<RecStatus, string> = { RECOMENDADO: '→', CONDICIONAL: '?', NAO_PRIORITARIO: '–', BLOQUEADO: '×' }

export function StatusTag({ s, small }: { s: RecStatus; small?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 border font-mono uppercase tracking-[0.12em] whitespace-nowrap ${small ? 'text-[12px] px-1.5 py-0.5' : 'text-[12px] px-2 py-1'} ${statusStyle[s]}`}>
      <span className="no-underline">{statusSym[s]}</span>{STATUS_LABEL[s]}
    </span>
  )
}

export function Tag({ children, tone = 'line' }: { children: React.ReactNode; tone?: 'line' | 'gold' | 'solid' | 'dim' }) {
  const cls = tone === 'gold' ? 'border-gold text-goldink' : tone === 'solid' ? 'border-gold bg-gold text-ink' : tone === 'dim' ? 'hair text-slate' : 'border-off/30 text-off'
  return <span className={`inline-flex items-center gap-1 border px-2 py-0.5 font-mono text-[12px] uppercase tracking-[0.12em] whitespace-nowrap ${cls}`}>{children}</span>
}

export function Stat({ n, label, value, unit, foot, onClick }: { n: string; label: string; value: React.ReactNode; unit?: string; foot?: React.ReactNode; onClick?: () => void }) {
  return (
    <button onClick={onClick} className={`text-left border hair p-5 relative group ${onClick ? 'hover:border-gold/70 cursor-pointer' : 'cursor-default'}`}>
      <div className="flex justify-between items-start">
        <span className="label">{label}</span>
        <span className="font-mono text-[12px] text-slate">{n}</span>
      </div>
      <div className="mt-4 flex items-baseline gap-2">
        <span className="font-display text-[46px] leading-none text-goldink">{value}</span>
        {unit && <span className="font-mono text-[12px] text-slate uppercase">{unit}</span>}
      </div>
      {foot && <div className="mt-3 text-[13px] text-slate">{foot}</div>}
    </button>
  )
}

// Diálogo acessível: foco para dentro ao abrir, Tab preso no diálogo, foco devolvido ao gatilho ao fechar.
function useDialogFocus(open: boolean, ref: React.RefObject<HTMLElement>) {
  // O gatilho é guardado no render (antes de um autoFocus interno lhe tirar o foco).
  const prevRef = useRef<HTMLElement | null>(null)
  if (open && !prevRef.current) prevRef.current = document.activeElement as HTMLElement | null
  useEffect(() => {
    if (!open) return
    const root = ref.current
    const focusables = () => [...(root?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])') ?? [])].filter((e) => e.offsetParent !== null)
    if (root && !root.contains(document.activeElement)) (root.querySelector<HTMLElement>('input,select,textarea') ?? focusables()[0] ?? root).focus()
    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      const f = focusables()
      if (!f.length) return
      const first = f[0], last = f[f.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    window.addEventListener('keydown', trap)
    return () => { window.removeEventListener('keydown', trap); prevRef.current?.focus?.(); prevRef.current = null }
  }, [open, ref])
}

export function Modal({ open, onClose, title, n, children, width = 640, footer }: { open: boolean; onClose: () => void; title: string; n?: string; children: React.ReactNode; width?: number; footer?: React.ReactNode }) {
  const tid = useId()
  const dlg = useRef<HTMLDivElement>(null)
  useDialogFocus(open, dlg)
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[8vh] bg-ink/50" onMouseDown={onClose}>
      <div ref={dlg} role="dialog" aria-modal="true" aria-labelledby={tid} tabIndex={-1} className="bg-navy border hair-strong fade-in max-h-[84vh] max-w-[calc(100vw-2rem)] flex flex-col" style={{ width }} onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b hair">
          <div className="flex items-baseline gap-3">
            {n && <span className="font-mono text-[12px] text-goldink">{n}</span>}
            <h3 id={tid} className="font-display uppercase tracking-[0.04em] text-[17px]">{title}</h3>
          </div>
          <button onClick={onClose} className="font-mono text-slate hover:text-goldink text-[18px] leading-none" aria-label="Fechar">×</button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
        {footer && <div className="px-6 py-4 border-t hair flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  )
}

export function Drawer({ open, onClose, children, width = 520 }: { open: boolean; onClose: () => void; children: React.ReactNode; width?: number }) {
  const dlg = useRef<HTMLElement>(null)
  useDialogFocus(open, dlg)
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 bg-ink/50" onMouseDown={onClose}>
      <aside ref={dlg} role="dialog" aria-modal="true" aria-label="Detalhe" tabIndex={-1} className="absolute right-0 top-0 h-full max-w-full bg-navy border-l hair-strong overflow-y-auto fade-in" style={{ width }} onMouseDown={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="absolute right-5 top-4 font-mono text-slate hover:text-goldink text-[20px]" aria-label="Fechar">×</button>
        {children}
      </aside>
    </div>
  )
}

export function TriToggle({ value, onChange }: { value: Tri | undefined; onChange: (v: Tri) => void }) {
  const opt: { v: Tri; l: string }[] = [{ v: 'nao', l: 'Não' }, { v: 'sim', l: 'Sim' }]
  return (
    <div className="inline-flex border hair-strong">
      {opt.map((o) => (
        <button key={o.l} aria-pressed={value === o.v} onClick={() => onChange(value === o.v ? null : o.v)}
          className={`px-3 py-1 font-mono text-[12px] uppercase tracking-[0.12em] transition-colors ${value === o.v ? (o.v === 'sim' ? 'bg-gold text-ink' : 'bg-off/90 text-paper') : 'text-slate hover:text-off'}`}>
          {o.l}
        </button>
      ))}
    </div>
  )
}

export function SaveIndicator() {
  const { save } = useStore()
  if (save.state === 'idle') return <span className="label">[ ] Sem alterações</span>
  if (save.state === 'saving') return <span className="label text-goldink">[···] A guardar</span>
  return <span className="label">[×] Guardado às {fmtTime(save.at)}</span>
}

export function Toasts() {
  const { toasts } = useStore()
  return (
    <div role="status" aria-live="polite" className="fixed bottom-20 left-4 right-4 sm:bottom-6 sm:left-auto sm:right-6 z-[60] flex flex-col gap-2">
      {toasts.map((t) => (
        <div key={t.id} className="fade-in bg-navy border border-gold px-4 py-3 text-[13px] flex items-center gap-3 min-w-[280px] max-w-[calc(100vw-3rem)]">
          <span className="font-mono text-goldink">→</span>{t.msg}
        </div>
      ))}
    </div>
  )
}

// Rótulo ligado ao campo seguinte do mesmo bloco (<div><L/>campo</div>): htmlFor/id para controlos nativos,
// role=group + aria-labelledby para grupos de botões (Seg, TriToggle, chips). Evita ligar 60 sítios à mão.
export function L({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const uid = useId()
  const ref = useRef<HTMLLabelElement>(null)
  useLayoutEffect(() => {
    const lab = ref.current
    if (!lab) return
    for (let el = lab.nextElementSibling; el; el = el.nextElementSibling) {
      const ctl = el.matches('input,select,textarea') ? el : el.querySelector('input,select,textarea')
      if (ctl) { if (!ctl.id) ctl.id = `${uid}-c`; lab.htmlFor = ctl.id; return }
      if (el.querySelector('button')) { lab.id = uid; el.setAttribute('role', 'group'); el.setAttribute('aria-labelledby', uid); return }
    }
  })
  return <label ref={ref} className={`label block mb-1.5 ${className}`}>{children}</label>
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="border hair border-dashed p-10 text-center">
      <div className="font-mono text-slate text-[20px] mb-3">[ ]</div>
      <div className="font-display uppercase tracking-[0.04em] text-[15px] mb-1">{title}</div>
      {children && <div className="text-slate text-[13px] mt-2">{children}</div>}
    </div>
  )
}

export function Bar({ value, max = 100, className = '' }: { value: number; max?: number; className?: string }) {
  return (
    <div className={`h-[3px] bg-slate/30 ${className}`}>
      <div className="h-full bg-gold" style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
    </div>
  )
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: { v: T; l: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex border hair-strong">
      {options.map((o) => (
        <button key={o.v} aria-pressed={value === o.v} onClick={() => onChange(o.v)} className={`px-3 py-1.5 font-mono text-[12px] uppercase tracking-[0.12em] transition-colors ${value === o.v ? 'bg-gold text-ink' : 'text-slate hover:text-off'}`}>
          {o.l}
        </button>
      ))}
    </div>
  )
}

export function NumInput({ value, onChange, unit, step = 0.1, placeholder }: { value: number | string | undefined; onChange: (v: number | undefined) => void; unit?: string; step?: number; placeholder?: string }) {
  return (
    <div className="relative">
      <input type="number" step={step} className="field pr-12 font-mono" value={value ?? ''} placeholder={placeholder ?? '—'}
        onChange={(e) => onChange(e.target.value === '' ? undefined : parseFloat(e.target.value))} />
      {unit && <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[12px] text-slate pointer-events-none">{unit}</span>}
    </div>
  )
}

export const chartAxis = { stroke: 'rgba(90,107,125,0.5)', tick: { fill: '#465668', fontSize: 12, fontFamily: 'JetBrains Mono' }, tickLine: false, tickFormatter: (v: number | string) => (typeof v === 'number' ? (Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ',')) : v) }
export const chartTooltip = {
  contentStyle: { background: '#FFFFFF', border: '1px solid #C9A961', borderRadius: 0, fontFamily: 'Inter', fontSize: 12 },
  labelStyle: { color: '#465668', fontFamily: 'JetBrains Mono', fontSize: 12, textTransform: 'uppercase' as const, letterSpacing: '0.1em' },
  itemStyle: { color: '#0F1B2D' },
  cursor: { stroke: 'rgba(201,169,97,0.4)', strokeWidth: 1 },
}
