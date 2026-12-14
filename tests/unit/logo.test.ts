import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Logo } from '@/components/Logo'

const html = (props: Parameters<typeof Logo>[0]) => renderToStaticMarkup(createElement(Logo, props))

describe('logo do cabeçalho', () => {
  it('sem nada, é a marca da plataforma', () => {
    expect(html({})).toContain('TUDO AÍ')
  })

  it('loja sem logo mostra o próprio nome', () => {
    const h = html({ nome: 'Depósito Geladão' })
    expect(h).toContain('Depósito Geladão')
    expect(h).not.toContain('TUDO AÍ')
    expect(h).toContain('logo-quadrado')
  })

  it('loja com logo mostra a imagem no lugar da seta', () => {
    const h = html({ nome: 'Depósito Geladão', imagem: '/fotos/geladao.png' })
    expect(h).toContain('src="/fotos/geladao.png"')
    expect(h).toContain('Depósito Geladão')
    expect(h).not.toContain('logo-quadrado')
  })
})
