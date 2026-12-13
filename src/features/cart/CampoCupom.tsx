import { useEffect, useState } from 'react'
import { friendlyError, simularCupom } from '@/lib/api'
import { brl } from '@/lib/format'

export type Cupom = { codigo: string; desconto: number }

/** Cupom na sacola. Quando os itens mudam, o desconto é conferido de novo. */
export function CampoCupom({ storeId, itens, cupom, onMudar }: { storeId: string; itens: number; cupom: Cupom | null; onMudar: (c: Cupom | null) => void }) {
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState('')
  const aplicar = async (codigo: string) => {
    setErro('')
    try { onMudar(await simularCupom(storeId, codigo, itens)) } catch (e) { onMudar(null); setErro(friendlyError(e)) }
  }
  useEffect(() => {
    if (cupom) void aplicar(cupom.codigo)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itens])

  if (cupom) return (
    <p className="flex items-center justify-between gap-3 rounded-2xl border border-verde/40 bg-verde/10 px-4 py-3 text-sm">
      <span>Cupom <b>{cupom.codigo}</b>: − {brl(cupom.desconto)}</span>
      <button type="button" className="font-bold underline" onClick={() => { onMudar(null); setTexto('') }}>Tirar</button>
    </p>
  )
  return (
    <div>
      <label htmlFor="campo-cupom" className="block font-bold">Cupom de desconto (opcional)</label>
      <div className="flex gap-2">
        <input id="campo-cupom" className="campo mt-0 min-w-0 flex-1 uppercase" value={texto} autoCapitalize="characters"
          onChange={(e) => { setTexto(e.target.value); setErro('') }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (texto.trim()) void aplicar(texto) } }} />
        <button type="button" className="btn" disabled={!texto.trim()} onClick={() => void aplicar(texto)}>Aplicar</button>
      </div>
      {erro && <p role="alert" className="mt-1 text-sm font-bold" style={{ color: '#B3261E' }}>{erro}</p>}
    </div>
  )
}
