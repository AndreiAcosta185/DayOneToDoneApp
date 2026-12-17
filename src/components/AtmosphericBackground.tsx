import React from 'react';

export const AtmosphericBackground: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* Light mode: sky gradient + drifting clouds */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#DCEBFF] via-[#EEF5FF] to-[#F7FAFF] dark:opacity-0 transition-opacity duration-300">
        <svg
          className="w-full h-full opacity-75"
          viewBox="0 0 1200 800"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
        >
          <g className="animate-cloud-slow">
            <path
              d="M110 140 C110 118 130 104 152 108 C164 86 196 84 214 102 C236 98 258 114 258 136 C258 152 244 162 226 162 H134 C120 162 110 152 110 140 Z"
              fill="#FFFFFF"
              opacity="0.82"
            />
            <path
              d="M780 185 C780 166 798 153 818 156 C830 135 862 134 878 151 C898 148 918 162 918 182 C918 196 905 206 888 206 H802 C789 206 780 197 780 185 Z"
              fill="#FFFFFF"
              opacity="0.72"
            />
          </g>
          <g className="animate-cloud-slower">
            <path
              d="M420 96 C420 79 435 67 453 70 C464 52 490 50 506 66 C524 63 542 75 542 93 C542 106 531 114 516 114 H440 C428 114 420 106 420 96 Z"
              fill="#FFFFFF"
              opacity="0.65"
            />
          </g>
        </svg>
      </div>

      {/* Dark mode: night route navy + soft twinkling stars */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#14183A] via-[#1E2446] to-[#262C52] opacity-0 dark:opacity-100 transition-opacity duration-300">
        <svg
          className="w-full h-full"
          viewBox="0 0 1200 800"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
        >
          {[
            { cx: 120, cy: 90, r: 2.2, delay: '0s' },
            { cx: 290, cy: 160, r: 1.8, delay: '0.8s' },
            { cx: 480, cy: 70, r: 2.5, delay: '1.4s' },
            { cx: 690, cy: 130, r: 2.0, delay: '0.4s' },
            { cx: 880, cy: 85, r: 2.4, delay: '1.9s' },
            { cx: 1050, cy: 175, r: 1.9, delay: '1.1s' },
            { cx: 190, cy: 310, r: 1.6, delay: '2.2s' },
            { cx: 980, cy: 290, r: 2.1, delay: '0.6s' },
          ].map((star, idx) => (
            <circle
              key={idx}
              cx={star.cx}
              cy={star.cy}
              r={star.r}
              fill="#FFE07A"
              className="animate-star"
              style={{ animationDelay: star.delay }}
            />
          ))}
        </svg>
      </div>
    </div>
  );
};
