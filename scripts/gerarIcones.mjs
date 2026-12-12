import sharp from 'sharp'

// Ícone oficial TudoAí: quadrado vermelho (#E8321E) inclinado -4deg com seta branca, fundo #F3F3F0
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <rect width="128" height="128" fill="#F3F3F0"/>
  <g transform="rotate(-4 64 64)">
    <path d="M36 22h56a14 14 0 0 1 14 14v56a14 14 0 0 1-14 14H27a5 5 0 0 1-5-5V36a14 14 0 0 1 14-14Z" fill="#E8321E"/>
    <path d="M44 84 84 44M52 44h32v32" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`

for (const [nome, tam] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
  await sharp(Buffer.from(svg)).resize(tam, tam).png().toFile(`public/${nome}`)
}
console.log('ok')
