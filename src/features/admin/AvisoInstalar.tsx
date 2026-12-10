import { useEffect, useRef, useState } from 'react'
import { modoInstalacao, pedirInstalacao, podePedirInstalacao, type ModoInstalacao } from '@/lib/instalar'

const FECHADO = 'bmq-instalar-depois' // vale só até fechar o navegador: na próxima visita o aviso volta

export function AvisoInstalar() {
  const caixa = useRef<HTMLDialogElement>(null)
  const [modo, setModo] = useState<ModoInstalacao>(null)
  const [botao, setBotao] = useState(false)

  useEffect(() => {
    // no painel, o aplicativo instalado abre no painel (e não no site)
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
    const doSite = link?.getAttribute('href') ?? ''
    link?.setAttribute('href', '/admin.webmanifest')
    return () => { link?.setAttribute('href', doSite) }
  }, [])

  useEffect(() => {
    if (sessionStorage.getItem(FECHADO)) return
    const m = modoInstalacao({
      ua: navigator.userAgent, toques: navigator.maxTouchPoints,
      instalado: matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true,
    })
    if (!m) return
    // pequena espera para o Android liberar o botão "Instalar"
    const t = setTimeout(() => { setModo(m); setBotao(m === 'android' && podePedirInstalacao()) }, 1500)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => { if (modo && !caixa.current?.open) caixa.current?.showModal() }, [modo])

  const fechar = () => { sessionStorage.setItem(FECHADO, '1'); caixa.current?.close(); setModo(null) }
  if (!modo) return null
  return (
    <dialog ref={caixa} onCancel={fechar} aria-labelledby="titulo-instalar" className="w-[min(92vw,24rem)] rounded-festa bg-creme p-5 text-tinta backdrop:bg-black/60">
      <img src="/icon-192.png" alt="" className="mx-auto h-16 w-16 rounded-2xl" />
      <h2 id="titulo-instalar" className="mt-3 text-center text-xl font-extrabold">Instale o painel no celular</h2>
      <p className="mt-2 text-center">Abre direto pelo ícone e avisa quando chegar pré-reserva nova.</p>
      {modo === 'ios' && (
        <ol className="mt-4 list-decimal space-y-2 pl-5">
          <li>Toque em <b>Compartilhar</b> (o quadrado com a seta para cima).</li>
          <li>Escolha <b>Adicionar à Tela de Início</b>.</li>
          <li>Toque em <b>Adicionar</b> e abra pelo ícone novo.</li>
        </ol>
      )}
      {modo === 'android' && !botao && <p className="mt-4">Abra o menu <b>⋮</b> do navegador e toque em <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b>).</p>}
      {modo === 'navegador-interno' && <p className="mt-4">Por aqui não dá para instalar. Toque no menu e escolha <b>Abrir no navegador</b> (Chrome ou Safari).</p>}
      {botao && <button type="button" className="btn mt-4 w-full" onClick={() => void pedirInstalacao().then(fechar)}>Instalar</button>}
      <button type="button" className="mt-3 min-h-[44px] w-full font-bold underline" onClick={fechar}>Agora não</button>
    </dialog>
  )
}
