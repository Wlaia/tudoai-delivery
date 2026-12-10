import { describe, expect, it } from 'vitest'
import { modoInstalacao } from '@/lib/instalar'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-A155M) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36'
const base = { instalado: false, toques: 5 }

describe('modoInstalacao', () => {
  it('iPhone no Safari e Android no Chrome', () => {
    expect(modoInstalacao({ ...base, ua: IPHONE })).toBe('ios')
    expect(modoInstalacao({ ...base, ua: ANDROID })).toBe('android')
  })
  it('já instalado ou no computador: não avisa', () => {
    expect(modoInstalacao({ ...base, ua: ANDROID, instalado: true })).toBeNull()
    expect(modoInstalacao({ ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0 Safari/537.36', instalado: false, toques: 0 })).toBeNull()
  })
  it('iPad se apresenta como Mac, mas tem tela de toque', () => {
    expect(modoInstalacao({ ...base, ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1.15' })).toBe('ios')
  })
  it('dentro do Instagram ou WhatsApp não dá para instalar: manda abrir no navegador', () => {
    expect(modoInstalacao({ ...base, ua: `${IPHONE} Instagram 300.0` })).toBe('navegador-interno')
    expect(modoInstalacao({ ...base, ua: `${ANDROID} [FB_IAB/FB4A]` })).toBe('navegador-interno')
  })
})
