import { useEffect, useRef } from 'react'

// quatro colunas de fotos dos cardápios; no celular aparecem só as duas primeiras
const COLUNAS = [
  ['hamburguer-artesanal', 'refrigerante', 'acai-tigela', 'pizza-margherita', 'cerveja-heineken', 'combo-suco-burger-acai'],
  ['pizza-calabresa', 'acai-copo', 'bebidas-geladas', 'hamburguer-artesanal', 'gelo-carvao', 'agua-suco'],
  ['acai-copo', 'whisky-combo', 'pizza-margherita', 'energetico', 'combo-suco-burger-acai', 'cerveja-lata-fardo'],
  ['cerveja-heineken', 'acai-tigela', 'vodka-gin', 'pizza-calabresa', 'refrigerante', 'hamburguer-artesanal'],
]

/** Fundo do topo da home: fotos deslizando em colunas, com parallax na rolagem. */
export function MuralFotos() {
  const fundo = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let quadro = 0
    const mover = () => {
      quadro = 0
      const y = Math.min(window.scrollY, window.innerHeight) * 0.25
      if (fundo.current) fundo.current.style.transform = `translate3d(0, ${y}px, 0)`
    }
    const aoRolar = () => { quadro ||= requestAnimationFrame(mover) }
    mover()
    window.addEventListener('scroll', aoRolar, { passive: true })
    return () => {
      window.removeEventListener('scroll', aoRolar)
      cancelAnimationFrame(quadro)
    }
  }, [])

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-[#121826]">
      <div ref={fundo} className="absolute inset-0 will-change-transform">
        <div className="absolute -inset-x-[8%] -inset-y-[12%] grid -rotate-6 scale-[1.15] grid-cols-2 content-start gap-3 opacity-55 md:grid-cols-4">
          {COLUNAS.map((fotos, c) => (
            <div key={c} className={`h-0 ${c > 1 ? 'hidden md:block' : ''}`}>
              <div className={c % 2 ? 'mural-desce' : 'mural-sobe'}>
                {/* a lista vai duas vezes: andar 50% fecha o ciclo sem emenda */}
                {[...fotos, ...fotos].map((foto, i) => (
                  <img key={i} src={`/home/${foto}.jpg`} alt="" decoding="async" className="mb-3 aspect-square w-full rounded-2xl object-cover" />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      {/* escurece embaixo e à esquerda, onde fica o texto */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#121826] via-[#121826]/70 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#121826] via-[#121826]/30 to-transparent" />
    </div>
  )
}
