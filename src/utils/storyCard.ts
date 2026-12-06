import type { Track } from '@/store/useStore'
import { extractArtworkColors } from '@/utils/colorExtractor'

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2,
) {
  const words = text.split(' ')
  let line = ''
  let lineCount = 0

  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' '
    const metrics = ctx.measureText(testLine)
    if (metrics.width > maxWidth && n > 0) {
      ctx.fillText(line.trim(), x, y + lineCount * lineHeight)
      line = words[n] + ' '
      lineCount++
      if (lineCount >= maxLines - 1) break
    } else {
      line = testLine
    }
  }
  ctx.fillText(line.trim(), x, y + lineCount * lineHeight)
}

export async function downloadStoryCard(track: Track): Promise<void> {
  const width = 1080
  const height = 1350
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const theme = await extractArtworkColors(track.artwork)

  // Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height)
  bgGrad.addColorStop(0, '#08090B')
  bgGrad.addColorStop(0.55, '#121318')
  bgGrad.addColorStop(1, '#08090B')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, width, height)

  // Ambient glow behind artwork
  const rad = ctx.createRadialGradient(width / 2, 470, 40, width / 2, 470, 460)
  rad.addColorStop(0, `${theme.accentHex}55`)
  rad.addColorStop(1, 'rgba(8,9,11,0)')
  ctx.fillStyle = rad
  ctx.fillRect(0, 0, width, height)

  // Top SONIQ Brand Header
  ctx.fillStyle = theme.accentHex
  ctx.font = '600 26px system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('SONIQ  •  NOW PLAYING IN 3D', width / 2, 110)

  // Artwork Card
  const artSize = 620
  const artX = (width - artSize) / 2
  const artY = 170

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(artX, artY, artSize, artSize, 42)
  ctx.clip()

  let drewArt = false
  if (track.artwork && !track.artwork.startsWith('data:image/svg')) {
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const im = new Image()
        im.crossOrigin = 'anonymous'
        im.onload = () => resolve(im)
        im.onerror = reject
        im.src = track.artwork!
      })
      ctx.drawImage(img, artX, artY, artSize, artSize)
      drewArt = true
    } catch {
      drewArt = false
    }
  }

  if (!drewArt) {
    const cardGrad = ctx.createLinearGradient(artX, artY, artX + artSize, artY + artSize)
    cardGrad.addColorStop(0, '#1B1D24')
    cardGrad.addColorStop(1, '#0E1015')
    ctx.fillStyle = cardGrad
    ctx.fillRect(artX, artY, artSize, artSize)

    ctx.strokeStyle = theme.accentHex
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(width / 2, artY + artSize / 2, 130, 0, Math.PI * 2)
    ctx.stroke()

    ctx.fillStyle = theme.accentHex
    ctx.font = '700 48px system-ui, sans-serif'
    ctx.fillText('SONIQ', width / 2, artY + artSize / 2 + 16)
  }
  ctx.restore()

  // Subtle card border
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(artX, artY, artSize, artSize, 42)
  ctx.stroke()

  // Title & Artist
  ctx.fillStyle = '#F3F1EC'
  ctx.font = '700 56px system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'center'
  wrapText(ctx, track.title, width / 2, 885, 880, 68, 2)

  ctx.fillStyle = '#A6A39D'
  ctx.font = '500 34px system-ui, -apple-system, sans-serif'
  wrapText(ctx, track.artist, width / 2, 995, 840, 44, 1)

  // Stylized Audio Waveform Bars
  const barCount = 36
  const barW = 10
  const gap = 12
  const totalW = barCount * barW + (barCount - 1) * gap
  const startX = (width - totalW) / 2
  for (let i = 0; i < barCount; i++) {
    const h = 18 + Math.abs(Math.sin(i * 0.55) * Math.cos(i * 0.25)) * 64
    ctx.fillStyle = i < barCount * 0.62 ? theme.accentHex : 'rgba(255,255,255,0.2)'
    ctx.beginPath()
    ctx.roundRect(startX + i * (barW + gap), 1110 - h / 2, barW, h, 5)
    ctx.fill()
  }

  // Footer
  ctx.fillStyle = 'rgba(243,241,236,0.55)'
  ctx.font = '500 24px system-ui, -apple-system, sans-serif'
  ctx.fillText('3D Audio-Reactive Music Experience', width / 2, 1250)

  const link = document.createElement('a')
  link.download = `${track.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_soniq_card.png`
  link.href = canvas.toDataURL('image/png')
  link.click()
}
