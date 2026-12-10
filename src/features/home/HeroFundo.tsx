import { useEffect, useState } from 'react'
import { photoUrl } from '@/lib/api'

const TROCA_MS = 6000

/** Fotos da galeria passando bem no fundo do topo. Decorativo: o véu garante a leitura do texto. */
export function HeroFundo({ fotos }: { fotos: string[] }) {
  const urls = fotos.slice(0, 6).map(photoUrl).filter((u): u is string => !!u)
  const [passo, setPasso] = useState(0)
  useEffect(() => {
    if (urls.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = setInterval(() => setPasso((p) => p + 1), TROCA_MS)
    return () => clearInterval(id)
  }, [urls.length])
  if (!urls.length) return null
  const atual = passo % urls.length
  return (
    <div aria-hidden data-testid="hero-fundo" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {urls.map((u, i) =>
        // só baixa a foto quando ela está perto de aparecer
        i <= passo + 1 && (
          <img key={u} src={u} alt="" data-ativa={i === atual}
            className={`absolute inset-0 h-full w-full object-cover transition-all ease-linear [transition-duration:2000ms,8000ms] [transition-property:opacity,transform] ${i === atual ? 'scale-110 opacity-100' : 'scale-100 opacity-0'}`} />
        ))}
      <div className="absolute inset-0 bg-creme/85 sm:bg-transparent sm:bg-gradient-to-r sm:from-creme sm:from-35% sm:via-creme/85 sm:to-creme/55" />
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-creme to-transparent" />
    </div>
  )
}
