import type { Catalog, Item, Store } from '@/types'

export const demoStore: Store = {
  id: 'store-tudoai',
  slug: 'tudoai',
  name: 'TudoAi Delivery',
  segment: 'geral',
  active: true,
  same_day_order: true,
  min_order: 20,
  free_delivery_from: 80,
}

/** Dados de demonstração para rodar sem Supabase: Açaí, Hambúrguer, Pizza e Bebidas. */
const cat = (slug: string, name: string, cover: string) => ({ id: `c-${slug}`, slug, name, cover: `/fotos/${cover}.jpg` })

const item = (
  id: string,
  c: string,
  name: string,
  short: string,
  price: number,
  foto: string,
  extra: Partial<Item> = {},
): Item => ({
  id,
  category_id: `c-${c}`,
  name,
  short_description: short,
  description: `${short} Preparado na hora com ingredientes selecionados e embalado para chegar perfeito até você.`,
  includes: ['Embalagem térmica', 'Talheres/guardanapos opcionais'],
  price,
  price_from: extra.price_mode === 'tamanho',
  stock: 25,
  photos: [`/fotos/${foto}.jpg`],
  is_example: true,
  active: true,
  sort_order: 0,
  ...extra,
})

export const demoCatalog: Catalog = {
  categories: [
    cat('acai', 'Açaí', 'acai-tigela'),
    cat('hamburguer', 'Hambúrguer', 'hamburguer-artesanal'),
    cat('pizza', 'Pizza', 'pizza-calabresa'),
    cat('bebidas', 'Bebidas', 'bebidas-geladas'),
  ],
  items: [
    item('i1', 'acai', 'Tigela de Açaí Tradicional', 'Açaí cremoso batido na hora com banana, morango, granola e leite condensado.', 24.9, 'acai-tigela', {
      featured: true,
      price_mode: 'tamanho',
      price_table: [
        { label: '300 ml', people: null, price: 24.9 },
        { label: '500 ml', people: null, price: 32.9 },
        { label: '700 ml', people: null, price: 39.9 },
      ],
      choice_groups: [
        {
          name: 'Complementos',
          min: 0,
          max: 4,
          per_unit: false,
          options: ['Granola crocante', 'Morango fresco', 'Banana fatiada', 'Leite Ninho', 'Paçoca', 'Nutella'],
          extras: { 'Leite Ninho': 4, Nutella: 7 },
        },
      ],
    }),
    item('i2', 'acai', 'Copo Açaí Trufado Ninho', 'Camadas generosas de açaí puro, creme de Leite Ninho e paçoca crocante.', 28.9, 'acai-copo', {
      price_mode: 'tamanho',
      price_table: [
        { label: '400 ml', people: null, price: 28.9 },
        { label: '500 ml', people: null, price: 34.9 },
      ],
      choice_groups: [
        { name: 'Cobertura', min: 1, max: 1, per_unit: false, options: ['Creme de Ninho', 'Chocolate trufado', 'Leite condensado'] },
      ],
    }),
    item('i3', 'acai', 'Açaí Zero Açúcar com Frutas', 'Açaí batido sem adição de açúcar, acompanhado de morango e banana.', 26.9, 'acai-tigela', {
      old_price: 31.9,
    }),

    item('i4', 'hamburguer', 'Smash Duplo Cheddar & Bacon', 'Dois blends bovinos 90g na chapa, cheddar cremoso, bacon crocante e pão brioche.', 34.9, 'hamburguer-artesanal', {
      featured: true,
      old_price: 39.9,
      choice_groups: [
        { name: 'Ponto da carne', min: 1, max: 1, per_unit: false, options: ['Ao ponto', 'Bem passado'] },
        {
          name: 'Adicionais',
          min: 0,
          max: 3,
          per_unit: false,
          options: ['Bacon extra', 'Cheddar extra', 'Cebola caramelizada', 'Maionese da casa'],
          extras: { 'Bacon extra': 6, 'Cheddar extra': 5, 'Cebola caramelizada': 4 },
        },
      ],
    }),
    item('i5', 'hamburguer', 'Clássico Brioche Salad', 'Hambúrguer artesanal 160g, queijo prato, alface americana, tomate e molho especial.', 27.9, 'hamburguer-artesanal'),
    item('i6', 'hamburguer', 'Burger Artesanal + Fritas', 'Blend 160g com queijo cheddar, bacon e porção individual de batata frita crocante.', 42.9, 'hamburguer-artesanal', {
      featured: true,
    }),

    item('i7', 'pizza', 'Pizza Calabresa Acebolada', 'Massa de fermentação natural, molho de tomate, mussarela, calabresa fatiada, cebola roxa e azeitonas.', 49.9, 'pizza-calabresa', {
      featured: true,
      price_mode: 'tamanho',
      price_table: [
        { label: 'Média (6 fatias)', people: null, price: 49.9 },
        { label: 'Grande (8 fatias)', people: null, price: 64.9 },
        { label: 'Família (12 fatias)', people: null, price: 79.9 },
      ],
      choice_groups: [
        {
          name: 'Borda recheada',
          min: 0,
          max: 1,
          per_unit: false,
          options: ['Sem borda recheada', 'Borda de Catupiry', 'Borda de Cheddar'],
          extras: { 'Borda de Catupiry': 10, 'Borda de Cheddar': 10 },
        },
      ],
    }),
    item('i8', 'pizza', 'Pizza Margherita Napolitana', 'Molho de tomate italiano, mussarela especial, manjericão fresco e fio de azeite.', 52.9, 'pizza-margherita', {
      price_mode: 'tamanho',
      price_table: [
        { label: 'Média (6 fatias)', people: null, price: 52.9 },
        { label: 'Grande (8 fatias)', people: null, price: 67.9 },
      ],
    }),
    item('i9', 'pizza', 'Pizza Portuguesa Especial', 'Mussarela, presunto, ovo cozido, cebola, pimentão e azeitonas pretas.', 54.9, 'pizza-calabresa', {
      old_price: 62.9,
    }),

    item('i10', 'bebidas', 'Refrigerante Lata 350 ml', 'Lata trincando de gelada para acompanhar seu lanche ou pizza.', 6.5, 'bebidas-geladas', {
      choice_groups: [
        { name: 'Sabor', min: 1, max: 1, per_unit: false, options: ['Coca-Cola', 'Coca-Cola Zero', 'Guaraná Antarctica', 'Fanta Laranja'] },
      ],
    }),
    item('i11', 'bebidas', 'Suco Natural de Laranja 500 ml', 'Espremido na hora, 100% fruta e servido bem gelado.', 12.9, 'bebidas-geladas', {
      featured: true,
    }),
    item('i12', 'bebidas', 'Refrigerante 2 Litros', 'Garrafa 2L bem gelada para compartilhar.', 14.9, 'bebidas-geladas', {
      choice_groups: [
        { name: 'Sabor', min: 1, max: 1, per_unit: false, options: ['Coca-Cola 2L', 'Guaraná Antarctica 2L'] },
      ],
    }),
  ],
  packages: [
    {
      id: 'p1',
      name: 'Combo Noite da Pizza',
      description: 'Pizza Calabresa Grande + Refrigerante 2 Litros bem gelado.',
      price: 74.9,
      photo: '/fotos/pizza-calabresa.jpg',
      featured: true,
      is_example: true,
      items: [
        { item_id: 'i7', qty: 1 },
        { item_id: 'i12', qty: 1 },
      ],
    },
    {
      id: 'p2',
      name: 'Combo Burger Duplo + Refri',
      description: 'Smash Duplo Cheddar & Bacon + Refrigerante Lata 350 ml.',
      price: 38.9,
      photo: '/fotos/hamburguer-artesanal.jpg',
      featured: true,
      is_example: true,
      items: [
        { item_id: 'i4', qty: 1 },
        { item_id: 'i10', qty: 1 },
      ],
    },
    {
      id: 'p3',
      name: 'Combo Casal Açaí',
      description: '2× Copos de Açaí Trufado Ninho com cobertura à escolha.',
      price: 52.9,
      photo: '/fotos/acai-copo.jpg',
      featured: true,
      is_example: true,
      items: [{ item_id: 'i2', qty: 2 }],
    },
  ],
  zones: [
    { id: 'z1', name: 'Centro', city: 'Angra dos Reis', fee: 4.99 },
    { id: 'z2', name: 'Parque Mambucaba', city: 'Angra dos Reis', fee: 6.99 },
    { id: 'z3', name: 'Frade', city: 'Angra dos Reis', fee: 7.99 },
    { id: 'z4', name: 'Japuíba', city: 'Angra dos Reis', fee: 9.99 },
    { id: 'z5', name: 'Outro', city: 'Angra dos Reis', fee: 12.99 },
  ],
  gallery: ['acai-tigela', 'hamburguer-artesanal', 'pizza-calabresa', 'pizza-margherita', 'acai-copo', 'bebidas-geladas'].map((f) => ({
    id: f,
    path: `/fotos/${f}.jpg`,
  })),
  testimonials: [
    { id: 't1', author: 'Mariana S.', body: 'O smash chegou quentinho e o açaí super cremoso, ainda veio antes do prazo!' },
    { id: 't2', author: 'Lucas R.', body: 'Pizza de calabresa muito bem recheada e massa leve. Virou nosso pedido de sexta.' },
  ],
  settings: {
    whatsapp: '5524992777262',
    instagram: 'tudoai',
    deposit_percent: '30',
    delivery_eta: '30–50 min',
    address: 'Parque Mambucaba, Perequê, Angra dos Reis (RJ)',
    company_name: 'TudoAi Delivery',
    opens_at: '10:00',
    closes_at: '23:00',
  },
}
