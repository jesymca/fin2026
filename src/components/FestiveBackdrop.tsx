import type { CSSProperties } from 'react';
import { THEME_META } from '@/lib/constants';
import type { BoardTheme } from '@/lib/types';

interface FestiveBackdropProps {
  theme?: BoardTheme;
  variant?: 'default' | 'cafe';
}

interface StarParticle {
  id: number;
  left: string;
  top: string;
  size: number;
  duration: string;
  delay: string;
  isWarm: boolean;
}

interface SnowParticle {
  id: number;
  left: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
}

const STARS: StarParticle[] = Array.from({ length: 34 }, (_, idx) => {
  const leftVal = ((idx * 37 + 13) % 94) + 3;
  const topVal = ((idx * 53 + 7) % 86) + 4;
  return {
    id: idx,
    left: `${leftVal}%`,
    top: `${topVal}%`,
    size: (idx % 3) + 2,
    duration: `${(3.2 + (idx % 5) * 0.7).toFixed(1)}s`,
    delay: `${((idx % 7) * 0.55).toFixed(2)}s`,
    isWarm: idx % 3 !== 0,
  };
});

const SNOWFLAKES: SnowParticle[] = Array.from({ length: 16 }, (_, idx) => {
  const leftVal = ((idx * 43 + 11) % 92) + 4;
  return {
    id: idx,
    left: `${leftVal}%`,
    size: idx % 2 === 0 ? 4 : 3,
    duration: `${(13 + (idx % 5) * 3).toFixed(0)}s`,
    delay: `-${((idx * 2.1) % 14).toFixed(1)}s`,
    opacity: 0.25 + (idx % 4) * 0.12,
  };
});

const GARLAND_BULBS = [
  { x: 56, y: 27, color: '#fbbf24' },
  { x: 148, y: 40, color: '#fb7185' },
  { x: 248, y: 31, color: '#34d399' },
  { x: 356, y: 26, color: '#fde68a' },
  { x: 468, y: 41, color: '#fb923c' },
  { x: 582, y: 30, color: '#fbbf24' },
  { x: 694, y: 28, color: '#fb7185' },
  { x: 806, y: 41, color: '#34d399' },
  { x: 920, y: 30, color: '#fde68a' },
  { x: 1030, y: 27, color: '#fbbf24' },
  { x: 1138, y: 39, color: '#fb923c' },
];

export function FestiveBackdrop({
  theme = 'gold-night',
  variant = 'default',
}: FestiveBackdropProps) {
  const meta = THEME_META[theme] ?? THEME_META['gold-night'];
  const isLight = meta.isLight;

  const glowPrimary = isLight
    ? 'bg-amber-300/25'
    : theme === 'midnight-blue'
      ? 'bg-sky-400/12'
      : theme === 'warm-spark'
        ? 'bg-orange-400/16'
        : 'bg-amber-400/14';

  const glowSecondary = isLight
    ? 'bg-rose-200/30'
    : theme === 'midnight-blue'
      ? 'bg-indigo-400/14'
      : theme === 'warm-spark'
        ? 'bg-rose-500/15'
        : 'bg-emerald-500/10';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Atmospheric ambient glows */}
      <div
        className={`absolute -top-28 left-1/2 h-80 w-[34rem] -translate-x-1/2 rounded-full blur-3xl transition-colors duration-500 ${glowPrimary}`}
      />
      <div
        className={`absolute bottom-[-7rem] right-[-4rem] h-72 w-72 rounded-full blur-3xl transition-colors duration-500 ${glowSecondary}`}
      />
      {variant === 'cafe' ? (
        <div
          className={`absolute top-1/3 left-[-5rem] h-64 w-64 rounded-full blur-3xl ${
            isLight ? 'bg-amber-200/35' : 'bg-amber-500/10'
          }`}
        />
      ) : null}

      {/* Top delicate holiday light garland */}
      <svg
        viewBox="0 0 1200 64"
        preserveAspectRatio="none"
        className="absolute top-0 left-0 h-14 w-full opacity-85 sm:h-16"
      >
        <path
          d="M-10,10 Q150,52 300,20 T600,22 T900,20 T1210,14"
          fill="none"
          stroke={isLight ? 'rgba(180, 83, 9, 0.25)' : 'rgba(253, 230, 138, 0.22)'}
          strokeWidth="1.5"
        />
        {GARLAND_BULBS.map((bulb, idx) => (
          <g
            key={bulb.x}
            className="animate-festive-bulb"
            style={
              {
                '--bulb-duration': `${(2.8 + (idx % 4) * 0.65).toFixed(1)}s`,
                '--bulb-delay': `${(idx * 0.28).toFixed(2)}s`,
              } as CSSProperties
            }
          >
            <circle
              cx={bulb.x}
              cy={bulb.y}
              r="7.5"
              fill={bulb.color}
              opacity={isLight ? '0.18' : '0.24'}
            />
            <circle cx={bulb.x} cy={bulb.y} r="3" fill={bulb.color} />
          </g>
        ))}
      </svg>

      {/* Deterministic twinkling stars */}
      {STARS.map((star) => (
        <span
          key={star.id}
          className="animate-festive-twinkle absolute rounded-full"
          style={
            {
              left: star.left,
              top: star.top,
              width: `${star.size}px`,
              height: `${star.size}px`,
              backgroundColor: isLight
                ? star.isWarm
                  ? 'rgba(180, 83, 9, 0.26)'
                  : 'rgba(120, 113, 108, 0.18)'
                : star.isWarm
                  ? 'rgba(253, 224, 71, 0.72)'
                  : 'rgba(226, 232, 240, 0.55)',
              boxShadow: isLight
                ? 'none'
                : star.isWarm
                  ? '0 0 8px rgba(251, 191, 36, 0.45)'
                  : '0 0 6px rgba(255, 255, 255, 0.35)',
              '--twinkle-duration': star.duration,
              '--twinkle-delay': star.delay,
            } as CSSProperties
          }
        />
      ))}

      {/* Gentle drifting golden sparkles / winter snow */}
      {SNOWFLAKES.map((flake) => (
        <span
          key={flake.id}
          className="animate-festive-snow absolute top-0 rounded-full"
          style={
            {
              left: flake.left,
              width: `${flake.size}px`,
              height: `${flake.size}px`,
              opacity: flake.opacity,
              backgroundColor: isLight
                ? 'rgba(180, 83, 9, 0.28)'
                : flake.id % 2 === 0
                  ? 'rgba(253, 230, 138, 0.75)'
                  : 'rgba(255, 255, 255, 0.65)',
              '--snow-duration': flake.duration,
              '--snow-delay': flake.delay,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
