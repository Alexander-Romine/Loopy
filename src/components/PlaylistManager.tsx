import React, { useState, useRef, useEffect } from 'react';
import { LofiTrack, LoopMode, ThemeId } from '../types/lofi';
import { extractYouTubeId, getYouTubeThumbnail } from '../services/youtube';
import { saveAudioBlob } from '../services/localAudioCache';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat,
  Repeat1,
  Volume2,
  VolumeX,
  Volume1,
  Trash2,
  Plus,
  ExternalLink,
  AlertCircle,
  Disc3,
  Upload,
} from 'lucide-react';

export const THEME_OPTIONS: {
  id: ThemeId;
  label: string;
  bgGradient: string;
  accent: string;
  panelBg: string;
  swatch: string;
}[] = [
  {
    id: 'cafe',
    label: 'Warm Espresso',
    bgGradient:
      'radial-gradient(ellipse 80% 65% at 18% 20%, rgba(200, 90, 50, 0.22) 0%, transparent 65%), radial-gradient(ellipse 70% 60% at 85% 82%, rgba(232, 168, 108, 0.11) 0%, transparent 60%), linear-gradient(160deg, #17100b 0%, #0f0a07 55%, #140d09 100%)',
    accent: '#e86b3a',
    panelBg: 'rgba(22, 16, 12, 0.78)',
    swatch: '#c85a32',
  },
  {
    id: 'galaxy',
    label: 'Midnight Indigo',
    bgGradient:
      'radial-gradient(ellipse 80% 65% at 20% 18%, rgba(91, 141, 239, 0.20) 0%, transparent 65%), radial-gradient(ellipse 70% 60% at 82% 84%, rgba(124, 92, 214, 0.12) 0%, transparent 60%), linear-gradient(160deg, #0b101d 0%, #070a12 55%, #0c0e1a 100%)',
    accent: '#5b8def',
    panelBg: 'rgba(10, 14, 24, 0.78)',
    swatch: '#5b8def',
  },
  {
    id: 'jungle',
    label: 'Forest Moss',
    bgGradient:
      'radial-gradient(ellipse 80% 65% at 18% 20%, rgba(61, 163, 104, 0.20) 0%, transparent 65%), radial-gradient(ellipse 70% 60% at 84% 82%, rgba(110, 178, 130, 0.10) 0%, transparent 60%), linear-gradient(160deg, #0b1610 0%, #070f0a 55%, #0a140e 100%)',
    accent: '#3da368',
    panelBg: 'rgba(11, 22, 15, 0.78)',
    swatch: '#3da368',
  },
];

interface ConsolePanelProps {
  tracks: LofiTrack[];
  currentTrack: LofiTrack | null;
  isPlaying: boolean;
  loopMode: LoopMode;
  volume: number;
  isMuted: boolean;
  theme: ThemeId;
  timeSubscribe: (cb: (current: number, duration: number) => void) => () => void;
  onChangeTheme: (theme: ThemeId) => void;
  onTogglePlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onToggleLoop: () => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onSeek: (seconds: number) => void;
  onSelectTrack: (track: LofiTrack) => void;
  onDeleteTrack: (id: string) => void;
  onAddTrack: (track: LofiTrack, playImmediately: boolean) => void;
}

