import CryptoJS from 'crypto-js'

export function decryptSaavnUrl(enc) {
  if (!enc) return ''
  try {
    const key = CryptoJS.enc.Utf8.parse('38346591')
    const ciphertext = CryptoJS.enc.Base64.parse(enc)
    const decrypted = CryptoJS.DES.decrypt({ ciphertext }, key, {
      mode: CryptoJS.mode.ECB,
      padding: CryptoJS.pad.Pkcs7,
    })
    const raw = decrypted.toString(CryptoJS.enc.Utf8)
    if (!raw) return ''
    // Upgrade 96kbps to 320kbps full high quality stream
    return raw.replace('_96.mp4', '_320.mp4')
  } catch {
    return ''
  }
}

function cleanHtml(str) {
  if (!str) return ''
  return str
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
}

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  Accept: 'application/json, text/plain, */*',
  'Accept-Language': 'en-US,en;q=0.9,hi;q=0.8',
  Referer: 'https://www.jiosaavn.com/',
}

const SPAM_ARTISTS = [
  'ambient aura',
  'calming cadence',
  'dreamy dynamics',
  'sleep sounds',
  'white noise',
  'nature sounds',
  'relaxing piano crew',
  'sleep sound library',
  'yoga meditation music',
  'spa music relaxation',
]

function isSpamTrack(item) {
  const artist = (item.singers || item.primary_artists || '').toLowerCase()
  const title = (item.song || item.title || '').toLowerCase()
  return SPAM_ARTISTS.some((s) => artist.includes(s) || title.includes(s))
}

function mapSaavnSong(r) {
  if (!r || isSpamTrack(r)) return null
  const audioUrl = decryptSaavnUrl(r.encrypted_media_url)
  const dur = Number(r.duration) || 0
  if (!audioUrl || dur < 60) return null

  const title = cleanHtml(r.song || r.title || '')
  const artist = cleanHtml(r.singers || r.primary_artists || r.music || 'Independent Artist')
  const album = cleanHtml(r.album || title)
  const artwork = (r.image || '').replace('150x150', '500x500')

  return {
    id: `saavn-${r.id}`,
    name: title,
    artist_name: artist,
    album_name: album,
    album_image: artwork,
    image: artwork,
    duration: dur,
    audio: audioUrl,
    audiodownload: audioUrl,
    shareurl: r.perma_url || '',
    genre: r.language || 'Indie / New',
    license_ccurl: '',
  }
}

export async function searchFullSongs(query, limit = 40, offset = 0) {
  if (!query || !query.trim()) return []
  const cleanQ = query.trim()
  const p = Math.floor(offset / limit) + 1

  // Generate candidate queries (e.g. "aankhein by navjot ahuja" or "aankhein bt navjot ahuja" -> also try "aankhein navjot ahuja")
  const queriesToTry = [cleanQ]
  if (/\s+(by|bt)\s+/i.test(cleanQ)) {
    queriesToTry.push(cleanQ.replace(/\s+(by|bt)\s+/gi, ' ').replace(/\s+/g, ' ').trim())
  }
  const qLower = cleanQ.toLowerCase()
  if (qLower.includes('seedhe maut') && !qLower.includes('lunch break')) {
    queriesToTry.push('Seedhe Maut Lunch Break', 'Seedhe Maut Nayaab')
  }

  const allSongs = []
  const seenIds = new Set()

  for (const q of queriesToTry) {
    try {
      const url = `https://www.jiosaavn.com/api.php?__call=search.getResults&q=${encodeURIComponent(
        q,
      )}&_format=json&_marker=0&ctx=web6dot0&p=${p}&n=${limit}`

      const res = await fetch(url, { headers: BROWSER_HEADERS })
      if (!res.ok) continue
      const json = await res.json()
      const results = json.results || []

      for (const r of results) {
        if (isSpamTrack(r)) continue
        if (seenIds.has(r.id)) continue
        seenIds.add(r.id)

        const audioUrl = decryptSaavnUrl(r.encrypted_media_url)
        const dur = Number(r.duration) || 0
        // Enforce full-length songs only (no 30s previews or short snippets)
        if (!audioUrl || dur < 60) continue

        const title = cleanHtml(r.song || r.title || '')
        const artist = cleanHtml(r.singers || r.primary_artists || '')
        const album = cleanHtml(r.album || title)
        const artwork = (r.image || '').replace('150x150', '500x500')

        allSongs.push({
          id: `saavn-${r.id}`,
          name: title,
          artist_name: artist,
          album_name: album,
          album_image: artwork,
          image: artwork,
          duration: Number(r.duration) || 240,
          audio: audioUrl,
          audiodownload: audioUrl,
          shareurl: r.perma_url || '',
          genre: r.language || 'Bollywood',
          license_ccurl: '',
        })
      }

      if (allSongs.length >= limit) break
    } catch (err) {
      console.warn(`Saavn query [${q}] error:`, err.message)
    }
  }

  return allSongs
}

