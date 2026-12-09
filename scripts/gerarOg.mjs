import sharp from 'sharp'
// Imagem de compartilhamento (WhatsApp/Instagram/Facebook): foto da mesa + faixa com o nome.
const faixa = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <rect y="410" width="1200" height="220" fill="#2A1C14" opacity="0.88"/>
  <text x="60" y="505" font-family="Georgia, serif" font-size="78" font-weight="bold" fill="#FFF8EC">Bem Me Quer</text>
  <text x="60" y="570" font-family="Arial, sans-serif" font-size="38" fill="#FABE28">Festas e Eventos · Angra dos Reis</text>
</svg>`)
await sharp('public/fotos/mesa-rosa.jpg').resize(1200, 630, { fit: 'cover', position: 'centre' })
  .composite([{ input: faixa }]).jpeg({ quality: 82 }).toFile('public/og.jpg')
console.log('ok')
