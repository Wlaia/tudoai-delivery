import { useState } from 'react'
import { photoUrl } from '@/lib/api'
import { saveSetting, uploadPhoto } from './adminApi'

/** Logo que aparece no cabeçalho do site desta loja. */
export function LogoDaLoja({ atual }: { atual?: string }) {
  const [logo, setLogo] = useState(atual ?? '')
  const [ocupado, setOcupado] = useState(false)
  const [msg, setMsg] = useState('')

  const gravar = async (obter: () => Promise<string>) => {
    setOcupado(true); setMsg('')
    try {
      const caminho = await obter()
      await saveSetting('logo', caminho)
      setLogo(caminho); setMsg('Salvo!')
    } catch {
      setMsg('Não foi possível salvar. Use uma imagem de até 8 MB.')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <section className="mb-4 rounded-2xl border border-linha bg-card p-4">
      <h2 className="font-bold">Logo da loja</h2>
      <p className="text-sm text-suave">Aparece no topo do site. Fica melhor uma imagem quadrada.</p>
      <div className="mt-3 flex items-center gap-4">
        {logo
          ? <img src={photoUrl(logo)!} alt="Logo atual" className="h-20 w-20 shrink-0 rounded-lg border border-linha bg-white object-contain" />
          : <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg border border-dashed border-linha text-xs text-suave">Sem logo</div>}
        <div>
          <label className="btn cursor-pointer">
            {ocupado ? 'Enviando…' : logo ? 'Trocar logo' : 'Enviar logo'}
            <input type="file" accept="image/*" className="sr-only" disabled={ocupado} aria-label="Enviar logo da loja"
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void gravar(() => uploadPhoto(f)) }} />
          </label>
          {logo && <button type="button" className="ml-3 min-h-[44px] font-bold underline" disabled={ocupado} onClick={() => void gravar(async () => '')}>Remover</button>}
        </div>
      </div>
      <p role="status" className="mt-2 font-bold">{msg}</p>
    </section>
  )
}
