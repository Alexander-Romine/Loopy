import React from 'react';
import { getYouTubeThumbnail } from '../services/youtube';
import { LofiTrack } from '../types/lofi';

interface TurntableProps {
  currentTrack: LofiTrack | null;
  isPlaying: boolean;
  isMuted: boolean;
  onTogglePlay: () => void;
  onToggleMute: () => void;
}

export const Turntable: React.FC<TurntableProps> = React.memo(({
  currentTrack,
  isPlaying,
  isMuted,
  onTogglePlay,
  onToggleMute,
}) => {
  const hasTrack = Boolean(
    currentTrack && (currentTrack.youtubeId || currentTrack.source === 'local')
  );
  const active = hasTrack && isPlaying;

  return (
    <section
      aria-label="Minimal Turntable"
      className="relative flex flex-col items-center justify-center w-full h-full py-2 select-none"
    >
      {/* Anodized Dark-Violet Plinth */}
      <div className="relative w-[min(560px,94vw)] lg:h-[544px] rounded-xl walnut-grain border border-white/10 p-4 sm:p-5 shadow-md flex flex-col justify-between">
        {/* Matte Very Dark Purple Top Plate */}
        <div className="relative flex-1 rounded-lg bg-[#140d21] border border-white/[0.06] p-4 sm:p-5 flex items-center justify-center">
          {/* Static Minimalist Vinyl Platter (zero GPU animation overhead) */}
          <button
            type="button"
            onClick={hasTrack ? onTogglePlay : undefined}
            disabled={!hasTrack}
            aria-label={
              active
                ? 'Pause record'
                : hasTrack
                ? 'Play record'
                : 'No record loaded'
            }
            className={`relative w-[min(416px,76vw)] aspect-square rounded-full border-[4px] border-[#2d2144] flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#a855f7] ${
              hasTrack ? 'cursor-pointer' : 'cursor-default'
            }`}
            style={{
              background:
                'radial-gradient(circle at center, #0c0714 0%, #120b1f 46%, #181029 68%, #10091c 86%, #090510 100%)',
            }}
          >
            {/* Subtle Static Groove Rings */}
            <div className="absolute w-[82%] h-[82%] rounded-full border border-purple-200/[0.06] pointer-events-none" />
            <div className="absolute w-[62%] h-[62%] rounded-full border border-purple-200/[0.06] pointer-events-none" />
            <div className="absolute w-[43%] h-[43%] rounded-full border border-purple-200/[0.09] bg-[#0c0714]/75 pointer-events-none" />

            {/* Center Record Label (spins when playing, freezes angle on pause) */}
            <div
              className={`relative w-[33%] h-[33%] rounded-full bg-[#e9e1d3] border-2 border-[#c8bca7] overflow-hidden flex items-center justify-center ${
                hasTrack ? 'animate-vinyl' : ''
              }`}
              style={{
                animationPlayState: active ? 'running' : 'paused',
              }}
            >
              {hasTrack && currentTrack && currentTrack.youtubeId ? (
                <img
                  src={getYouTubeThumbnail(currentTrack.youtubeId)}
                  alt={currentTrack.title}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-[78%] h-[78%] rounded-full border border-[#bfb29d]" />
              )}
              {/* Center Spindle */}
              <div className="absolute w-3.5 h-3.5 rounded-full bg-[#aba499] border border-[#1a1815] flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-[#191715]" />
              </div>
            </div>
          </button>

          {/* Minimalist Tonearm */}
          <div
            aria-hidden="true"
            className="absolute right-3 sm:right-4 top-4 w-11 h-60 pointer-events-none"
          >
            <svg viewBox="0 0 44 240" className="w-full h-full overflow-visible">
              {/* Stationary Circular Pivot Base */}
              <circle cx="24" cy="20" r="11" fill="#140d21" stroke="#362750" strokeWidth="1.5" />
              {/* Rotating Arm Assembly pivoted at exact circle center (24, 20) */}
              <g
                style={{
                  transform: active ? 'rotate(18deg)' : 'rotate(-4deg)',
                  transformOrigin: '24px 20px',
                  transition: 'transform 300ms ease-out',
                }}
              >
                <line
                  x1="24"
                  y1="20"
                  x2="24"
                  y2="192"
                  stroke="#c7c1b7"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <circle cx="24" cy="20" r="3.5" fill="#736d66" />
                <g transform="translate(20, 188) rotate(18)">
                  <rect x="0" y="0" width="7.5" height="20" rx="1.5" fill="#1b1917" stroke="#57524c" strokeWidth="1" />
                  <circle cx="3.75" cy="16.5" r="1.3" fill={active ? '#a855f7' : '#6e6860'} />
                </g>
              </g>
            </svg>
          </div>
        </div>

        {/* Minimal Bottom Strip */}
        <div className="mt-2.5 flex items-center justify-between gap-3 px-1">
          <div className="cane-grille flex-1 h-4 rounded-sm border border-white/[0.08]" />
          <button
            type="button"
            onClick={onToggleMute}
            title={isMuted ? 'Unmute' : 'Mute'}
            aria-label={isMuted ? 'Unmute' : 'Mute'}
            aria-pressed={isMuted}
            className="w-5 h-5 rounded-full bg-[#241938] border border-white/15 flex items-center justify-center shrink-0 cursor-pointer hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#a855f7]"
          >
            <span
              className={`w-1.5 h-1.5 rounded-full transition-colors ${
                isMuted ? 'bg-[#a855f7]' : 'bg-[#b8b1a7]'
              }`}
            />
          </button>
        </div>
      </div>
    </section>
  );
});
