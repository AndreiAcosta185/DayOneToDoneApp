import { Lock } from 'lucide-react';
import React from 'react';

interface HexBadgeProps {
  hours: number;
  unlocked: boolean;
  size?: number;
}

const BADGE_META: Record<
  number,
  { title: string; primary: string; secondary: string; glyph: 'sprout' | 'wave' | 'bolt' | 'flame' | 'prism' | 'crown' }
> = {
  100: {
    title: 'First Century',
    primary: '#3D9BFF',
    secondary: '#1D6FD8',
    glyph: 'wave',
  },
  200: {
    title: 'Trailblazer',
    primary: '#4CD07D',
    secondary: '#269B52',
    glyph: 'sprout',
  },
  300: {
    title: 'Halfway Spark',
    primary: '#FFD23F',
    secondary: '#E0A800',
    glyph: 'bolt',
  },
  400: {
    title: 'Momentum',
    primary: '#FF8A3D',
    secondary: '#D95D14',
    glyph: 'flame',
  },
  500: {
    title: 'Final Stretch',
    primary: '#7C6BFF',
    secondary: '#4C3DD9',
    glyph: 'prism',
  },
  600: {
    title: 'OJT Champion',
    primary: '#FF8A3D',
    secondary: '#FFD23F',
    glyph: 'crown',
  },
};

export const HexBadge: React.FC<HexBadgeProps> = ({
  hours,
  unlocked,
  size = 82,
}) => {
  const meta = BADGE_META[hours] ?? BADGE_META[100];

  return (
    <div className="flex flex-col items-center text-center gap-1.5">
      <div
        className="relative flex items-center justify-center"
        style={{ width: size, height: size }}
      >
        <svg
          viewBox="0 0 100 100"
          width={size}
          height={size}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`hexGrad-${hours}`} x1="15%" y1="10%" x2="85%" y2="90%">
              <stop offset="0%" stopColor={unlocked ? meta.primary : '#9CA3AF'} />
              <stop offset="100%" stopColor={unlocked ? meta.secondary : '#6B7280'} />
            </linearGradient>
          </defs>

          {/* Outer hexagon */}
          <polygon
            points="50,5 90,27 90,73 50,95 10,73 10,27"
            fill={unlocked ? `url(#hexGrad-${hours})` : '#CBD5E1'}
            stroke={unlocked ? '#FFFFFF' : '#94A3B8'}
            strokeWidth="4"
            strokeLinejoin="round"
            className={unlocked ? '' : 'dark:fill-slate-700 dark:stroke-slate-600'}
          />

          {/* Inner facet */}
          <polygon
            points="50,14 82,32 82,68 50,86 18,68 18,32"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.5"
            opacity={unlocked ? 0.5 : 0.2}
          />

          {/* Original badge artwork when unlocked */}
          {unlocked && meta.glyph === 'wave' && (
            <path
              d="M30 55 Q40 42 50 55 T70 55"
              stroke="#FFFFFF"
              strokeWidth="6"
              strokeLinecap="round"
            />
          )}
          {unlocked && meta.glyph === 'sprout' && (
            <>
              <path d="M50 68 V46" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" />
              <path d="M50 50 Q36 46 37 35 Q48 35 50 48 Z" fill="#FFFFFF" />
              <path d="M50 54 Q64 50 63 39 Q52 39 50 52 Z" fill="#FFFFFF" />
            </>
          )}
          {unlocked && meta.glyph === 'bolt' && (
            <polygon
              points="54,28 36,54 49,54 45,74 65,47 51,47"
              fill="#FFFFFF"
              stroke="#14183A"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          )}
          {unlocked && meta.glyph === 'flame' && (
            <path
              d="M52 28 C62 39 67 48 63 60 C60 68 52 72 45 70 C36 67 34 56 39 48 C41 53 45 54 47 50 C46 42 48 34 52 28 Z"
              fill="#FFFFFF"
            />
          )}
          {unlocked && meta.glyph === 'prism' && (
            <polygon
              points="50,27 69,50 50,73 31,50"
              fill="#FFFFFF"
              opacity="0.95"
            />
          )}
          {unlocked && meta.glyph === 'crown' && (
            <path
              d="M30 63 L34 40 L45 51 L50 35 L55 51 L66 40 L70 63 Z"
              fill="#FFFFFF"
              stroke="#14183A"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          )}
        </svg>

        {!unlocked && (
          <Lock className="w-5 h-5 text-slate-500 dark:text-slate-400 absolute" />
        )}
      </div>

      <div className="leading-tight">
        <div
          className={`text-xs font-extrabold tabular-nums ${
            unlocked
              ? 'text-[#14183A] dark:text-[#F4F6FF]'
              : 'text-[#5A6080] dark:text-[#B5BAD6]'
          }`}
        >
          {hours} hrs
        </div>
        <div className="text-[11px] font-semibold text-[#5A6080] dark:text-[#B5BAD6]">
          {meta.title}
        </div>
      </div>
    </div>
  );
};
