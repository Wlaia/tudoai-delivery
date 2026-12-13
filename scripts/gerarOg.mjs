import sharp from 'sharp'
// Imagem de compartilhamento (WhatsApp/Instagram/Facebook): só a marca, conforme o Logo do site.
const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <rect width="1200" height="630" fill="#F3F3F0"/>
  <g transform="translate(150 185) scale(4.1) rotate(-4 32 32)">
    <path d="M18 8h28a10 10 0 0 1 10 10v28a10 10 0 0 1-10 10H11a3 3 0 0 1-3-3V18A10 10 0 0 1 18 8Z" fill="#E8321E"/>
    <path d="M22 42 42 22M26 22h16v16" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <text x="470" y="335" font-family="Archivo, 'Arial Black', Arial, sans-serif" font-size="128" font-weight="900" letter-spacing="-5" fill="#16130F">TUDO AÍ</text>
  <text x="476" y="405" font-family="'Archivo Narrow', 'Arial Narrow', Arial, sans-serif" font-size="42" font-weight="700" letter-spacing="9" fill="#6B665E">DELIVERY DE TUDO</text>
</svg>`)
await sharp(svg).jpeg({ quality: 90 }).toFile('public/og.jpg')
console.log('ok')
