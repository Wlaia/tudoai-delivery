import { photoUrl } from '@/lib/api'

const FUNDOS = ['from-laranja to-amarelo', 'from-coral to-amarelo', 'from-amarelo to-laranja', 'from-coral to-laranja']

/** Foto real quando existir; senão um placeholder festivo. */
export function Foto({ path, alt, seed = 0, className = '' }: { path?: string | null; alt: string; seed?: number; className?: string }) {
  const url = photoUrl(path)
  if (url) return <img src={url} alt={alt} loading="lazy" className={`object-cover ${className}`} />
  if (!alt) return <div aria-hidden className={`flex items-center justify-center bg-gradient-to-br text-5xl ${FUNDOS[seed % FUNDOS.length]} ${className}`}><span>🍽️</span></div>
  return (
    <div role="img" aria-label={`${alt} (foto em breve)`}>
      <div className={`flex items-center justify-center bg-gradient-to-br text-5xl ${FUNDOS[seed % FUNDOS.length]} ${className}`}>
        <span aria-hidden>🍽️</span>
      </div>
    </div>
  )
}
