/** Flor da marca (margarida amarela, miolo e caule laranja, coração) redesenhada em SVG a partir da logo. */
export function Flor({ className = 'h-9 w-auto' }: { className?: string }) {
  const petalas = [0, 45, 90, 135, 180, 225, 270, 315]
  return (
    <svg viewBox="0 0 100 140" className={className} aria-hidden="true" focusable="false">
      <g transform="translate(46 56)">
        {petalas.map((r) => (
          <path key={r} transform={`rotate(${r})`} d="M0 0C-9-10-9-27 0-35 9-27 9-10 0 0Z" fill="rgb(var(--amarelo))" />
        ))}
        <circle r="10" fill="#EF6C1A" />
      </g>
      <path d="M46 66C50 84 50 100 56 122" stroke="#EF6C1A" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M49 96C38 92 33 84 35 78 44 80 49 87 49 96Z" fill="#EF6C1A" />
      <path d="M52 104C63 98 68 88 64 80 56 86 52 95 52 104Z" fill="#EF6C1A" />
      <path d="M74 38C62 30 62 18 70 16 74 15 77 19 77 19 77 19 80 15 84 17 90 20 88 32 74 38Z" fill="#EF6C1A" transform="rotate(10 76 28)" />
    </svg>
  )
}
