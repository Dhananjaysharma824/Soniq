import { useState, useEffect, useRef } from 'react'
import { clsx } from 'clsx'
import ExperienceCanvas from '@/three/ExperienceCanvas'
import MusicPlayer from '@/components/MusicPlayer/MusicPlayer'
import FrequencyAnalyzer from '@/components/VisualizerSettings/FrequencyAnalyzer'
import SettingsPanel from '@/components/VisualizerSettings/SettingsPanel'
import QuickSearchModal from '@/components/QuickSearchModal'
import LyricsModal from '@/components/LyricsModal'
import { useStore } from '@/store/useStore'
import { audioEngine } from '@/audio/AudioEngine'

function BeatEnergyMeter() {
  const bassRef = useRef<HTMLDivElement>(null)
  const midRef = useRef<HTMLDivElement>(null)
  const trebleRef = useRef<HTMLDivElement>(null)
  const beatDotRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    let raf = 0
    const tick = () => {
      const a = audioEngine.analysis
      if (bassRef.current) bassRef.current.style.width = `${Math.min(100, Math.round((a.bass || 0) * 100))}%`
      if (midRef.current) midRef.current.style.width = `${Math.min(100, Math.round((a.mid || 0) * 100))}%`
      if (trebleRef.current) trebleRef.current.style.width = `${Math.min(100, Math.round((a.treble || 0) * 100))}%`
      if (beatDotRef.current) {
        const s = 1 + (a.beatStrength || 0) * 0.75
        beatDotRef.current.style.transform = `scale(${s.toFixed(2)})`
        beatDotRef.current.style.opacity = `${0.4 + Math.min(0.6, a.beatStrength || 0)}`
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <div className="mt-2.5 space-y-1.5 pt-2 border-t border-white/[0.06]">
      <div className="flex items-center justify-between text-[9px] font-mono uppercase tracking-wider text-text-secondary">
        <span>Live Beat &amp; Spectrum</span>
        <span ref={beatDotRef} className="inline-block h-2 w-2 rounded-full bg-champagne transition-transform duration-75" />
      </div>
      {[
        { label: 'BASS', ref: bassRef, color: 'bg-champagne' },
        { label: 'MID', ref: midRef, color: 'bg-amber-300/80' },
        { label: 'HIGH', ref: trebleRef, color: 'bg-white/75' },
      ].map((b) => (
        <div key={b.label} className="flex items-center gap-2 text-[8px] font-mono text-text-secondary/80">
          <span className="w-7">{b.label}</span>
          <div className="flex-1 h-1 rounded-full bg-white/[0.08] overflow-hidden">
            <div ref={b.ref} className={`h-full rounded-full ${b.color} transition-[width] duration-75`} style={{ width: '0%' }} />
          </div>
        </div>
      ))}
    </div>
  )
}

export default function Experience() {
  const visualizerMode = useStore((s) => s.visualizerMode)
  const setVisualizerMode = useStore((s) => s.setVisualizerMode)
  const dynamicColors = useStore((s) => s.dynamicColors)
  const setDynamicColors = useStore((s) => s.setDynamicColors)
  const spatialAudio = useStore((s) => s.spatialAudio)
  const setSpatialAudio = useStore((s) => s.setSpatialAudio)
  const currentTrack = useStore((s) => s.queue[s.currentIndex])

  const [showSettings, setShowSettings] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [showLyrics, setShowLyrics] = useState(false)

  useEffect(() => {
    const handleOpen = () => setShowSearch(true)
    window.addEventListener('open-quick-search', handleOpen)
    return () => window.removeEventListener('open-quick-search', handleOpen)
  }, [])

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
          <BeatEnergyMeter />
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
          <div className="mt-2.5 flex items-center justify-between gap-1.5 text-[10px] font-mono">
            <button
              onClick={() => setDynamicColors(!dynamicColors)}
              className={clsx(
                'flex-1 rounded-md border py-1 transition-colors',
                dynamicColors
                  ? 'border-champagne/40 bg-champagne/10 text-champagne'
                  : 'border-white/[0.06] text-text-secondary hover:text-text-primary',
              )}
            >
              {dynamicColors ? '🎨 Color' : '🎨 Gold'}
            </button>
            <button
              onClick={() => setSpatialAudio(!spatialAudio)}
              className={clsx(
                'flex-1 rounded-md border py-1 transition-colors',
                spatialAudio
                  ? 'border-champagne/40 bg-champagne/10 text-champagne'
                  : 'border-white/[0.06] text-text-secondary hover:text-text-primary',
              )}
              title="8D Spatial Surround Audio"
            >
              {spatialAudio ? '🎧 8D On' : '🎧 8D Off'}
            </button>
            <button
              onClick={() => setShowLyrics(true)}
              className="flex-1 rounded-md border border-white/[0.06] py-1 text-text-secondary hover:border-champagne/40 hover:text-champagne transition-colors"
            >
              🎤 Lyrics
            </button>
          </div>
        </div>

        {showSettings && (
          <div className="pointer-events-auto max-h-[50vh] overflow-y-auto rounded-xl border border-white/[0.06] bg-bg-secondary/85 p-4 backdrop-blur-xl shadow-2xl">
            <SettingsPanel />
          </div>
        )}
      </aside>

      {/* Mobile Quick Experience Controls Bar */}
      <div className="md:hidden absolute top-16 left-3 right-3 z-20 flex items-center justify-between gap-1.5 overflow-x-auto scrollbar-none">
        <div className="flex items-center gap-1 rounded-full border border-white/[0.1] bg-bg-secondary/80 p-1 backdrop-blur-xl shadow-lg">
          {([
            { id: 'grains', label: 'Grains' },
            { id: 'ring', label: 'Ring' },
            { id: 'vortex', label: 'Vortex' },
          ] as const).map((m) => (
            <button
              key={m.id}
              onClick={() => setVisualizerMode(m.id)}
              className={clsx(
                'rounded-full px-2.5 py-1 font-mono text-[10px] transition-all',
                visualizerMode === m.id
                  ? 'bg-champagne text-bg-primary font-semibold'
                  : 'text-text-secondary',
              )}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setSpatialAudio(!spatialAudio)}
            className={clsx(
              'rounded-full border px-2.5 py-1.5 text-[10px] font-mono backdrop-blur-xl shadow-lg',
              spatialAudio
                ? 'border-champagne/40 bg-champagne/15 text-champagne'
                : 'border-white/[0.1] bg-bg-secondary/80 text-text-secondary',
            )}
          >
            🎧 8D
          </button>
          <button
            onClick={() => setShowLyrics(true)}
            className="rounded-full border border-white/[0.1] bg-bg-secondary/80 px-2.5 py-1.5 text-[10px] font-mono text-text-primary backdrop-blur-xl shadow-lg"
          >
            🎤
          </button>
          <button
            onClick={() => setShowSettings((v) => !v)}
            className="rounded-full border border-white/[0.1] bg-bg-secondary/80 px-2.5 py-1.5 text-[10px] font-mono text-champagne backdrop-blur-xl shadow-lg"
          >
            {showSettings ? '✕' : '⚙️'}
          </button>
        </div>
      </div>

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

      {/* Full-Screen Lyrics Modal (opens only when clicked) */}
      <LyricsModal isOpen={showLyrics} onClose={() => setShowLyrics(false)} track={currentTrack} />

      {/* Quick Search Modal */}
      <QuickSearchModal isOpen={showSearch} onClose={() => setShowSearch(false)} />

      {/* Bottom compact player on Experience */}
      <div className="absolute bottom-0 left-0 right-0 z-20">
        <MusicPlayer compact />
      </div>
    </div>
  )
}
