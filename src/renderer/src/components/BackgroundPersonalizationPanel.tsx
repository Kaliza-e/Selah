import { useState, useEffect, useCallback } from 'react'
import { Image, Upload, Trash2, RotateCcw, BookOpen, Check } from 'lucide-react'
import {
  BUILT_IN_BACKGROUNDS,
  BIBLE_VERSE_BACKDROPS,
  BackgroundCategory
} from '../../../shared/backgroundLibrary'
import { BackgroundAsset } from '../types'
import { SelahSelect } from './ui/SelahSelect'

export interface BackgroundPreferences {
  mode: 'none' | 'preset' | 'custom'
  presetId: string
  customId: string
  customDataUrl: string | null
  dimming: number
  positionX: number
  positionY: number
  scale: number
  verseEnabled: boolean
  verseId: string
}

interface BackgroundPersonalizationPanelProps {
  prefs: BackgroundPreferences
  onChangePrefs: (next: BackgroundPreferences) => Promise<void>
  onShowMessage: (msg: string) => void
}

const CATEGORIES: Array<'All' | BackgroundCategory> = [
  'All',
  'None',
  'Mountains',
  'Sunrise',
  'Sunsets',
  'Skies',
  'Nature',
  'Quiet Landscapes',
  'Minimal Textures',
  'Scripture',
  'Calm Abstract'
]

