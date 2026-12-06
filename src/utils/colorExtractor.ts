export interface ThemeColors {
  primary: [number, number, number] // RGB 0..1 for glowing sand / main grains
  deep: [number, number, number]    // RGB 0..1 for deep body grains
  accentHex: string
}

export const DEFAULT_THEME_COLORS: ThemeColors = {
  primary: [0.86, 0.68, 0.38], // Golden Champagne Sand
  deep: [0.24, 0.16, 0.08],    // Deep Bronze
  accentHex: '#C5A875',
}

const colorCache = new Map<string, ThemeColors>()

function toHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`
}

/**
 * Safely extracts vibrant dominant + deep accent colors from an album artwork URL.
 * Falls back gracefully to warm champagne gold if CORS or image load fails.
 */
export async function extractArtworkColors(artworkUrl?: string): Promise<ThemeColors> {
  if (!artworkUrl || artworkUrl.startsWith('data:image/svg')) {
    return DEFAULT_THEME_COLORS
  }
  const cached = colorCache.get(artworkUrl)
  if (cached) return cached

  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    const timeout = window.setTimeout(() => resolve(DEFAULT_THEME_COLORS), 3500)

    img.onload = () => {
      window.clearTimeout(timeout)
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 24
        canvas.height = 24
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(DEFAULT_THEME_COLORS)
          return
        }
        ctx.drawImage(img, 0, 0, 24, 24)
        const { data } = ctx.getImageData(0, 0, 24, 24)

        let bestR = 220
        let bestG = 174
        let bestB = 97
        let bestScore = -1

        let sumR = 0
        let sumG = 0
        let sumB = 0
        let count = 0

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i]
          const g = data[i + 1]
          const b = data[i + 2]
          const a = data[i + 3]
          if (a < 128) continue

          const max = Math.max(r, g, b)
          const min = Math.min(r, g, b)
          const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255
          const sat = max === 0 ? 0 : (max - min) / max

          sumR += r
          sumG += g
          sumB += b
          count++

          // Prefer vivid, mid-bright colors (avoid pure black or pure white)
          const lumaWeight = 1 - Math.abs(luma - 0.58) * 1.4
          const score = sat * 2.2 + Math.max(0, lumaWeight)
          if (score > bestScore && luma > 0.18 && luma < 0.9) {
            bestScore = score
            bestR = r
            bestG = g
            bestB = b
          }
        }

        if (count === 0) {
          resolve(DEFAULT_THEME_COLORS)
          return
        }

        // Lift brightness slightly so dark album art still glows nicely in 3D space
        const boost = 1.15
        const pr = Math.min(1, (bestR / 255) * boost)
        const pg = Math.min(1, (bestG / 255) * boost)
        const pb = Math.min(1, (bestB / 255) * boost)

        const avgR = sumR / count / 255
        const avgG = sumG / count / 255
        const avgB = sumB / count / 255

        const result: ThemeColors = {
          primary: [Math.max(0.25, pr), Math.max(0.2, pg), Math.max(0.15, pb)],
          deep: [avgR * 0.42, avgG * 0.42, avgB * 0.42],
          accentHex: toHex(pr * 255, pg * 255, pb * 255),
        }
        colorCache.set(artworkUrl, result)
        resolve(result)
      } catch {
        resolve(DEFAULT_THEME_COLORS)
      }
    }

    img.onerror = () => {
      window.clearTimeout(timeout)
      resolve(DEFAULT_THEME_COLORS)
    }

    img.src = artworkUrl
  })
}