let freshFeedCache = { ts: 0, items: [] }
const FRESH_CACHE_TTL_MS = 15 * 60 * 1000 // 15 minutes

/**
 * Automatically discovers live new releases, trending tracks, and underrated indie artists
 * without requiring any manual track updates.
 */
export async function getFreshDiscoverFeed(limit = 40, offset = 0) {
  const now = Date.now()
  if (freshFeedCache.items.length > 0 && now - freshFeedCache.ts < FRESH_CACHE_TTL_MS) {
    return freshFeedCache.items.slice(offset, offset + limit)
  }

  const collected = []
  const seenIds = new Set()
  const addSong = (mapped) => {
    if (!mapped || seenIds.has(mapped.id)) return
    seenIds.add(mapped.id)
    collected.push(mapped)
  }

  try {
    // 1. Live JioSaavn Launch Data (New Releases, New Albums, Trending Charts)
    const launchRes = await fetch(
      'https://www.jiosaavn.com/api.php?__call=webapi.getLaunchData&api_version=4&_format=json&_marker=0&ctx=web6dot0',
      { headers: BROWSER_HEADERS },
    )
    if (launchRes.ok) {
      const launch = await launchRes.json()
      const pool = [...(launch.new_trending || []), ...(launch.new_albums || []), ...(launch.charts || [])]

      const albumIds = []
      const playlistIds = []
      for (const item of pool) {
        if (!item || !item.id) continue
        if (item.type === 'album' && albumIds.length < 3) albumIds.push(item.id)
        else if (item.type === 'playlist' && playlistIds.length < 3) playlistIds.push(item.id)
      }

      // Fetch fresh album & playlist songs in parallel
      const detailPromises = [
        ...albumIds.map((id) =>
          fetch(
            `https://www.jiosaavn.com/api.php?__call=content.getAlbumDetails&albumid=${encodeURIComponent(id)}&_format=json&_marker=0&ctx=web6dot0`,
            { headers: BROWSER_HEADERS },
          )
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
        ),
        ...playlistIds.map((id) =>
          fetch(
            `https://www.jiosaavn.com/api.php?__call=playlist.getDetails&listid=${encodeURIComponent(id)}&_format=json&_marker=0&ctx=web6dot0`,
            { headers: BROWSER_HEADERS },
          )
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
        ),
      ]

      const details = await Promise.all(detailPromises)
      for (const d of details) {
        for (const s of d?.songs || []) {
          addSong(mapSaavnSong(s))
        }
      }
    }
  } catch (err) {
    console.warn('Fresh launch feed error:', err.message)
  }

  // 2. Live Underrated & New Indie Artists discovery
  const indieSeeds = [
    'Hindi Indie',
    'Fresh Desi Hip Hop',
    'Underrated Hindi Songs',
    'New Indie Artists India',
    'New Punjabi Indie',
  ]
  const pick1 = indieSeeds[Math.floor(Math.random() * indieSeeds.length)]
  const pick2 = indieSeeds[(indieSeeds.indexOf(pick1) + 2) % indieSeeds.length]

  const [indieA, indieB] = await Promise.all([
    searchFullSongs(pick1, 20, 0).catch(() => []),
    searchFullSongs(pick2, 20, 0).catch(() => []),
  ])

  for (const s of [...indieA, ...indieB]) {
    addSong(s)
  }

  if (collected.length > 0) {
    freshFeedCache = { ts: now, items: collected }
  }

  return collected.slice(offset, offset + limit)
}

