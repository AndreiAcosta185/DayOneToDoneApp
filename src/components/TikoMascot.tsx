import { motion } from 'framer-motion';
import React from 'react';

export type TikoMood = 'idle' | 'happy' | 'cheering' | 'sleepy' | 'worried';

interface TikoMascotProps {
  mood?: TikoMood;
  size?: number;
  reduceMotion?: boolean;
  className?: string;
}

export const TikoMascot: React.FC<TikoMascotProps> = ({
  mood = 'idle',
  size = 76,
  reduceMotion = false,
  className = '',
}) => {
  const clampedSize = Math.min(size, 160);

  const bodyAnimate = reduceMotion
    ? {}
    : mood === 'cheering'
      ? { y: [0, -8, 0], rotate: [0, -3, 3, 0] }
      : mood === 'happy'
        ? { y: [0, -5, 0], scale: [1, 1.04, 1] }
        : mood === 'worried'
          ? { x: [0, -2, 2, -2, 0] }
          : mood === 'sleepy'
            ? { y: [0, 2, 0] }
            : { y: [0, -3, 0] };

  const bodyTransition = reduceMotion
    ? { duration: 0.15 }
    : mood === 'cheering'
      ? { duration: 0.9, repeat: Infinity, ease: 'easeInOut' as const }
      : mood === 'happy'
        ? { duration: 0.8, repeat: 2, ease: 'easeInOut' as const }
        : mood === 'worried'
          ? { duration: 0.45, repeat: 1 }
          : { duration: 2.8, repeat: Infinity, ease: 'easeInOut' as const };

  return (
    <motion.div
      aria-hidden="true"
      className={`inline-flex items-center justify-center select-none shrink-0 ${className}`}
      style={{ width: clampedSize, height: clampedSize }}
      animate={bodyAnimate}
      transition={bodyTransition}
    >
      <svg
        viewBox="0 0 120 120"
        width={clampedSize}
        height={clampedSize}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <radialGradient id="tikoShellGrad" cx="35%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#6BB4FF" />
            <stop offset="58%" stopColor="#3D9BFF" />
            <stop offset="100%" stopColor="#236FD6" />
          </radialGradient>
          <linearGradient id="tikoFaceGrad" x1="25%" y1="20%" x2="75%" y2="85%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#E6F1FF" />
          </linearGradient>
        </defs>

        {/* Soft ground shadow */}
        <ellipse cx="60" cy="109" rx="30" ry="6" fill="#14183A" opacity="0.14" />

        {/* Clock-hand antennae */}
        <path
          d="M55 24 L42 9"
          stroke="#FFD23F"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <circle cx="40" cy="8" r="4.5" fill="#FF8A3D" stroke="#FFFFFF" strokeWidth="2" />
        <path
          d="M65 24 L79 11"
          stroke="#FFD23F"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <circle cx="81" cy="9" r="4.5" fill="#FF8A3D" stroke="#FFFFFF" strokeWidth="2" />

        {/* Cheering little side nubs */}
        {mood === 'cheering' && (
          <>
            <path
              d="M22 57 Q11 45 17 37"
              stroke="#3D9BFF"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <path
              d="M98 57 Q109 45 103 37"
              stroke="#3D9BFF"
              strokeWidth="8"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Round cel-shaded clock body */}
        <circle
          cx="60"
          cy="64"
          r="40"
          fill="url(#tikoShellGrad)"
          stroke="#FFFFFF"
          strokeWidth="3.5"
        />

        {/* Soft rim light arc */}
        <path
          d="M31 44 A34 34 0 0 1 85 38"
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.55"
        />

        {/* Clock face dial */}
        <circle
          cx="60"
          cy="66"
          r="29"
          fill="url(#tikoFaceGrad)"
          stroke="#236FD6"
          strokeWidth="2.5"
        />

        {/* Tiny tick marks */}
        <circle cx="60" cy="42" r="2" fill="#9BB5DE" />
        <circle cx="84" cy="66" r="2" fill="#9BB5DE" />
        <circle cx="60" cy="90" r="2" fill="#9BB5DE" />
        <circle cx="36" cy="66" r="2" fill="#9BB5DE" />

        {/* Cheeks */}
        <ellipse cx="42" cy="72" rx="4.5" ry="2.8" fill="#FF8A3D" opacity="0.45" />
        <ellipse cx="78" cy="72" rx="4.5" ry="2.8" fill="#FF8A3D" opacity="0.45" />

        {/* Eyes by mood */}
        {mood === 'sleepy' ? (
          <>
            <path
              d="M42 63 Q47 67 52 63"
              stroke="#14183A"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M68 63 Q73 67 78 63"
              stroke="#14183A"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <text
              x="89"
              y="33"
              fill="#5A6080"
              fontSize="12"
              fontWeight="800"
              fontFamily="Nunito, sans-serif"
            >
              z
            </text>
            <text
              x="97"
              y="24"
              fill="#3D9BFF"
              fontSize="10"
              fontWeight="800"
              fontFamily="Nunito, sans-serif"
            >
              Z
            </text>
          </>
        ) : mood === 'happy' || mood === 'cheering' ? (
          <>
            <path
              d="M42 64 Q47 57 52 64"
              stroke="#14183A"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M68 64 Q73 57 78 64"
              stroke="#14183A"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            {/* Big expressive eyes */}
            <circle cx="47" cy="63" r="5.5" fill="#14183A" />
            <circle cx="49" cy="61" r="2" fill="#FFFFFF" />
            <circle cx="73" cy="63" r="5.5" fill="#14183A" />
            <circle cx="75" cy="61" r="2" fill="#FFFFFF" />
            {mood === 'worried' && (
              <>
                <path
                  d="M41 54 L51 56"
                  stroke="#14183A"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <path
                  d="M79 54 L69 56"
                  stroke="#14183A"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </>
            )}
          </>
        )}

        {/* Mouth by mood */}
        {mood === 'cheering' ? (
          <path
            d="M52 74 Q60 85 68 74 Z"
            fill="#FF5A5F"
            stroke="#14183A"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        ) : mood === 'happy' ? (
          <path
            d="M52 74 Q60 82 68 74"
            stroke="#14183A"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        ) : mood === 'worried' ? (
          <path
            d="M53 78 Q56.5 74 60 78 Q63.5 82 67 78"
            stroke="#14183A"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        ) : mood === 'sleepy' ? (
          <circle cx="60" cy="76" r="2.8" fill="#14183A" />
        ) : (
          <path
            d="M54 75 Q60 80 66 75"
            stroke="#14183A"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        )}

        {/* Sparkles when cheering */}
        {mood === 'cheering' && (
          <>
            <path
              d="M21 24 L23 29 L28 31 L23 33 L21 38 L19 33 L14 31 L19 29 Z"
              fill="#FFD23F"
            />
            <path
              d="M100 22 L101.5 26 L105.5 27.5 L101.5 29 L100 33 L98.5 29 L94.5 27.5 L98.5 26 Z"
              fill="#FF8A3D"
            />
          </>
        )}
      </svg>
    </motion.div>
  );
};
