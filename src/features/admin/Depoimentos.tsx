import { useState } from 'react'
import { deleteTestimonial, listTestimonials, saveTestimonial } from './adminApi'
import { Carregando, Falha, Titulo } from './ui'
import { useAsync } from './useAsync'

export function Depoimentos() {
  const r = useAsync(listTestimonials)
  const [autor, setAutor] = useState('')
  const [texto, setTexto] = useState('')
  const [msg, setMsg] = useState('')
  if (r.status === 'loading') return <><Titulo>Depoimentos</Titulo><Carregando /></>
  if (r.status === 'error') return <Falha onRetry={r.recarregar} />
  const add = async () => {
    if (!autor.trim() || !texto.trim()) return setMsg('Preencha o nome e o depoimento.')
    await saveTestimonial({ author: autor.trim(), body: texto.trim(), approved: false }); setAutor(''); setTexto(''); setMsg(''); r.recarregar()
  }
  return (
    <>
      <Titulo>Depoimentos</Titulo>
      <p className="mb-3 text-sm">Só os aprovados aparecem na página inicial do site.</p>
      <ul className="space-y-3">
        {r.data.map((t) => (
          <li key={t.id} className="rounded-festa bg-white p-4">
            <p>“{t.body}”</p><p className="font-bold">— {t.author}</p>
            <label className="flex min-h-[44px] items-center gap-3 font-bold">
              <input type="checkbox" className="h-6 w-6" checked={t.approved} onChange={() => saveTestimonial({ id: t.id, approved: !t.approved }).then(r.recarregar)} /> Mostrar no site
            </label>
            <button className="min-h-[44px] font-bold underline" onClick={() => window.confirm('Apagar este depoimento?') && deleteTestimonial(t.id).then(r.recarregar)}>Apagar</button>
          </li>
        ))}
      </ul>
      <section className="mt-6 space-y-2 rounded-festa bg-white p-4">
        <h2 className="text-lg font-extrabold">Novo depoimento</h2>
        <label htmlFor="d-autor" className="block font-bold">Nome</label><input id="d-autor" className="campo" value={autor} onChange={(e) => setAutor(e.target.value)} />
        <label htmlFor="d-texto" className="block font-bold">Depoimento</label><textarea id="d-texto" rows={3} className="campo" value={texto} onChange={(e) => setTexto(e.target.value)} />
        {msg && <p role="alert" className="font-bold" style={{ color: '#B3261E' }}>{msg}</p>}
        <button className="btn w-full" onClick={add}>Adicionar</button>
      </section>
    </>
  )
}