const formatTime = (secs: number) => {
  if (isNaN(secs) || secs < 0) return '00:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

export const PlaylistManager: React.FC<ConsolePanelProps> = ({
  tracks,
  currentTrack,
  isPlaying,
  loopMode,
  volume,
  isMuted,
  theme,
  timeSubscribe,
  onChangeTheme,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  onToggleLoop,
  onVolumeChange,
  onToggleMute,
  onSeek,
  onSelectTrack,
  onDeleteTrack,
  onAddTrack,
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const progressFillRef = useRef<HTMLDivElement>(null);
  const timeTextRef = useRef<HTMLDivElement>(null);
  const durationRef = useRef<number>(0);

  const hasTrack = Boolean(currentTrack && (currentTrack.youtubeId || currentTrack.source === 'local'));
  const activeTheme = THEME_OPTIONS.find((t) => t.id === theme) || THEME_OPTIONS[0];

  // Direct DOM updates for timecode & progress bar (zero React re-renders during playback)
  useEffect(() => {
    if (!hasTrack) {
      durationRef.current = 0;
      if (progressFillRef.current) progressFillRef.current.style.width = '0%';
      if (timeTextRef.current) timeTextRef.current.textContent = '00:00 / --:--';
      return;
    }

    return timeSubscribe((current, dur) => {
      durationRef.current = dur;
      const pct = dur > 0 ? Math.min(100, Math.max(0, (current / dur) * 100)) : 0;
      if (progressFillRef.current) {
        progressFillRef.current.style.width = `${pct}%`;
      }
      if (timeTextRef.current) {
        timeTextRef.current.textContent = `${formatTime(current)} / ${dur > 0 ? formatTime(dur) : '--:--'}`;
      }
    });
  }, [hasTrack, timeSubscribe]);

  const handleProgressBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const dur = durationRef.current;
    if (!hasTrack || !dur || dur <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const percent = Math.max(0, Math.min(1, clickX / rect.width));
    onSeek(percent * dur);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;

    const id = extractYouTubeId(urlInput);
    if (!id) {
      setError('Please paste a valid YouTube link.');
      return;
    }

    const newTrack: LofiTrack = {
      id: `track-${Date.now()}`,
      youtubeId: id,
      source: 'youtube',
      title: 'YouTube Track',
      artist: 'Vinyl Press',
      addedAt: Date.now(),
    };

    onAddTrack(newTrack, true);
    setUrlInput('');
    setError(null);
  };

  const handleLocalFiles = async (files: FileList | null) => {
    if (!files || !files.length) return;
    setError(null);
    const list = Array.from(files).filter((f) => f.type.startsWith('audio/') || /\.(mp3|wav|flac|m4a|ogg|aac|webm)$/i.test(f.name));
    if (!list.length) {
      setError('Select an audio file (MP3, WAV, FLAC, M4A, OGG).');
      return;
    }

    for (let i = 0; i < list.length; i++) {
      const file = list[i];
      const id = `local-${Date.now()}-${i}`;
      try {
        await saveAudioBlob(id, file);
        onAddTrack(
          {
            id,
            youtubeId: '',
            source: 'local',
            title: file.name.replace(/\.[^/.]+$/, ''),
            artist: 'Cached Audio',
            addedAt: Date.now(),
          },
          i === 0
        );
      } catch {
        setError('Could not cache audio file locally.');
      }
    }
  };

  return (
    <aside
      aria-label="Listening Station Console"
      style={{ backgroundColor: activeTheme.panelBg }}
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragging) setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        handleLocalFiles(e.dataTransfer.files);
      }}
      className={`relative flex flex-col rounded-2xl border text-[#f7f2ea] p-5 sm:p-6 h-full min-h-[540px] shadow-lg transition-colors ${
        isDragging ? 'border-white/60' : 'border-white/20'
      }`}
    >
      {/* 1. Station Header + 3 Discrete Theme Dots */}
      <div className="flex items-center justify-between border-b border-white/15 pb-3 mb-4">
        <h1 className="font-[var(--font-display)] text-lg font-extrabold tracking-tight text-white leading-none">
          LOOPY
        </h1>
        <div className="flex items-center gap-2" role="group" aria-label="Room themes">
          {THEME_OPTIONS.map((opt) => {
            const selected = opt.id === theme;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeTheme(opt.id)}
                title={opt.label}
                aria-label={opt.label}
                aria-pressed={selected}
                style={{ backgroundColor: opt.swatch }}
                className={`w-3 h-3 rounded-full transition-opacity ${
                  selected
                    ? 'ring-1 ring-white/85 ring-offset-2 ring-offset-[#1a120d] opacity-100'
                    : 'opacity-55 hover:opacity-90'
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* 2. Now Playing & Frosted Transport */}
      <div className="rounded-xl bg-white/[0.08] border border-white/15 p-3.5 mb-4 space-y-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-[var(--font-display)] text-sm font-bold text-white truncate min-w-0">
            {currentTrack?.title || 'Ready'}
          </h2>
          <div
            ref={timeTextRef}
            className="font-mono text-[11px] text-white/75 tabular-nums shrink-0"
          >
            00:00 / --:--
          </div>
        </div>

        {/* Scrub Bar */}
        <div
          onClick={handleProgressBarClick}
          role="slider"
          aria-label="Track progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={0}
          className={`relative w-full h-2 bg-black/30 border border-white/10 rounded-full ${
            hasTrack ? 'cursor-pointer' : 'opacity-45 cursor-not-allowed'
          }`}
        >
          <div
            ref={progressFillRef}
            className="h-full rounded-full relative"
            style={{ width: '0%', backgroundColor: activeTheme.accent }}
          >
            {hasTrack && (
              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full shadow" />
            )}
          </div>
        </div>

        {/* Transport & Volume */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onPrevTrack}
              disabled={!hasTrack}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white disabled:opacity-35 disabled:pointer-events-none transition-colors"
              title="Previous record"
              aria-label="Previous record"
            >
              <SkipBack className="w-3.5 h-3.5 fill-current" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              disabled={!hasTrack}
              style={{ backgroundColor: activeTheme.accent }}
              className="p-2 rounded-lg hover:brightness-110 disabled:opacity-35 disabled:pointer-events-none text-white flex items-center justify-center transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]"
              title={isPlaying ? 'Pause' : 'Play'}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying && hasTrack ? (
                <Pause className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
            </button>

            <button
              type="button"
              onClick={onNextTrack}
              disabled={!hasTrack}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white disabled:opacity-35 disabled:pointer-events-none transition-colors"
              title="Next record"
              aria-label="Next record"
            >
              <SkipForward className="w-3.5 h-3.5 fill-current" />
            </button>

            <button
              type="button"
              onClick={onToggleLoop}
              className={`p-2 rounded-lg border transition-colors ${
                loopMode === 'single'
                  ? 'bg-white/20 text-white border-white/35'
                  : 'bg-white/10 text-white/70 border-white/15 hover:text-white'
              }`}
              title={loopMode === 'single' ? 'Loop: Single Track' : 'Loop: All Tracks'}
              aria-label="Toggle loop mode"
            >
              {loopMode === 'single' ? (
                <Repeat1 className="w-3.5 h-3.5" />
              ) : (
                <Repeat className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2 bg-black/25 border border-white/15 rounded-lg px-2.5 py-1.5">
            <button
              type="button"
              onClick={onToggleMute}
              className="text-white/70 hover:text-white transition-colors"
              title={isMuted ? 'Unmute' : 'Mute'}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-3.5 h-3.5 text-rose-400" />
              ) : volume < 50 ? (
                <Volume1 className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
            </button>
            <input
              type="range"
              min="0"
              max="100"
              value={isMuted ? 0 : volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              aria-label="Volume"
              style={{ accentColor: activeTheme.accent }}
              className="w-20 h-1.5 bg-white/20 rounded-full appearance-none cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* 3. Add Track */}
      <div className="mb-4">
        <form onSubmit={handleAddSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={urlInput}
            onChange={(e) => {
              setUrlInput(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Paste YouTube link..."
            className="flex-1 px-3 py-2 bg-black/25 border border-white/15 rounded-lg text-xs font-mono text-white placeholder-white/45 focus:outline-none focus:border-white/40 transition-colors"
          />

          <button
            type="submit"
            className="flex items-center justify-center w-9 h-9 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-white transition-colors shrink-0"
            title="Add & play track"
            aria-label="Add and play track"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            multiple
            className="hidden"
            onChange={(e) => {
              handleLocalFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white/80 hover:text-white transition-colors shrink-0"
            title="Cache local audio file"
            aria-label="Cache local audio file"
          >
            <Upload className="w-4 h-4" />
          </button>
        </form>

        {error && (
          <div className="flex items-center gap-1.5 text-[11px] text-rose-300 mt-1.5 font-mono">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* 4. Track List */}
      <div className="space-y-2 overflow-y-auto flex-1 pr-1 max-h-[320px]">
        {tracks.length === 0 ? (
          <div className="py-14 px-4 flex items-center justify-center bg-black/20 rounded-xl border border-dashed border-white/15">
            <Disc3 className="w-6 h-6 text-white/35" />
          </div>
        ) : (
          tracks.map((track) => {
            const isCurrent = track.id === currentTrack?.id;

            return (
              <div
                key={track.id}
                className={`group flex items-center gap-2.5 p-2 rounded-xl border transition-colors ${
                  isCurrent
                    ? 'bg-white/15 border-white/35'
                    : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/10'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectTrack(track)}
                  className="relative w-10 h-10 rounded-lg overflow-hidden shrink-0 cursor-pointer bg-black/40 border border-white/10 flex items-center justify-center"
                  aria-label={`Play ${track.title}`}
                >
                  {track.source === 'local' || !track.youtubeId ? (
                    <Disc3 className="w-4 h-4 text-white/65" />
                  ) : (
                    <img
                      src={getYouTubeThumbnail(track.youtubeId)}
                      alt={track.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onSelectTrack(track)}
                  className="min-w-0 flex-1 cursor-pointer text-left"
                >
                  <h3 className="text-xs font-semibold truncate text-white">
                    {track.title}
                  </h3>
                </button>

                <div className="flex items-center gap-0.5 shrink-0 opacity-75 group-hover:opacity-100">
                  {track.youtubeId && (
                    <a
                      href={`https://www.youtube.com/watch?v=${track.youtubeId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 text-white/60 hover:text-white transition-colors"
                      title="Open on YouTube"
                      aria-label="Open on YouTube"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => onDeleteTrack(track.id)}
                    className="p-1.5 text-white/60 hover:text-rose-300 transition-colors"
                    title="Remove from playlist"
                    aria-label="Remove from playlist"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
