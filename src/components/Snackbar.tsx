import { AnimatePresence, motion } from 'framer-motion';
import React from 'react';

interface SnackbarProps {
  message: string | null;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: () => void;
  reduceMotion?: boolean;
}

export const Snackbar: React.FC<SnackbarProps> = ({
  message,
  actionLabel,
  onAction,
  onDismiss,
  reduceMotion = false,
}) => {
  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 left-4 right-4 z-50 flex justify-center pointer-events-none"
    >
      <AnimatePresence>
        {message && (
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
            className="pointer-events-auto w-full max-w-md rounded-[16px] bg-[#14183A] dark:bg-[#F4F6FF] text-[#F4F6FF] dark:text-[#14183A] px-4 py-3 shadow-e3 flex items-center justify-between gap-3"
          >
            <span className="text-sm font-semibold leading-snug">{message}</span>
            <div className="flex items-center gap-2 shrink-0">
              {actionLabel && onAction && (
                <button
                  type="button"
                  onClick={() => {
                    onAction();
                    onDismiss();
                  }}
                  className="min-h-[40px] px-3 rounded-xl bg-[#FFD23F] text-[#14183A] text-xs font-extrabold uppercase tracking-wide active:scale-95 transition-transform"
                >
                  {actionLabel}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
