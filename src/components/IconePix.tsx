/** Símbolo do Pix em traço, no mesmo peso dos ícones do lucide (que não tem o Pix). */
export const IconePix = ({ size = 24 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 6.5 10.6 2.9a2 2 0 0 1 2.8 0L17 6.5M17 17.5l-3.6 3.6a2 2 0 0 1-2.8 0L7 17.5" />
    <path d="M7 6.5 2.9 10.6a2 2 0 0 0 0 2.8L7 17.5M17 6.5l4.1 4.1a2 2 0 0 1 0 2.8L17 17.5" />
    <path d="M7 6.5c.9 0 1.7.35 2.3 1L12 10.2l2.7-2.7c.6-.65 1.4-1 2.3-1M7 17.5c.9 0 1.7-.35 2.3-1L12 13.8l2.7 2.7c.6.65 1.4 1 2.3 1" />
  </svg>
)
