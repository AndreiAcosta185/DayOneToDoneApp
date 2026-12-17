import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import React from 'react';
import type { TemplateCheckResult } from '../utils/docxExport';

interface TemplateHelpModalProps {
  open: boolean;
  onClose: () => void;
  hasDarTemplate: boolean;
  hasDtrTemplate: boolean;
  darCheck: TemplateCheckResult | null;
  dtrCheck: TemplateCheckResult | null;
  onTestFill: (type: 'dar' | 'dtr') => void;
}

export const TemplateHelpModal: React.FC<TemplateHelpModalProps> = ({
  open,
  onClose,
  hasDarTemplate,
  hasDtrTemplate,
  darCheck,
  dtrCheck,
  onTestFill,
}) => {
  if (!open) return null;

  const renderCheckResult = (
    label: string,
    result: TemplateCheckResult | null
  ) => {
    if (!result) return null;
    return (
      <div className="mt-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs space-y-1.5">
        <div className="flex items-center gap-1.5 font-semibold">
          {result.ok ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-emerald-700 dark:text-emerald-300">
                {label}: All placeholders look good
              </span>
            </>
          ) : (
            <>
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="text-amber-800 dark:text-amber-300">
                {label}: Needs attention
              </span>
            </>
          )}
        </div>

        {result.syntaxErrors.length > 0 && (
          <div className="text-red-700 dark:text-red-300">
            <span className="font-semibold">Syntax errors:</span>{' '}
            {result.syntaxErrors.join(' · ')}
          </div>
        )}

        {result.missingTags.length > 0 && (
          <div className="text-amber-800 dark:text-amber-300">
            <span className="font-semibold">Missing placeholders:</span>{' '}
            <span className="font-mono">
              {result.missingTags.map((t) => `{${t}}`).join(', ')}
            </span>
          </div>
        )}

        {result.unknownTags.length > 0 && (
          <div className="text-red-700 dark:text-red-300">
            <span className="font-semibold">
              Unrecognized / possibly misspelled:
            </span>{' '}
            <span className="font-mono">
              {result.unknownTags.map((t) => `{${t}}`).join(', ')}
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tpl-help-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2
            id="tpl-help-title"
            className="text-base font-bold text-slate-900 dark:text-slate-100"
          >
            Word Template Placeholder Guide
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-6 text-sm text-slate-700 dark:text-slate-300">
          <section className="space-y-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              1. Prepare your .docx file in Microsoft Word
            </h3>
            <ol className="list-decimal list-inside space-y-1.5 text-xs leading-relaxed">
              <li>
                Keep your company logo, header, background, fonts, and table
                borders exactly as you want them.
              </li>
              <li>
                Type each placeholder verbatim using single curly braces, e.g.{' '}
                <code className="font-mono text-blue-600 dark:text-blue-400">
                  {'{name}'}
                </code>
                .
              </li>
              <li>
                Tip: If a placeholder fails to fill, retype the entire tag in
                one go without changing formatting in the middle of the braces.
              </li>
            </ol>
          </section>

          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                2. DAR Template Placeholders
              </h3>
              {hasDarTemplate && (
                <button
                  type="button"
                  onClick={() => onTestFill('dar')}
                  className="min-h-[38px] px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  Test fill DAR
                </button>
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Header fields:
            </p>
            <div className="rounded-xl bg-slate-100 dark:bg-slate-950 p-3 font-mono text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
              {'{name}  {date}  {school}  {department}  {hours}'}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Activity table row (put{' '}
              <code className="font-mono">{'{#rows}'}</code> before the first
              cell and <code className="font-mono">{'{/rows}'}</code> after the
              last cell in the same table row):
            </p>
            <div className="rounded-xl bg-slate-100 dark:bg-slate-950 p-3 font-mono text-xs text-slate-800 dark:text-slate-200 overflow-x-auto">
              {'{#rows}{project} | {task} | {status} | {remarks}{/rows}'}
            </div>
            {renderCheckResult('DAR Template', darCheck)}
          </section>

          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                3. DTR Template Placeholders
              </h3>
              {hasDtrTemplate && (
                <button
                  type="button"
                  onClick={() => onTestFill('dtr')}
                  className="min-h-[38px] px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  Test fill DTR
                </button>
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Header &amp; summary fields:
            </p>
            <div className="rounded-xl bg-slate-100 dark:bg-slate-950 p-3 font-mono text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
              {'{name}  {school}  {position}  {office}  {month}  {total}'}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Day rows 1 through 31 (one placeholder per cell in each day row):
            </p>
            <div className="rounded-xl bg-slate-100 dark:bg-slate-950 p-3 font-mono text-xs text-slate-800 dark:text-slate-200 space-y-1">
              <div>Day 1: {'{in1}   {out1}   {hrs1}'}</div>
              <div>Day 2: {'{in2}   {out2}   {hrs2}'}</div>
              <div>…</div>
              <div>Day 31: {'{in31}  {out31}  {hrs31}'}</div>
            </div>
            {renderCheckResult('DTR Template', dtrCheck)}
          </section>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
