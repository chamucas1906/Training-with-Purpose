import { useState } from 'react'
import type { MediaRef } from '../data/catalogue/types'

/** Demonstração de um exercício, escolhida por `kind`. Acrescentar `sequence`/`model3d` (Blender) = novo ramo aqui. */
export default function DemoPlayer({ media, alt, size = 180, compact = false }: { media: MediaRef | null; alt: string; size?: number; compact?: boolean }) {
  const [bad, setBad] = useState('')
  const box = { width: size, height: size }
  const frame = 'border hair bg-white shrink-0 relative overflow-hidden'
  if (!media) return <div className={`${frame} flex flex-col items-center justify-center text-center px-2`} style={box}><span className="font-mono text-[24px] text-slate">[ ]</span>{!compact && <span className="label mt-2">Sem demonstração</span>}</div>
  if (bad === media.url) return <div className={`${frame} flex flex-col items-center justify-center text-center px-2`} style={box}><span className="font-mono text-[24px] text-slate">[×]</span>{!compact && <span className="label mt-2">Ficheiro não encontrado</span>}</div>
  const err = () => setBad(media.url)
  if (media.kind === 'poses' && media.peak)
    return (
      <div className={frame} style={box} role="img" aria-label={`${alt}: posição inicial e posição de pico`}>
        <img src={media.url} alt="" className="absolute inset-0 w-full h-full object-contain" onError={err} loading="lazy" />
        <img src={media.peak} alt="" className="absolute inset-0 w-full h-full object-contain demo-peak" onError={err} loading="lazy" />
      </div>
    )
  if (media.kind === 'video')
    return <video src={media.url} className={`${frame} object-contain`} style={box} autoPlay loop muted playsInline onError={err} />
  return <img src={media.url} alt={alt} className={`${frame} object-contain`} style={box} onError={err} loading="lazy" />
}
