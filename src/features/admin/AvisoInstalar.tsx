import { useEffect, useRef, useState } from 'react'
import {
  estaInstalado,
  modoInstalacao,
  onInstalacaoDisponivel,
  pedirInstalacao,
  podePedirInstalacao,
  type ModoInstalacao,
} from '@/lib/instalar'

const FECHADO = 'tudoai-admin-instalar-depois'

export function AvisoInstalar() {
  const caixa = useRef<HTMLDialogElement>(null)
  const [modo, setModo] = useState<ModoInstalacao>(null)
  const [promptPronto, setPromptPronto] = useState(() => podePedirInstalacao())
  const [instalado, setInstalado] = useState(() => estaInstalado())
  const [ocultoModal, setOcultoModal] = useState(() => Boolean(sessionStorage.getItem(FECHADO)))

  useEffect(() => {
    // no painel, o aplicativo instalado abre no painel (e não no site)
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
    const doSite = link?.getAttribute('href') ?? ''
    link?.setAttribute('href', '/admin.webmanifest')
    return () => { link?.setAttribute('href', doSite) }
  }, [])

  useEffect(() => {
    const atualizar = () => {
      setPromptPronto(podePedirInstalacao())
      setInstalado(estaInstalado())
    }
    const off = onInstalacaoDisponivel(atualizar)
    return off
  }, [])

  useEffect(() => {
    if (instalado) return
    const m = modoInstalacao({
      ua: navigator.userAgent,
      toques: navigator.maxTouchPoints,
      instalado,
    })
    const t = setTimeout(() => {
      setModo(m)
      setPromptPronto(podePedirInstalacao())
    }, 800)
    return () => clearTimeout(t)
  }, [instalado])

  const mostrarModal = !instalado && !ocultoModal && (modo !== null || promptPronto)

  useEffect(() => {
    if (mostrarModal && !caixa.current?.open) caixa.current?.showModal()
  }, [mostrarModal])

  const fechar = () => {
    sessionStorage.setItem(FECHADO, '1')
    caixa.current?.close()
    setOcultoModal(true)
  }

  const instalar = async () => {
    const res = await pedirInstalacao()
    if (res === 'accepted') setInstalado(true)
    fechar()
  }

  if (instalado) return null

  return (
    <>
      {ocultoModal && (promptPronto || modo === 'ios') && (
        <div className="border-b border-linha bg-macio px-4 py-2 text-center text-sm">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-2">
            <span className="font-bold text-tinta">📲 Instale o Painel TudoAí como aplicativo</span>
            {promptPronto ? (
              <button type="button" onClick={() => void instalar()} className="btn min-h-[34px] shrink-0 px-3 text-xs">
                Baixar app
              </button>
            ) : (
              <button type="button" onClick={() => setOcultoModal(false)} className="btn min-h-[34px] shrink-0 px-3 text-xs">
                Como instalar
              </button>
            )}
          </div>
        </div>
      )}

      {mostrarModal && (
        <dialog
          ref={caixa}
          onCancel={fechar}
          aria-labelledby="titulo-instalar"
          className="w-[min(92vw,24rem)] rounded-2xl border border-linha bg-card p-5 text-tinta shadow-xl backdrop:bg-black/60"
        >
          <img src="/icon-192.png" alt="" className="mx-auto h-16 w-16 rounded-2xl" />
          <h2 id="titulo-instalar" className="mt-3 text-center text-xl font-black uppercase tracking-tight">
            Instale o painel
          </h2>
          <p className="mt-2 text-center text-sm text-suave">
            Abra direto pela tela inicial e receba avisos quando chegar pedido novo.
          </p>
          {modo === 'ios' && (
            <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm">
              <li>Toque em <b>Compartilhar</b> (o quadrado com a seta para cima).</li>
              <li>Escolha <b>Adicionar à Tela de Início</b>.</li>
              <li>Toque em <b>Adicionar</b> e abra pelo ícone novo.</li>
            </ol>
          )}
          {!promptPronto && modo === 'android' && (
            <p className="mt-4 text-sm">
              Abra o menu <b>⋮</b> do navegador e toque em <b>Instalar aplicativo</b> (ou <b>Adicionar à tela inicial</b>).
            </p>
          )}
          {modo === 'navegador-interno' && (
            <p className="mt-4 text-sm">
              Por aqui não dá para instalar. Toque no menu e escolha <b>Abrir no navegador</b> (Chrome ou Safari).
            </p>
          )}
          {promptPronto && (
            <button type="button" className="btn mt-4 w-full" onClick={() => void instalar()}>
              Instalar aplicativo agora
            </button>
          )}
          <button type="button" className="mt-3 min-h-[44px] w-full text-sm font-bold text-suave underline" onClick={fechar}>
            Agora não
          </button>
        </dialog>
      )}
    </>
  )
}
