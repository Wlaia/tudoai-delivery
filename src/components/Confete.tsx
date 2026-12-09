const CORES = ['#D95308', '#FABE28', '#F06252', '#2A1C14']

/** Confete leve em CSS; some sozinho e não aparece com "reduzir movimento". */
export function Confete() {
  return (
    <div aria-hidden className="confete pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {Array.from({ length: 36 }, (_, i) => (
        <span key={i} style={{
          left: `${(i * 97) % 100}%`, background: CORES[i % CORES.length],
          animationDelay: `${(i % 9) * 0.12}s`, animationDuration: `${2.2 + (i % 5) * 0.3}s`,
        }} />
      ))}
    </div>
  )
}
