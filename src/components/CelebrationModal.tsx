import confetti from 'canvas-confetti';
import { AnimatePresence, motion } from 'framer-motion';
import { Download } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { triggerHaptic } from '../utils/ojtMath';
import { HexBadge } from './HexBadge';
import { TikoMascot } from './TikoMascot';

interface CelebrationModalProps {
  milestoneHours: number | null;
  reduceMotion?: boolean;
  onClose: () => void;
  onDownloadAllRecords?: () => Promise<void>;
}

export const CelebrationModal: React.FC<CelebrationModalProps> = ({
  milestoneHours,
  reduceMotion = false,
  onClose,
  onDownloadAllRecords,
}) => {
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!milestoneHours) return;
    triggerHaptic([20, 40, 20]);

    if (!reduceMotion) {
      confetti({
        particleCount: milestoneHours >= 600 ? 120 : 65,
        spread: milestoneHours >= 600 ? 90 : 70,
        origin: { y: 0.55 },
        colors: ['#3D9BFF', '#4CD07D', '#FFD23F', '#FF8A3D'],
      });
    }
  }, [milestoneHours, reduceMotion]);

  const isGrandFinale = (milestoneHours ?? 0) >= 600;

  const handleDownloadAll = async () => {
    if (!onDownloadAllRecords) return;
    setDownloading(true);
    try {
      await onDownloadAllRecords();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <AnimatePresence>
      {milestoneHours && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${milestoneHours} hour milestone unlocked`}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-[#14183A]/75 backdrop-blur-sm"
            onClick={onClose}
          />

          <motion.div
            initial={
              reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.85, y: 24 }
            }
            animate={
              reduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }
            }
            exit={
              reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 16 }
            }
            transition={{ duration: reduceMotion ? 0.15 : 0.45, ease: [0.2, 0, 0, 1] }}
            className={`relative z-10 w-full ${
              isGrandFinale ? 'max-w-md' : 'max-w-sm'
            } rounded-[28px] bg-white dark:bg-[#262C52] border-4 border-[#FFD23F] p-6 text-center shadow-e3 space-y-4`}
          >
            <div className="flex justify-center">
              <TikoMascot
                mood="cheering"
                size={isGrandFinale ? 148 : 96}
                reduceMotion={reduceMotion}
              />
            </div>

            <div className="space-y-1">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#FF8A3D]">
                {isGrandFinale ? 'Quest Complete!' : 'New Badge Earned!'}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#14183A] dark:text-[#F4F6FF]">
                {isGrandFinale
                  ? '600 Hours Completed!'
                  : `${milestoneHours} Hours Milestone`}
              </h2>
              <p className="text-sm text-[#5A6080] dark:text-[#B5BAD6]">
                {isGrandFinale
                  ? 'You finished your entire OJT requirement. Ready to bundle every DTR and DAR?'
                  : 'Keep up the steady momentum — your journey badge is now unlocked!'}
              </p>
            </div>

            <motion.div
              initial={reduceMotion ? {} : { rotate: -180, scale: 0.5 }}
              animate={reduceMotion ? {} : { rotate: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
              className="flex justify-center py-2"
            >
              <div className="p-3 rounded-full bg-[#FFD23F]/20">
                <HexBadge hours={milestoneHours} unlocked size={104} />
              </div>
            </motion.div>

            <div className="space-y-2.5 pt-2">
              {isGrandFinale && onDownloadAllRecords && (
                <button
                  type="button"
                  onClick={handleDownloadAll}
                  disabled={downloading}
                  className="w-full min-h-[56px] rounded-full bg-[#FF8A3D] hover:bg-[#eb7a30] active:scale-[0.96] text-white font-display text-lg font-extrabold flex items-center justify-center gap-2 shadow-e2 transition-all disabled:opacity-50"
                >
                  <Download className="w-5 h-5" />
                  <span>
                    {downloading
                      ? 'Packaging ZIP...'
                      : 'Download all records'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[52px] rounded-full bg-[#3D9BFF] hover:bg-[#2789f2] active:scale-[0.96] text-white font-display text-base font-extrabold transition-all"
              >
                {isGrandFinale ? 'Back to Journey' : 'Awesome!'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
