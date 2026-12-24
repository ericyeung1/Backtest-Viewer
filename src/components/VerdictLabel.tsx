import React from 'react';
import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import type { JobStatus, Verdict } from '../types/backtest';

interface VerdictLabelProps {
  verdict: Verdict | string;
  size?: 'sm' | 'md';
}

export const VerdictLabel: React.FC<VerdictLabelProps> = ({ verdict, size = 'sm' }) => {
  const isPass = String(verdict).toUpperCase() === 'PASS';
  const iconClass = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';
  const textClass = size === 'md' ? 'text-sm font-semibold' : 'text-xs font-semibold';

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 tracking-wide ${textClass} ${
        isPass
          ? 'text-sky-700 dark:text-sky-400'
          : 'text-orange-700 dark:text-orange-400'
      }`}
    >
      {isPass ? (
        <CheckCircle2 className={iconClass} aria-hidden="true" />
      ) : (
        <AlertTriangle className={iconClass} aria-hidden="true" />
      )}
      <span>{isPass ? 'PASS' : 'FAIL'}</span>
    </span>
  );
};

interface JobStatusLabelProps {
  status: JobStatus;
}

export const JobStatusLabel: React.FC<JobStatusLabelProps> = ({ status }) => {
  if (status === 'OK') {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 dark:text-sky-400 whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
        <span>OK</span>
      </span>
    );
  }
  if (status === 'FAILED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-orange-700 dark:text-orange-400 whitespace-nowrap shrink-0">
        <AlertTriangle className="w-4 h-4" aria-hidden="true" />
        <span>FAILED</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-400 whitespace-nowrap shrink-0">
      <Clock className="w-4 h-4" aria-hidden="true" />
      <span>IDLE</span>
    </span>
  );
};
