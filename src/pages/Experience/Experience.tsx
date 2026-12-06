import { useState, useEffect, useMemo } from 'react'
import { clsx } from 'clsx'
import ExperienceCanvas from '@/three/ExperienceCanvas'
import MusicPlayer from '@/components/MusicPlayer/MusicPlayer'
import FrequencyAnalyzer from '@/components/VisualizerSettings/FrequencyAnalyzer'
import SettingsPanel from '@/components/VisualizerSettings/SettingsPanel'
import QuickSearchModal from '@/components/QuickSearchModal'
import { useStore } from '@/store/useStore'
import { fetchLyrics, type LyricsData } from '@/services/lyricsService'

export default function Experience() {
  const visualizerMode = useStore((s) => s.visualizerMode)
  const setVisualizerMode = useStore((s) => s.setVisualizerMode)
  const dynamicColors = useStore((s) => s.dynamicColors)
  const setDynamicColors = useStore((s) => s.setDynamicColors)
  const show3DLyrics = useStore((s) => s.show3DLyrics)
  const setShow3DLyrics = useStore((s) => s.setShow3DLyrics)
  const currentTrack = useStore((s) => s.queue[s.currentIndex])
  const currentTime = useStore((s) => s.currentTime)
  const isPlaying = useStore((s) => s.isPlaying)

  const [showSettings, setShowSettings] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [lyricsData, setLyricsData] = useState<LyricsData | null>(null)

  useEffect(() => {
    const handleOpen = () => setShowSearch(true)
    window.addEventListener('open-quick-search', handleOpen)
    return () => window.removeEventListener('open-quick-search', handleOpen)
  }, [])

  useEffect(() => {
    let active = true
    if (!currentTrack || !show3DLyrics) {
      setLyricsData(null)
      return
    }
    fetchLyrics(currentTrack.title, currentTrack.artist, currentTrack.duration)
      .then((res) => {
        if (active) setLyricsData(res)
      })
      .catch(() => {
        if (active) setLyricsData(null)
      })
    return () => {
      active = false
    }
  }, [currentTrack?.id, show3DLyrics])

  const activeLyricLine = useMemo(() => {
    if (!lyricsData || !lyricsData.synced || lyricsData.lines.length === 0) return null
    let current: string | null = null
    for (let i = 0; i < lyricsData.lines.length; i++) {
      if (lyricsData.lines[i].time <= currentTime + 0.3) {
        current = lyricsData.lines[i].text
      } else {
        break
      }
    }
    return current
  }, [lyricsData, currentTime])

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-bg-primary">
      <ExperienceCanvas />

      {/* Floating HUD controls on Experience screen */}
      <aside className="pointer-events-none absolute bottom-24 left-4 top-20 z-10 hidden w-60 flex-col gap-3 md:flex">
        {/* Quick Search in 3D */}
        <div className="pointer-events-auto rounded-xl border border-champagne/40 bg-champagne/10 p-3 backdrop-blur-xl shadow-2xl">
          <button
            onClick={() => setShowSearch(true)}
            className="flex w-full items-center justify-between font-display text-xs font-semibold text-champagne hover:text-text-primary transition-colors"
          >
            <span className="flex items-center gap-2">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <span>Search Songs in 3D</span>
            </span>
            <span className="rounded bg-champagne/20 px-1.5 py-0.5 font-mono text-[9px]">1000+</span>
          </button>
        </div>

        <div className="pointer-events-auto rounded-xl border border-white/[0.06] bg-bg-secondary/70 p-3.5 backdrop-blur-xl shadow-2xl">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-text-secondary">
              Real-time FFT
            </span>
            <span className="flex h-1.5 w-1.5 rounded-full bg-champagne animate-pulse" />
          </div>
          <FrequencyAnalyzer />
        </div>

        <div className="pointer-events-auto rounded-xl border border-white/[0.06] bg-bg-secondary/70 p-3.5 backdrop-blur-xl shadow-2xl">
          <div className="mb-1 font-mono text-[9px] uppercase tracking-[0.2em] text-text-secondary">
            Active Environment
          </div>
          <div className="flex items-center justify-between mt-1">
            <div className="font-display text-sm font-medium text-text-primary">
              Space Dimension
            </div>
            <button
              onClick={() => setShowSettings((v) => !v)}
              className="text-[11px] font-sans text-champagne hover:text-text-primary transition-colors"
            >
              {showSettings ? 'Hide controls' : 'Tune visualizer'}
            </button>
          </div>
          {/* 3D Visualizer Mode Switcher + Dynamic Color & 3D Lyrics Toggles */}
          <div className="mt-3 grid grid-cols-3 gap-1 rounded-lg bg-white/[0.04] p-1">
            {([
              { id: 'grains', label: 'Grains' },
              { id: 'ring', label: 'Ring' },
              { id: 'vortex', label: 'Vortex' },
            ] as const).map((m) => (
              <button
                key={m.id}
                onClick={() => setVisualizerMode(m.id)}
                className={clsx(
                  'rounded-md py-1 font-mono text-[10px] transition-all',
                  visualizerMode === m.id
                    ? 'bg-champagne text-bg-primary font-semibold shadow-sm'
                    : 'text-text-secondary hover:text-text-primary',
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2 text-[10px] font-mono">
            <button
              onClick={() => setDynamicColors(!dynamicColors)}
              className={clsx(
                'flex-1 rounded-md border py-1 transition-colors',
                dynamicColors
                  ? 'border-champagne/40 bg-champagne/10 text-champagne'
                  : 'border-white/[0.06] text-text-secondary hover:text-text-primary',
              )}
            >
              {dynamicColors ? '🎨 Auto Color' : '🎨 Gold Only'}
            </button>
            <button
              onClick={() => setShow3DLyrics(!show3DLyrics)}
              className={clsx(
                'flex-1 rounded-md border py-1 transition-colors',
                show3DLyrics
                  ? 'border-champagne/40 bg-champagne/10 text-champagne'
                  : 'border-white/[0.06] text-text-secondary hover:text-text-primary',
              )}
            >
              {show3DLyrics ? '🎤 3D Lyrics On' : '🎤 Lyrics Off'}
            </button>
          </div>
        </div>

        {showSettings && (
          <div className="pointer-events-auto max-h-[50vh] overflow-y-auto rounded-xl border border-white/[0.06] bg-bg-secondary/85 p-4 backdrop-blur-xl shadow-2xl">
            <SettingsPanel />
          </div>
        )}
      </aside>

      {/* Mobile Tune Visualizer Button */}
      <button
        onClick={() => setShowSettings((v) => !v)}
        className="md:hidden absolute top-16 right-4 z-20 rounded-full border border-white/[0.1] bg-bg-secondary/80 px-3 py-1.5 text-[11px] font-mono text-champagne backdrop-blur-xl shadow-lg flex items-center gap-1.5"
      >
        <span>⚙️</span>
        <span>{showSettings ? 'Close' : 'Tune 3D'}</span>
      </button>

      {/* Mobile Settings Bottom Sheet */}
      {showSettings && (
        <div
          onClick={() => setShowSettings(false)}
          className="md:hidden fixed inset-0 z-40 flex items-end justify-center bg-black/60 backdrop-blur-sm p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-white/[0.1] bg-bg-secondary/95 p-4 shadow-2xl backdrop-blur-2xl max-h-[70vh] overflow-y-auto mb-16"
          >
            <div className="flex items-center justify-between pb-2 mb-3 border-b border-white/[0.06]">
              <span className="font-display text-sm font-semibold text-text-primary">Visualizer Settings</span>
              <button onClick={() => setShowSettings(false)} className="text-text-secondary text-xs p-1">✕</button>
            </div>
            <SettingsPanel />
          </div>
        </div>
      )}

      {/* 3D Floating Synced Lyric Line */}
      {show3DLyrics && isPlaying && activeLyricLine && (
        <div className="pointer-events-none absolute bottom-28 md:bottom-24 left-1/2 -translate-x-1/2 z-10 max-w-2xl px-4 text-center">
          <p className="font-display text-sm sm:text-lg md:text-xl font-medium tracking-wide text-text-primary/95 [text-shadow:_0_2px_16px_rgba(0,0,0,0.95)] transition-all duration-300">
            {activeLyricLine}
          </p>
        </div>
      )}

      {/* Quick Search Modal */}
      <QuickSearchModal isOpen={showSearch} onClose={() => setShowSearch(false)} />

      {/* Bottom compact player on Experience */}
      <div className="absolute bottom-0 left-0 right-0 z-20">
        <MusicPlayer compact />
      </div>
    </div>
  )
}
