import type { Catalog, Item } from '@/types'

/** Dados de EXEMPLO para rodar sem Supabase (espelha supabase/seed.sql). */
const cat = (slug: string, name: string) => ({ id: `c-${slug}`, slug, name })
const item = (id: string, c: string, name: string, short: string, from = false, stock = 1, foto?: string) => ({
  id, category_id: `c-${c}`, name: `${name} (exemplo)`, short_description: short,
  description: 'Item exemplo — edite a descrição pelo painel.', includes: ['Montagem', 'Equipe uniformizada'],
  price: 100, price_from: from, stock, photos: foto ? [`/fotos/${foto}.jpg`] : [], is_example: true, active: true, sort_order: 0,
})

/** Regras de exemplo, para ver as opções no modo demonstração. */
const faixas = ([[30, 4900], [50, 5800], [100, 7800], [150, 9300], [200, 12300], [250, 14400]] as const).map(([people, price]) => ({ label: '', people, price }))
const regras: Record<string, Partial<Item>> = {
  i4: { price_mode: 'pessoas', min_people: 30, price_table: faixas, price: 4900 },
  i6: { price_mode: 'tamanho', price: 90, price_table: [{ label: '1 kg', people: null, price: 90 }, { label: '2 kg', people: null, price: 170 }],
    choice_groups: [{ name: 'Massa', min: 1, max: 1, per_unit: false, options: ['Branca', 'Chocolate'] },
      { name: 'Recheio', min: 1, max: 2, per_unit: false, options: ['Brigadeiro', 'Ninho', 'Morango'] },
      { name: 'Decoração', min: 0, max: 2, per_unit: false, options: ['Topo de bolo', 'Glitter'], extras: { 'Topo de bolo': 35 } }] },
  i7: { unit_label: 'cento', choice_groups: [{ name: 'Sabores', min: 1, max: 4, per_unit: true, options: ['Coxinha', 'Kibe', 'Risole', 'Bolinha de queijo', 'Empada', 'Pastel'] }] },
}

export const demoCatalog: Catalog = {
  categories: [cat('brinquedos', 'Brinquedos'), cat('buffet', 'Buffet'), { ...cat('doces-bolos', 'Doces e Bolos'), cover: '/fotos/brigadeiros.jpg' },
    cat('salgados', 'Salgados'), cat('producao', 'Produção')],
  items: [
    item('i1', 'brinquedos', 'Plataforma 360', 'Diversão para todas as idades'),
    item('i2', 'brinquedos', 'Carretinha', 'Carretinha de brinquedos'),
    item('i3', 'brinquedos', 'Futebol de sabão', 'Campo de sabão para a turma'),
    item('i4', 'buffet', 'Buffet infantil', 'Buffet completo por convidado', true, 5),
    item('i5', 'doces-bolos', 'Mesa de doces finos', 'Doces finos variados', true, 5, 'doces-mario'),
    item('i6', 'doces-bolos', 'Bolo decorado', 'Bolo sob encomenda', true, 5, 'bolo-hello22'),
    item('i7', 'salgados', 'Salgados', 'Cento de salgados', true, 5),
    item('i8', 'producao', 'Produção de evento', 'Ambientação e decoração', true, 2, 'mesa-rosa'),
    item('i9', 'doces-bolos', 'Brigadeiros gourmet', 'Brigadeiros e docinhos por cento', true, 5, 'brigadeiros'),
    item('i10', 'doces-bolos', 'Bolo de morango', 'Bolo com morangos e brigadeiros', true, 5, 'bolo-morango'),
    item('i11', 'producao', 'Festa na piscina', 'Decoração iluminada para a área externa', true, 2, 'festa-piscina'),
  ].map((i) => ({ ...i, ...regras[i.id], featured: i.id === 'i1' || i.id === 'i7' })),
  packages: [
    { id: 'p1', name: 'Festa Completa (exemplo)', description: 'Brinquedos + buffet + doces. Pacote de exemplo.', price: 100, photo: null, featured: true, is_example: true,
      items: [{ item_id: 'i1', qty: 1 }, { item_id: 'i4', qty: 1 }, { item_id: 'i5', qty: 1 }] },
    { id: 'p2', name: 'Só brinquedos (exemplo)', description: 'Plataforma 360 + carretinha. Pacote de exemplo.', price: 100, photo: null, featured: true, is_example: true,
      items: [{ item_id: 'i1', qty: 1 }, { item_id: 'i2', qty: 1 }] },
    { id: 'p3', name: 'Mesa de doces (exemplo)', description: 'Doces finos + bolo. Pacote de exemplo.', price: 100, photo: null, featured: false, is_example: true,
      items: [{ item_id: 'i5', qty: 1 }, { item_id: 'i6', qty: 1 }] },
  ],
  zones: [
    { id: 'z1', name: 'Centro', city: 'Angra dos Reis', fee: 4.99 },
    { id: 'z2', name: 'Parque Mambucaba', city: 'Angra dos Reis', fee: 6.99 },
    { id: 'z3', name: 'Frade', city: 'Angra dos Reis', fee: 7.99 },
    { id: 'z4', name: 'Japuíba', city: 'Angra dos Reis', fee: 9.99 },
    { id: 'z5', name: 'Outro', city: 'Angra dos Reis', fee: 12.99 },
  ],
  gallery: ['brigadeiros', 'doces-mario', 'mesa-rosa', 'festa-piscina'].map((f) => ({ id: f, path: `/fotos/${f}.jpg` })),
  testimonials: [{ id: 't1', author: 'Cliente exemplo', body: 'Depoimento de exemplo — substitua pelos reais.' }],
  settings: { whatsapp: '5524999999999', instagram: 'tudoai', deposit_percent: '30',
    address: 'Parque Mambucaba, Perequê, Angra dos Reis (RJ)', company_name: 'TudoAi Delivery' },
}
