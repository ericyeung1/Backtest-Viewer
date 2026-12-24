import React, { useState } from 'react';
import { Check, ChevronDown, ChevronRight, Copy } from 'lucide-react';

interface YamlViewerProps {
  yamlText: string;
}

export const YamlViewer: React.FC<YamlViewerProps> = ({ yamlText }) => {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!yamlText) return;
    try {
      await navigator.clipboard.writeText(yamlText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  return (
    <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="flex items-center gap-2 min-h-[40px] text-left font-semibold text-sm sm:text-base text-slate-900 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
        >
          {expanded ? <ChevronDown className="w-4 h-4 shrink-0" /> : <ChevronRight className="w-4 h-4 shrink-0" />}
          <span>Config Snapshot</span>
          <span className="text-xs font-mono font-normal text-slate-500 dark:text-slate-400">
            config_snapshot.yaml
          </span>
        </button>

        {yamlText && (
          <button
            type="button"
            onClick={() => void handleCopy()}
            aria-label="Copy config_snapshot.yaml"
            className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-sky-500" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy YAML</span>
              </>
            )}
          </button>
        )}
      </div>

      {expanded && (
        <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] p-4 overflow-x-auto">
          {yamlText ? (
            <pre className="text-xs sm:text-[13px] leading-relaxed font-mono text-slate-800 dark:text-slate-200 whitespace-pre">
              {yamlText}
            </pre>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No <span className="font-mono">config_snapshot.yaml</span> found for this run.
            </p>
          )}
        </div>
      )}
    </section>
  );
};
