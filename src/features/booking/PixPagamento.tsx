import { useEffect, useState } from 'react'
import { gerarPix } from '@/lib/pix'

/** QR Code + "copia e cola" do sinal, gerados localmente. A confirmação do pagamento é manual. */
export function PixPagamento({ chave, nome, cidade, valor, txid }: { chave: string; nome: string; cidade: string; valor: number; txid?: string }) {
  const [qr, setQr] = useState<string | null>(null)
  const [copiado, setCopiado] = useState(false)
  let payload = ''
  try { payload = gerarPix({ chave, nome, cidade, valor, txid }) } catch { /* chave inválida */ }

  useEffect(() => {
    if (!payload) return
    let vivo = true
    import('qrcode').then((q) => q.toDataURL(payload, { margin: 1, width: 240 })).then((u) => vivo && setQr(u), () => {})
    return () => { vivo = false }
  }, [payload])

  if (!payload) return <p>Chame a gente no WhatsApp para receber os dados do Pix.</p>
  return (
    <div className="mt-3 space-y-3">
      {qr ? <img src={qr} alt="QR Code do Pix" width={240} height={240} className="mx-auto rounded-xl bg-white p-2" />
          : <div className="mx-auto h-60 w-60 animate-pulse rounded-xl border border-linha bg-card" role="status"><span className="sr-only">Gerando QR Code…</span></div>}
      <p className="font-bold">Pix copia e cola:</p>
      <p className="break-all rounded-xl border border-linha bg-card p-3 font-mono text-xs text-tinta">{payload}</p>
      <button className="btn w-full" onClick={() => navigator.clipboard.writeText(payload).then(() => setCopiado(true))}>{copiado ? 'Copiado!' : 'Copiar Pix copia e cola'}</button>
      <p className="text-sm">Ou use a chave: <b className="break-all">{chave}</b></p>
    </div>
  )
}
