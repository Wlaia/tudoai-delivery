import type { ReactNode } from 'react'

/** Logotipo TudoAí (Manual v1.0): quadrado vermelho (raio 12/12/12/3) inclinado -4deg com seta branca + TUDO AÍ em Archivo 900 + assinatura em Archivo Narrow. */
export const Logo = ({ onDark = false, sub }: { onDark?: boolean; sub?: ReactNode }) => (
  <span className="inline-flex items-center gap-2.5">
    <span className="logo-quadrado" aria-hidden="true">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M7 17 17 7M9 7h8v8" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
    <span className="leading-none">
      <span className="block whitespace-nowrap font-titulo text-[22px] font-black uppercase tracking-[-0.04em]">TUDO AÍ</span>
      {sub ?? (
        <span className={`mt-0.5 block font-estreita text-[10px] font-bold uppercase tracking-[0.22em] ${onDark ? 'text-[#F5F1E8]/70' : 'text-suave'}`}>
          Delivery de tudo
        </span>
      )}
    </span>
  </span>
)
