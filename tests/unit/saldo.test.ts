import { describe, expect, it } from 'vitest'
import { computeFinance } from '@/lib/finance'
import { fillTemplate, MODELOS_PADRAO, varsDoPedido } from '@/lib/messages'

const festa = { event_date: '2026-12-20', status: 'confirmado' as const, total: 1000, deposit_amount: 300, deposit_paid: true, items: [] }

describe('saldo da festa', () => {
  it('sai do "a receber" quando marcado como recebido', () => {
    expect(computeFinance([festa], '2026-12').aReceber).toBe(700)
    expect(computeFinance([{ ...festa, balance_paid: true }], '2026-12').aReceber).toBe(0)
  })
  it('mensagem de cobrança leva o valor que falta', () => {
    const texto = fillTemplate(MODELOS_PADRAO.saldo, varsDoPedido({ customer: 'Joana Lima', date: '2026-12-20', total: 1000, deposit: 300 }))
    expect(texto).toContain('Joana')
    expect(texto).toMatch(/R\$\s700,00/)
  })
})
