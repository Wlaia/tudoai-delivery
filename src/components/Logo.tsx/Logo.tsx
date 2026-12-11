/** Logotipo TudoAi: quadrado vermelho inclinado -4deg com seta branca. */
export const Logo = () => (
  <span className="flex items-center gap-2.5">
    <span className="logo-quadrado" aria-hidden="true">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M7 17 17 7M9 7h8v8" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
    <span className="leading-none">
      <span className="block font-titulo text-2xl font-black tracking-tight">TUDO AÍ</span>
      <span className="mt-0.5 block text-[10px] font-bold uppercase tracking-[0.22em] text-suave">Delivery de tudo</span>
    </span>
  </span>
)
