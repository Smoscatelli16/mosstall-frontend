// components/ShareButton.tsx
"use client";

import { useState } from 'react';

interface ShareButtonProps {
  title: string;
  text: string;
  path: string;
  label?: string;
  className?: string;
}

export default function ShareButton({
  title,
  text,
  path,
  label = 'Compartir',
  className = '',
}: ShareButtonProps) {
  const [feedback, setFeedback] = useState<'idle' | 'copied' | 'shared'>('idle');

  const handleShare = async () => {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const shareUrl =
      typeof window !== 'undefined' ? `${window.location.origin}${cleanPath}` : cleanPath;

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title,
          text,
          url: shareUrl,
        });
        setFeedback('shared');
        setTimeout(() => setFeedback('idle'), 2000);
        return;
      }

      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setFeedback('copied');
        setTimeout(() => setFeedback('idle'), 2200);
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl).catch(() => {});
        setFeedback('copied');
        setTimeout(() => setFeedback('idle'), 2200);
      }
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleShare()}
      className={
        className ||
        'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs transition-colors'
      }
    >
      <span>{feedback === 'copied' ? '✓' : '📤'}</span>
      <span>
        {feedback === 'copied'
          ? 'Enlace copiado'
          : feedback === 'shared'
            ? 'Compartido'
            : label}
      </span>
    </button>
  );
}