import React, { useEffect, useRef, useState } from 'react';
import { LofiTrack, LoopMode } from '../types/lofi';
import { getAudioBlob, getAudioCacheKey } from '../services/localAudioCache';
import { getSavedProgress, saveProgress, clearProgress } from '../services/youtube';

interface LocalAudioPlayerProps {
  currentTrack: LofiTrack | null;
  isPlaying: boolean;
  loopMode: LoopMode;
  volume: number;
  isMuted: boolean;
  onTrackEnded: () => void;
  onPlayStateChange: (isPlaying: boolean) => void;
  onTimeUpdate: (currentTime: number, duration: number) => void;
  seekTime: number | null;
  onSeekHandled: () => void;
  onCacheMiss?: (trackId: string) => void;
}

export const LocalAudioPlayer: React.FC<LocalAudioPlayerProps> = ({
  currentTrack,
  isPlaying,
  loopMode,
  volume,
  isMuted,
  onTrackEnded,
  onPlayStateChange,
  onTimeUpdate,
  seekTime,
  onSeekHandled,
  onCacheMiss,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const lastSecondRef = useRef<number>(-1);
  const isPlayingRef = useRef(isPlaying);
  const loopModeRef = useRef(loopMode);
  const onTrackEndedRef = useRef(onTrackEnded);
  const onPlayStateChangeRef = useRef(onPlayStateChange);
  const onTimeUpdateRef = useRef(onTimeUpdate);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    loopModeRef.current = loopMode;
  }, [loopMode]);

  useEffect(() => {
    onTrackEndedRef.current = onTrackEnded;
    onPlayStateChangeRef.current = onPlayStateChange;
    onTimeUpdateRef.current = onTimeUpdate;
  }, [onTrackEnded, onPlayStateChange, onTimeUpdate]);

  // Load cached Blob from IndexedDB for the active track only
  useEffect(() => {
    if (!currentTrack || (currentTrack.source !== 'local' && !currentTrack.cached)) {
      setObjectUrl(null);
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;
    lastSecondRef.current = -1;

    getAudioBlob(getAudioCacheKey(currentTrack))
      .then((blob) => {
        if (cancelled) return;
        if (!blob) {
          setObjectUrl(null);
          onCacheMiss?.(currentTrack.id);
          return;
        }
        createdUrl = URL.createObjectURL(blob);
        setObjectUrl(createdUrl);
      })
      .catch(() => {
        if (!cancelled) {
          setObjectUrl(null);
          onCacheMiss?.(currentTrack.id);
        }
      });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [currentTrack?.id, currentTrack?.source, currentTrack?.cached, currentTrack?.youtubeId, onCacheMiss]);

  // Sync play/pause & resume position once audio URL is ready
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !objectUrl || !currentTrack) return;

    const handleLoadedMetadata = () => {
      const saved = getSavedProgress(currentTrack.id);
      if (saved > 3 && saved < (audio.duration || Infinity)) {
        audio.currentTime = saved;
      }
      audio.volume = volume / 100;
      audio.muted = isMuted;
      if (isPlayingRef.current) {
        audio.play().catch(() => {});
      }
    };

    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    return () => audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
  }, [objectUrl, currentTrack?.id]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !objectUrl) return;
    if (isPlaying) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [isPlaying, objectUrl]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = Math.max(0, Math.min(1, volume / 100));
    audio.muted = isMuted;
  }, [volume, isMuted]);

  useEffect(() => {
    const audio = audioRef.current;
    if (seekTime !== null && audio) {
      audio.currentTime = seekTime;
      if (currentTrack) {
        saveProgress(currentTrack.id, seekTime);
      }
      onSeekHandled();
    }
  }, [seekTime, currentTrack?.id, onSeekHandled]);

  if (!currentTrack || currentTrack.source !== 'local' || !objectUrl) {
    return null;
  }

  return (
    <audio
      ref={audioRef}
      src={objectUrl}
      preload="metadata"
      onPlay={() => onPlayStateChangeRef.current(true)}
      onPause={() => onPlayStateChangeRef.current(false)}
      onTimeUpdate={(e) => {
        const audio = e.currentTarget;
        const curr = audio.currentTime || 0;
        const dur = audio.duration || 0;
        const rounded = Math.floor(curr);
        if (rounded !== lastSecondRef.current) {
          lastSecondRef.current = rounded;
          onTimeUpdateRef.current(curr, dur);
          if (rounded > 2 && rounded % 5 === 0) {
            saveProgress(currentTrack.id, rounded);
          }
        }
      }}
      onEnded={() => {
        clearProgress(currentTrack.id);
        if (loopModeRef.current === 'single' && audioRef.current) {
          audioRef.current.currentTime = 0;
          audioRef.current.play().catch(() => {});
        } else {
          onTrackEndedRef.current();
        }
      }}
    />
  );
};
