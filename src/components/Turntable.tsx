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

export const Turntable: React.FC<TurntableProps> = ({
  currentTrack,
  isPlaying,
  isMuted,
  onTogglePlay,
  onToggleMute,
}) => {
  const hasTrack = Boolean(currentTrack && (currentTrack.youtubeId || currentTrack.source === 'local'));
  const spinning = hasTrack && isPlaying;

  return (
    <section
      aria-label="Walnut Turntable"
      className="relative flex flex-col items-center justify-center w-full h-full py-2 select-none"
    >
      {/* Open Hinged Acrylic Dust Cover with Brushed-Steel Hinges */}
      <div
        aria-hidden="true"
        className="w-[min(540px,90vw)] h-8 rounded-t-lg border border-b-0 border-white/20 bg-gradient-to-b from-white/[0.12] to-white/[0.03] flex items-end justify-between px-10 pb-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]"
      >
        <div className="w-9 h-3 rounded-t-sm bg-gradient-to-b from-[#4c4844] via-[#2c2926] to-[#1a1816] border border-[#0e0d0c]" />
        <div className="w-9 h-3 rounded-t-sm bg-gradient-to-b from-[#4c4844] via-[#2c2926] to-[#1a1816] border border-[#0e0d0c]" />
      </div>

      {/* Walnut & Gunmetal Turntable Plinth */}
      <div className="relative w-[min(560px,94vw)] rounded-xl walnut-grain border border-[#3a2213] p-4 sm:p-5 shadow-lg">
        {/* Matte Anodized Charcoal Top Plate */}
        <div className="relative rounded-lg bg-[#161514] border border-[#2c2926] p-4 sm:p-6 flex items-center justify-center">
          {/* Machined Aluminum Platter Rim */}
          <div className="relative w-[min(430px,78vw)] h-[min(430px,78vw)] rounded-full bg-gradient-to-b from-[#171513] to-[#090807] border-[5px] border-[#3d3934] shadow-[0_14px_34px_rgba(0,0,0,0.65),inset_0_1px_1px_rgba(255,255,255,0.16)] flex items-center justify-center">
            {/* Subtle Machined Platter Chamfer */}
            <div className="relative w-[97%] h-[97%] rounded-full border border-white/[0.12] flex items-center justify-center shadow-[inset_0_2px_8px_rgba(0,0,0,0.8)]">
              {/* Keep animate-vinyl mounted whenever a track is loaded so pausing freezes the exact angle */}
              <button
                type="button"
                onClick={hasTrack ? onTogglePlay : undefined}
                disabled={!hasTrack}
                aria-label={
                  spinning
                    ? 'Pause record'
                    : hasTrack
                    ? 'Play record'
                    : 'No record loaded'
                }
                className={`relative w-[97%] h-[97%] rounded-full border border-white/[0.1] shadow-[0_6px_18px_rgba(0,0,0,0.75)] flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c85a32] ${
                  hasTrack ? 'animate-vinyl cursor-pointer' : 'cursor-default'
                }`}
                style={{
                  animationPlayState: spinning ? 'running' : 'paused',
                  backgroundImage: [
                    'repeating-radial-gradient(circle at center, rgba(255,255,255,0.036) 0px, rgba(255,255,255,0.036) 1px, transparent 1px, transparent 2.8px)',
                    'radial-gradient(circle at center, transparent 0%, transparent 45%, rgba(0,0,0,0.48) 46%, transparent 47.5%, transparent 61%, rgba(0,0,0,0.52) 62%, transparent 63.5%, transparent 77%, rgba(0,0,0,0.52) 78%, transparent 79.5%, transparent 94%, rgba(255,255,255,0.06) 96.5%, rgba(0,0,0,0.65) 100%)',
                    'radial-gradient(circle at center, #0c0b0a 0%, #151412 42%, #1d1b18 58%, #12110f 74%, #1a1816 89%, #0a0908 100%)',
                  ].join(', '),
                }}
              >
                {/* Deadwax / Run-out Groove Ring */}
                <div className="absolute w-[43%] h-[43%] rounded-full border border-white/[0.11] bg-[#0c0b0a]/75 shadow-[inset_0_1px_4px_rgba(0,0,0,0.85)] pointer-events-none" />

                {/* Center Record Label */}
                <div className="relative w-[33%] h-[33%] rounded-full bg-[#ebe2d2] border-[3px] border-[#c8bca7] overflow-hidden flex items-center justify-center shadow-[0_2px_8px_rgba(0,0,0,0.6),inset_0_1px_5px_rgba(0,0,0,0.35)]">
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
                    <div className="w-[80%] h-[80%] rounded-full border border-[#bcae96] flex flex-col items-center justify-between py-2.5 text-[7px] font-mono tracking-[0.2em] text-[#5e5447]/80 uppercase">
                      <span>33⅓ RPM</span>
                      <span>LOOPY</span>
                    </div>
                  )}
                  {/* Machined Steel Center Spindle */}
                  <div className="absolute w-4 h-4 rounded-full bg-gradient-to-br from-[#f2eee7] via-[#9e978d] to-[#3f3b36] border border-[#1a1815] shadow-[0_1px_3px_rgba(0,0,0,0.75)] flex items-center justify-center">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#191715]" />
                  </div>
                </div>
              </button>

              {/* Static Anisotropic Conic Vinyl Sheen (stays aligned with room light as grooves spin) */}
              <div
                aria-hidden="true"
                className="absolute inset-[1.5%] rounded-full pointer-events-none opacity-40 mix-blend-screen"
                style={{
                  background:
                    'conic-gradient(from 32deg at 50% 50%, transparent 0deg, rgba(255,248,236,0.22) 24deg, transparent 58deg, transparent 180deg, rgba(255,248,236,0.16) 204deg, transparent 238deg, transparent 360deg)',
                  maskImage:
                    'radial-gradient(circle at center, transparent 0%, transparent 33.5%, black 35%, black 98%, transparent 100%)',
                  WebkitMaskImage:
                    'radial-gradient(circle at center, transparent 0%, transparent 33.5%, black 35%, black 98%, transparent 100%)',
                }}
              />
            </div>
          </div>

          {/* Minimalistic Straight Tonearm */}
          <div
            aria-hidden="true"
            className="absolute right-3 sm:right-4 top-4 w-12 h-64 sm:h-72 pointer-events-none origin-[26px_22px] transition-transform duration-500 ease-out"
            style={{
              transform: spinning ? 'rotate(20deg)' : 'rotate(-4deg)',
            }}
          >
            <svg viewBox="0 0 48 260" className="w-full h-full overflow-visible">
              {/* Pivot Base */}
              <circle cx="26" cy="22" r="13" fill="#181614" stroke="#3c3834" strokeWidth="1.5" />
              <circle cx="26" cy="22" r="4.5" fill="#736d66" />
              {/* Minimal Counterweight */}
              <rect x="20" y="3" width="12" height="8" rx="1.5" fill="#2f2c28" stroke="#524d47" strokeWidth="1" />
              {/* Straight Brushed-Aluminum Tube */}
              <line
                x1="26"
                y1="26"
                x2="26"
                y2="206"
                stroke="#c7c1b7"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              {/* Sleek Minimal Headshell */}
              <g transform="translate(21.5, 202) rotate(20)">
                <rect x="0" y="0" width="8" height="22" rx="1.5" fill="#1b1917" stroke="#57524c" strokeWidth="1" />
                <circle cx="4" cy="18.5" r="1.3" fill={spinning ? '#e86b3a' : '#6e6860'} />
              </g>
            </svg>
          </div>
        </div>

        {/* Front Walnut Lip with Dark Charcoal Mesh Speaker Grille & Mute Knob */}
        <div className="mt-3 flex items-center justify-between gap-4 px-1">
          <div className="cane-grille flex-1 h-5 rounded-sm border border-[#0b0a09] shadow-[inset_0_2px_5px_rgba(0,0,0,0.85)]" />
          <button
            type="button"
            onClick={onToggleMute}
            title={isMuted ? 'Unmute' : 'Mute'}
            aria-label={isMuted ? 'Unmute' : 'Mute'}
            aria-pressed={isMuted}
            className="w-6 h-6 rounded-full bg-gradient-to-br from-[#4f4b46] to-[#171513] border-2 border-[#0c0b0a] shadow flex items-center justify-center shrink-0 cursor-pointer hover:brightness-110 transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c85a32]"
            style={{ transform: isMuted ? 'rotate(-45deg)' : 'rotate(0deg)' }}
          >
            <span
              className={`w-0.5 h-2.5 rounded-full -translate-y-0.5 transition-colors ${
                isMuted ? 'bg-[#e86b3a]' : 'bg-[#b8b1a7]'
              }`}
            />
          </button>
        </div>
      </div>
    </section>
  );
};
