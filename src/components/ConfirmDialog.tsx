import React from 'react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#14183A]/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-sm rounded-[28px] bg-white dark:bg-[#262C52] border-2 border-white/80 dark:border-[#3D467A] p-5 shadow-e3">
        <h3
          id="confirm-dialog-title"
          className="font-display text-xl font-extrabold text-[#14183A] dark:text-[#F4F6FF]"
        >
          {title}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[#5A6080] dark:text-[#B5BAD6]">
          {description}
        </p>
        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[48px] px-5 rounded-full text-sm font-bold text-[#14183A] dark:text-[#F4F6FF] bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 active:scale-[0.96] transition-all"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[48px] px-5 rounded-full text-sm font-extrabold text-white active:scale-[0.96] transition-all ${
              destructive
                ? 'bg-[#FF5A5F] hover:bg-[#eb464b]'
                : 'bg-[#3D9BFF] hover:bg-[#2789f2]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
