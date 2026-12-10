import { useState } from 'react'
import { Foto } from '@/components/Foto'
import { addGalleryPhoto, adminFriendly, deleteGalleryPhoto, listGallery, uploadPhoto } from './adminApi'
import { Carregando, Falha, Titulo } from './ui'
import { useAsync } from './useAsync'

export function Galeria() {
  const r = useAsync(listGallery)
  const [msg, setMsg] = useState('')
  const [ocupado, setOcupado] = useState(false)
  if (r.status === 'loading') return <><Titulo>Galeria</Titulo><Carregando /></>
  if (r.status === 'error') return <Falha onRetry={r.recarregar} />

  const enviar = async (input: HTMLInputElement) => {
    const arquivos = Array.from(input.files ?? [])
    input.value = '' // permite escolher o mesmo arquivo de novo depois de um erro
    setOcupado(true); setMsg('')
    try {
      for (const f of arquivos) {
        if (!f.type.startsWith('image/')) { setMsg('Envie apenas imagens.'); continue }
        if (f.size > 5 * 1024 * 1024) { setMsg('Cada foto pode ter até 5 MB.'); continue }
        await addGalleryPhoto(await uploadPhoto(f))
      }
    } catch (e) { setMsg(adminFriendly(e)) } finally { setOcupado(false); r.recarregar() }
  }
  const apagar = async (id: string) => {
    if (!window.confirm('Tirar esta foto da galeria?')) return
    try { await deleteGalleryPhoto(id); r.recarregar() } catch (e) { setMsg(adminFriendly(e)) }
  }

  return (
    <>
      <Titulo>Galeria</Titulo>
      <p className="mb-3 text-sm">Estas fotos aparecem no fim da página inicial do site. Sem fotos, a galeria fica escondida.</p>
      <label className={`btn w-full cursor-pointer text-center focus-within:outline focus-within:outline-2 ${ocupado ? 'pointer-events-none opacity-60' : ''}`}>
        {ocupado ? 'Enviando…' : 'Enviar fotos'}
        <input type="file" accept="image/*" multiple className="sr-only" disabled={ocupado} aria-label="Enviar fotos para a galeria" onChange={(e) => void enviar(e.target)} />
      </label>
      {msg && <p role="alert" className="mt-3 font-bold" style={{ color: '#B3261E' }}>{msg}</p>}
      {r.data.length === 0 ? <p className="mt-4 rounded-festa bg-white p-6 text-center">Nenhuma foto ainda.</p> : (
        <ul className="mt-4 grid grid-cols-3 gap-2">
          {r.data.map((f, n) => (
            <li key={f.id} className="relative">
              <Foto path={f.path} alt={`Foto ${n + 1}`} className="aspect-square w-full rounded-xl" />
              <button type="button" aria-label={`Remover foto ${n + 1}`} onClick={() => void apagar(f.id)} className="absolute right-1 top-1 h-9 w-9 rounded-full bg-tinta font-bold text-creme">×</button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
