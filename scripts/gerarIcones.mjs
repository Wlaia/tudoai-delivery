import sharp from 'sharp'
// Ícone quadrado: fundo escuro, flor centralizada (com margem de segurança para "maskable")
const flor = `<g transform="translate(0 0)"><g transform="translate(46 56)"><g fill="#FABE28"><path id="p" d="M0 0C-9-10-9-27 0-35 9-27 9-10 0 0Z"/><use href="#p" transform="rotate(45)"/><use href="#p" transform="rotate(90)"/><use href="#p" transform="rotate(135)"/><use href="#p" transform="rotate(180)"/><use href="#p" transform="rotate(225)"/><use href="#p" transform="rotate(270)"/><use href="#p" transform="rotate(315)"/></g><circle r="10" fill="#EF6C1A"/></g><path d="M46 66C50 84 50 100 56 122" stroke="#EF6C1A" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M49 96C38 92 33 84 35 78 44 80 49 87 49 96Z" fill="#EF6C1A"/><path d="M52 104C63 98 68 88 64 80 56 86 52 95 52 104Z" fill="#EF6C1A"/></g>`
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-30 -8 160 160"><rect x="-30" y="-8" width="160" height="160" fill="#2A1C14"/>${flor}</svg>`
for (const [nome, tam] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]])
  await sharp(Buffer.from(svg)).resize(tam, tam).png().toFile(`public/${nome}`)
console.log('ok')
