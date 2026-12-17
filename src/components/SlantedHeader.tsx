import React from 'react';

interface SlantedHeaderProps {
  title: string;
  tone?: 'primary' | 'success' | 'warning' | 'accent' | 'danger';
  rightSlot?: React.ReactNode;
}

const TONE_MAP = {
  primary: 'bg-[#3D9BFF] text-white',
  success: 'bg-[#4CD07D] text-[#14183A]',
  warning: 'bg-[#FFD23F] text-[#14183A]',
  accent: 'bg-[#FF8A3D] text-white',
  danger: 'bg-[#FF5A5F] text-white',
};

export const SlantedHeader: React.FC<SlantedHeaderProps> = ({
  title,
  tone = 'primary',
  rightSlot,
}) => {
  return (
    <div className="flex items-center justify-between gap-3">
      <div
        className={`slanted-panel inline-flex items-center px-4 py-1.5 rounded-xl ${TONE_MAP[tone]}`}
      >
        <h2 className="slanted-panel-inner font-display text-lg font-extrabold tracking-tight leading-tight">
          {title}
        </h2>
      </div>
      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
  );
};