export function BackgroundPersonalizationPanel({
  prefs,
  onChangePrefs,
  onShowMessage
}: BackgroundPersonalizationPanelProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>('All')
  const [customBgs, setCustomBgs] = useState<BackgroundAsset[]>([])
  const [previews, setPreviews] = useState<Record<number, string>>({})

  const loadCustom = useCallback(async () => {
    try {
      const list = await window.hello11824.listCustomBackgrounds?.()
      setCustomBgs(list || [])
      const map: Record<number, string> = {}
      for (const item of list || []) {
        const url = await window.hello11824.readBackgroundDataUrl?.(item.file_path)
        if (url) map[item.id] = url
      }
      setPreviews(map)
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    loadCustom()
  }, [loadCustom])

  const filteredBuiltIns = categoryFilter === 'All'
    ? BUILT_IN_BACKGROUNDS
    : BUILT_IN_BACKGROUNDS.filter(b => b.category === categoryFilter)

  const handleImportImage = async () => {
    try {
      const res = await window.hello11824.pickAndImportBackground?.()
      if (!res) return
      await loadCustom()
      await onChangePrefs({
        ...prefs,
        mode: 'custom',
        customId: String(res.record.id),
        customDataUrl: res.dataUrl
      })
      onShowMessage(`Imported "${res.record.name}" as your personal background`)
    } catch (err) {
      onShowMessage(err instanceof Error ? err.message : 'Could not import background image')
    }
  }

  const handleDeleteCustom = async (bg: BackgroundAsset) => {
    await window.hello11824.deleteCustomBackground?.(bg.id)
    if (prefs.mode === 'custom' && prefs.customId === String(bg.id)) {
      await onChangePrefs({
        ...prefs,
        mode: 'none',
        presetId: 'none',
        customId: '',
        customDataUrl: null
      })
    }
    await loadCustom()
    onShowMessage('Personal background removed')
  }

  const handleReset = async () => {
    await onChangePrefs({
      mode: 'none',
      presetId: 'none',
      customId: '',
      customDataUrl: null,
      dimming: 45,
      positionX: 50,
      positionY: 50,
      scale: 100,
      verseEnabled: false,
      verseId: 'psalm-118-24'
    })
    onShowMessage('Background preferences reset')
  }

  const activeVerse = BIBLE_VERSE_BACKDROPS.find(v => v.id === prefs.verseId) || BIBLE_VERSE_BACKDROPS[0]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h4 style={{ fontSize: 'var(--text-card-heading)', fontWeight: 600, color: 'var(--text-primary)' }}>
            Background & Atmosphere
          </h4>
          <p style={{ fontSize: 'var(--text-meta)', color: 'var(--text-muted)', marginTop: 2 }}>
            Choose a calm built-in scene, display a Bible verse backdrop, or import your own image
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-secondary" onClick={handleImportImage}>
            <Upload size={13} /> Import Image
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleReset}>
            <RotateCcw size={13} /> Reset
          </button>
        </div>
      </div>

      {/* Category Filter */}
      <div style={{ width: 200 }}>
        <SelahSelect
          compact
          value={categoryFilter}
          onChange={setCategoryFilter}
          ariaLabel="Background category"
          options={CATEGORIES.map(c => ({ value: c, label: c === 'All' ? 'All Categories' : c }))}
        />
      </div>

      {/* Built-in Gallery */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(136px, 1fr))', gap: 10 }}>
        {filteredBuiltIns.map(bg => {
          const isSelected =
            (bg.id === 'none' && prefs.mode === 'none') ||
            (prefs.mode === 'preset' && prefs.presetId === bg.id)
          return (
            <button
              key={bg.id}
              type="button"
              onClick={() =>
                onChangePrefs({
                  ...prefs,
                  mode: bg.id === 'none' ? 'none' : 'preset',
                  presetId: bg.id
                })
              }
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                padding: 6,
                borderRadius: 'var(--radius-md)',
                border: `1.5px solid ${isSelected ? 'var(--accent-purple)' : 'var(--border-subtle)'}`,
                background: 'var(--bg-card-inner)',
                textAlign: 'left'
              }}
            >
              <div
                style={{
                  width: '100%',
                  height: 68,
                  borderRadius: 'var(--radius-xs)',
                  backgroundColor: 'var(--bg-app)',
                  backgroundImage: bg.svgDataUri ? `url("${bg.svgDataUri}")` : 'none',
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                {!bg.svgDataUri && <Image size={18} color="var(--text-muted)" />}
                {isSelected && (
                  <span
                    style={{
                      position: 'absolute',
                      top: 4,
                      right: 4,
                      width: 18,
                      height: 18,
                      borderRadius: 4,
                      background: 'var(--accent-purple)',
                      color: 'var(--text-on-accent)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <Check size={12} strokeWidth={3} />
                  </span>
                )}
              </div>
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>{bg.name}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{bg.category}</div>
              </div>
            </button>
          )
        })}
      </div>

      {/* Imported Personal Backgrounds */}
      {customBgs.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontSize: 'var(--text-label)', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Your Personal Images
          </span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(136px, 1fr))', gap: 10 }}>
            {customBgs.map(bg => {
              const isSelected = prefs.mode === 'custom' && prefs.customId === String(bg.id)
              const dataUrl = previews[bg.id] || null
              return (
                <div
                  key={bg.id}
                  style={{
                    padding: 6,
                    borderRadius: 'var(--radius-md)',
                    border: `1.5px solid ${isSelected ? 'var(--accent-purple)' : 'var(--border-subtle)'}`,
                    background: 'var(--bg-card-inner)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6
                  }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      onChangePrefs({
                        ...prefs,
                        mode: 'custom',
                        customId: String(bg.id),
                        customDataUrl: dataUrl
                      })
                    }
                    style={{
                      width: '100%',
                      height: 68,
                      border: 'none',
                      borderRadius: 'var(--radius-xs)',
                      backgroundColor: 'var(--bg-app)',
                      backgroundImage: dataUrl ? `url("${dataUrl}")` : 'none',
                      backgroundSize: 'cover',
                      backgroundPosition: 'center'
                    }}
                    aria-label={`Use ${bg.name}`}
                  />
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                    <span style={{ fontSize: 11.5, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {bg.name}
                    </span>
                    <button
                      type="button"
                      className="win-btn"
                      onClick={() => handleDeleteCustom(bg)}
                      aria-label={`Remove ${bg.name}`}
                      style={{ width: 22, height: 22, color: 'var(--status-error)' }}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Dimming, Position & Scale Adjustments */}
      {prefs.mode !== 'none' && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 12,
            padding: 12,
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-card-inner)',
            border: '1px solid var(--border-subtle)'
          }}
        >
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--text-secondary)' }}>
            <span>Background Dimming ({prefs.dimming}%)</span>
            <input
              type="range"
              min={15}
              max={88}
              value={prefs.dimming}
              onChange={e => onChangePrefs({ ...prefs, dimming: Number(e.target.value) })}
              style={{ accentColor: 'var(--accent-purple)' }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--text-secondary)' }}>
            <span>Horizontal Position ({prefs.positionX}%)</span>
            <input
              type="range"
              min={0}
              max={100}
              value={prefs.positionX}
              onChange={e => onChangePrefs({ ...prefs, positionX: Number(e.target.value) })}
              style={{ accentColor: 'var(--accent-purple)' }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--text-secondary)' }}>
            <span>Vertical Position ({prefs.positionY}%)</span>
            <input
              type="range"
              min={0}
              max={100}
              value={prefs.positionY}
              onChange={e => onChangePrefs({ ...prefs, positionY: Number(e.target.value) })}
              style={{ accentColor: 'var(--accent-purple)' }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--text-secondary)' }}>
            <span>Zoom / Scale ({prefs.scale}%)</span>
            <input
              type="range"
              min={100}
              max={150}
              value={prefs.scale}
              onChange={e => onChangePrefs({ ...prefs, scale: Number(e.target.value) })}
              style={{ accentColor: 'var(--accent-purple)' }}
            />
          </label>
        </div>
      )}

      {/* Bible Verse Backdrop Selector */}
      <div
        style={{
          padding: 12,
          borderRadius: 'var(--radius-md)',
          background: 'var(--bg-card-inner)',
          border: '1px solid var(--border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          gap: 10
        }}
      >
        <div className="setting-toggle-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <BookOpen size={15} color="var(--accent-gold)" />
            <div>
              <div className="setting-title">Display Bible verse on Home</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                Public-domain KJV and WEB scripture verses with accurate attribution
              </div>
            </div>
          </div>
          <label className="switch">
            <input
              type="checkbox"
              checked={prefs.verseEnabled}
              onChange={e => onChangePrefs({ ...prefs, verseEnabled: e.target.checked })}
            />
            <span className="slider" />
          </label>
        </div>

        {prefs.verseEnabled && (
          <>
            <SelahSelect
              value={prefs.verseId}
              onChange={val => onChangePrefs({ ...prefs, verseId: val })}
              ariaLabel="Choose Bible verse"
              options={BIBLE_VERSE_BACKDROPS.map(v => ({
                value: v.id,
                label: `${v.reference} (${v.translation})`,
                description: v.theme
              }))}
            />
            <div className="selah-bg-verse-banner">
              <div style={{ fontSize: 13.5, color: 'var(--text-primary)', lineHeight: 1.5 }}>
                &ldquo;{activeVerse.text}&rdquo;
              </div>
              <div style={{ fontSize: 12, color: 'var(--accent-gold)', fontWeight: 600 }}>
                {activeVerse.reference} ({activeVerse.translation})
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
