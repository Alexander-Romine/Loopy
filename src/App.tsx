/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo, useRef, lazy, Suspense } from 'react';
import { LofiTrack, LoopMode } from './types/lofi';
import { Turntable } from './components/Turntable';
import { PlaylistManager } from './components/PlaylistManager';
import { deleteAudioBlob } from './services/localAudioCache';
import { clearProgress } from './services/youtube';

const YouTubePlayer = lazy(() =>
  import('./components/YouTubePlayer').then((m) => ({ default: m.YouTubePlayer }))
);
const LocalAudioPlayer = lazy(() =>
  import('./components/LocalAudioPlayer').then((m) => ({ default: m.LocalAudioPlayer }))
);

export default function App() {
  const [tracks, setTracks] = useState<LofiTrack[]>(() => {
    try {
      const saved = localStorage.getItem('loopy_user_playlist');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // fallback
    }
    return [];
  });

  const [currentTrackIndex, setCurrentTrackIndex] = useState(() => {
    try {
      const savedId = localStorage.getItem('loopy_active_track_id');
      const savedList = localStorage.getItem('loopy_user_playlist');
      if (savedId && savedList) {
        const parsed = JSON.parse(savedList);
        if (Array.isArray(parsed)) {
          const idx = parsed.findIndex((t: LofiTrack) => t.id === savedId);
          if (idx !== -1) return idx;
        }
      }
    } catch {
      // fallback
    }
    return 0;
  });

  const [isPlaying, setIsPlaying] = useState(true);

  const [loopMode, setLoopMode] = useState<LoopMode>(() => {
    try {
      const saved = localStorage.getItem('loopy_loop_mode');
      if (saved === 'single' || saved === 'all') return saved;
    } catch {
      // fallback
    }
    return 'single';
  });

  const [volume, setVolume] = useState(85);
  const [isMuted, setIsMuted] = useState(false);
  const [seekTime, setSeekTime] = useState<number | null>(null);
  const [isTabHidden, setIsTabHidden] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );

  // Zero-rerender timecode pub-sub
  const currentTimeRef = useRef(0);
  const durationRef = useRef(0);
  const timeListenersRef = useRef(new Set<(c: number, d: number) => void>());

  const timeSubscribe = useCallback((cb: (c: number, d: number) => void) => {
    timeListenersRef.current.add(cb);
    cb(currentTimeRef.current, durationRef.current);
    return () => {
      timeListenersRef.current.delete(cb);
    };
  }, []);

  const handleTimeUpdate = useCallback((curr: number, dur: number) => {
    currentTimeRef.current = curr;
    durationRef.current = dur;
    timeListenersRef.current.forEach((cb) => cb(curr, dur));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('loopy_loop_mode', loopMode);
    } catch {
      // ignore
    }
  }, [loopMode]);

  useEffect(() => {
    try {
      localStorage.setItem('loopy_user_playlist', JSON.stringify(tracks));
    } catch {
      // ignore
    }
  }, [tracks]);

  useEffect(() => {
    const handleVisibility = () => {
      const hidden = document.hidden;
      document.body.classList.toggle('tab-inactive', hidden);
      setIsTabHidden(hidden);
    };
    handleVisibility();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const currentTrack = useMemo(() => {
    if (!tracks.length) return null;
    return tracks[currentTrackIndex] || tracks[0] || null;
  }, [tracks, currentTrackIndex]);

  useEffect(() => {
    if (currentTrack?.id) {
      try {
        localStorage.setItem('loopy_active_track_id', currentTrack.id);
      } catch {
        // ignore
      }
    }
  }, [currentTrack?.id]);

  const handleNextTrack = useCallback(() => {
    if (!tracks.length) return;
    setCurrentTrackIndex((prev) => (prev + 1) % tracks.length);
    currentTimeRef.current = 0;
  }, [tracks.length]);

  const handlePrevTrack = useCallback(() => {
    if (!tracks.length) return;
    if (currentTimeRef.current > 4) {
      setSeekTime(0);
      return;
    }
    setCurrentTrackIndex((prev) => (prev - 1 + tracks.length) % tracks.length);
    currentTimeRef.current = 0;
  }, [tracks.length]);

  const handleTrackEnded = useCallback(() => {
    if (loopMode === 'single') {
      setSeekTime(0);
      setIsPlaying(true);
    } else {
      handleNextTrack();
    }
  }, [loopMode, handleNextTrack]);

  const handleToggleLoop = useCallback(() => {
    setLoopMode((prev) => (prev === 'single' ? 'all' : 'single'));
  }, []);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => !prev);
  }, []);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => !prev);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (tracks.length > 0) {
          setIsPlaying((prev) => !prev);
        }
      } else if (e.code === 'KeyL') {
        e.preventDefault();
        handleToggleLoop();
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        setIsMuted((prev) => !prev);
      } else if (e.code === 'ArrowRight' && !e.shiftKey) {
        e.preventDefault();
        handleNextTrack();
      } else if (e.code === 'ArrowLeft' && !e.shiftKey) {
        e.preventDefault();
        handlePrevTrack();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNextTrack, handlePrevTrack, handleToggleLoop, tracks.length]);

  const handleAddTrack = (newTrack: LofiTrack, playImmediately: boolean) => {
    setTracks((prev) => [newTrack, ...prev]);
    if (playImmediately) {
      setCurrentTrackIndex(0);
      setIsPlaying(true);
      currentTimeRef.current = 0;
    }
  };

  const handleDeleteTrack = (id: string) => {
    const target = tracks.find((t) => t.id === id);
    if (target?.source === 'local') {
      deleteAudioBlob(id).catch(() => {});
      clearProgress(id);
    } else if (target?.youtubeId) {
      clearProgress(target.youtubeId);
    }
    setTracks((prev) => {
      const idx = prev.findIndex((t) => t.id === id);
      const updated = prev.filter((t) => t.id !== id);
      if (idx === currentTrackIndex) {
        setCurrentTrackIndex(0);
      } else if (idx < currentTrackIndex) {
        setCurrentTrackIndex((c) => Math.max(0, c - 1));
      }
      return updated;
    });
  };

  const handleSelectTrack = (track: LofiTrack) => {
    const idx = tracks.findIndex((t) => t.id === track.id);
    if (idx !== -1) {
      setCurrentTrackIndex(idx);
      currentTimeRef.current = 0;
    }
  };

  return (
    <div className="relative min-h-screen text-[#f3ecff] flex flex-col justify-between font-sans overflow-x-hidden bg-[#120b1e]">
      {/* Unmount all visual DOM & decoded images when tab is hidden to minimize background RAM */}
      {!isTabHidden && (
        <>
          <div
            className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
            aria-hidden="true"
            style={{
              backgroundColor: '#120b1e',
              backgroundImage:
                'radial-gradient(rgba(216, 180, 254, 0.06) 1px, transparent 1px)',
              backgroundSize: '22px 22px',
            }}
          >
            {/* Subtle drafting crosshairs */}
            <div className="absolute inset-x-0 top-1/2 h-px bg-purple-200/[0.04]" />
            <div className="hidden lg:block absolute inset-y-0 left-[54%] w-px bg-purple-200/[0.04]" />

            {/* Left concentric vinyl / acoustic rings */}
            <div className="absolute -left-36 top-1/2 -translate-y-1/2 w-[720px] h-[720px] rounded-full border border-purple-200/[0.045]" />
            <div className="absolute -left-20 top-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full border border-dashed border-purple-200/[0.05]" />
            <div className="absolute -left-4 top-1/2 -translate-y-1/2 w-[400px] h-[400px] rounded-full border border-[#a855f7]/[0.12]" />

            {/* Right subtle counter-arcs */}
            <div className="hidden md:block absolute -right-28 -bottom-28 w-[420px] h-[420px] rounded-full border border-purple-200/[0.04]" />
            <div className="hidden md:block absolute -right-14 -bottom-14 w-[280px] h-[280px] rounded-full border border-dashed border-[#a855f7]/[0.10]" />

            {/* Minimalist studio hairline frame & corner registration marks */}
            <div className="hidden sm:block absolute inset-5 border border-purple-200/[0.055] rounded-2xl">
              <span className="absolute -top-px -left-px w-5 h-5 border-t-2 border-l-2 border-[#a855f7]/55 rounded-tl-2xl" />
              <span className="absolute -top-px -right-px w-5 h-5 border-t-2 border-r-2 border-[#a855f7]/55 rounded-tr-2xl" />
              <span className="absolute -bottom-px -left-px w-5 h-5 border-b-2 border-l-2 border-[#a855f7]/55 rounded-bl-2xl" />
              <span className="absolute -bottom-px -right-px w-5 h-5 border-b-2 border-r-2 border-[#a855f7]/55 rounded-br-2xl" />
              <span className="absolute top-3 left-6 font-mono text-[9px] tracking-[0.26em] text-purple-200/25 uppercase">
                33⅓ RPM · STEREO
              </span>
              <span className="absolute bottom-3 right-6 font-mono text-[9px] tracking-[0.26em] text-purple-200/25 uppercase">
                ANALOG DECK
              </span>
            </div>
          </div>

          <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-10">
            <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 flex flex-col items-center justify-center">
                <Turntable
                  currentTrack={currentTrack}
                  isPlaying={isPlaying}
                  isMuted={isMuted}
                  onTogglePlay={handleTogglePlay}
                  onToggleMute={handleToggleMute}
                />
              </div>

              <div className="lg:col-span-5">
                <PlaylistManager
                  tracks={tracks}
                  currentTrack={currentTrack}
                  isPlaying={isPlaying}
                  loopMode={loopMode}
                  volume={volume}
                  isMuted={isMuted}
                  timeSubscribe={timeSubscribe}
                  onTogglePlay={() => setIsPlaying((prev) => !prev)}
                  onPrevTrack={handlePrevTrack}
                  onNextTrack={handleNextTrack}
                  onToggleLoop={handleToggleLoop}
                  onVolumeChange={setVolume}
                  onToggleMute={() => setIsMuted((prev) => !prev)}
                  onSeek={(target) => setSeekTime(target)}
                  onSelectTrack={handleSelectTrack}
                  onDeleteTrack={handleDeleteTrack}
                  onAddTrack={handleAddTrack}
                />
              </div>
            </div>
          </main>
        </>
      )}

      {/* Mount only the active audio engine: local <audio> (~40-70MB) or YouTube iframe */}
      <Suspense fallback={null}>
        {currentTrack?.source === 'local' ? (
          <LocalAudioPlayer
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            loopMode={loopMode}
            volume={volume}
            isMuted={isMuted}
            onTrackEnded={handleTrackEnded}
            onPlayStateChange={setIsPlaying}
            onTimeUpdate={handleTimeUpdate}
            seekTime={seekTime}
            onSeekHandled={() => setSeekTime(null)}
          />
        ) : (
          <YouTubePlayer
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            loopMode={loopMode}
            volume={volume}
            isMuted={isMuted}
            onTrackEnded={handleTrackEnded}
            onPlayStateChange={setIsPlaying}
            onTimeUpdate={handleTimeUpdate}
            seekTime={seekTime}
            onSeekHandled={() => setSeekTime(null)}
          />
        )}
      </Suspense>
    </div>
  );
}
