// posição (%), altura (px), duração e atraso (s): fixos, para o fundo não "pular" a cada tela
const MARCAS: [left: number, top: number, tam: number, dura: number, atraso: number][] = [
  [4, 12, 90, 19, 0], [86, 8, 70, 23, -6], [12, 48, 52, 17, -3], [92, 38, 110, 27, -11], [3, 78, 76, 21, -9],
  [78, 66, 58, 18, -2], [32, 90, 64, 24, -14], [62, 22, 40, 16, -7], [95, 86, 84, 25, -4], [48, 62, 46, 20, -12],
]

/** Marcas da logo boiando atrás do conteúdo, quase transparentes. Só enfeite. */
export const FundoFlores = () => (
  <div aria-hidden data-testid="fundo-flores" className="pointer-events-none fixed inset-0 -z-20 overflow-hidden">
    {MARCAS.map(([left, top, tam, dura, atraso]) => (
      <span key={`${left}-${top}`} className="flor-boia absolute opacity-[0.11]"
        style={{ left: `${left}%`, top: `${top}%`, height: tam, animationDuration: `${dura}s`, animationDelay: `${atraso}s` }}>
        <span className="block aspect-square h-full rounded-[4px] bg-laranja" style={{ transform: 'rotate(-4deg)' }} />
      </span>
    ))}
  </div>
)
