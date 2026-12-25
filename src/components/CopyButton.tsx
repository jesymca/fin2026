'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface CopyButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
  size?: 'sm' | 'md';
  variant?: 'default' | 'gold' | 'subtle' | 'light';
  ariaLabel?: string;
}

function fallbackCopyText(text: string): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  textarea.style.top = '0';
  textarea.style.opacity = '0';
  textarea.style.pointerEvents = 'none';
  document.body.appendChild(textarea);
  textarea.select();
  textarea.setSelectionRange(0, text.length);

  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return copied;
}

export function CopyButton({
  text,
  label = 'Copiar',
  copiedLabel = '¡Copiado!',
  className = '',
  size = 'sm',
  variant = 'default',
  ariaLabel,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  async function handleCopy() {
    let ok = false;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch {
        ok = fallbackCopyText(text);
      }
    } else {
      ok = fallbackCopyText(text);
    }

    if (ok) {
      setCopied(true);
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = setTimeout(() => {
        setCopied(false);
      }, 2000);
    }
  }

  const sizeClasses =
    size === 'md'
      ? 'px-3.5 py-2 text-sm gap-2 rounded-xl'
      : 'px-2.5 py-1.5 text-xs gap-1.5 rounded-lg';

  const variantClasses = copied
    ? variant === 'light'
      ? 'border-emerald-700/35 bg-emerald-100 text-emerald-900'
      : 'border-emerald-400/50 bg-emerald-500/20 text-emerald-100'
    : variant === 'gold'
      ? 'border-amber-300/40 bg-amber-400 text-slate-950 hover:bg-amber-300 shadow-sm'
      : variant === 'light'
        ? 'border-amber-900/20 bg-white/85 text-stone-800 hover:bg-amber-50'
        : variant === 'subtle'
          ? 'border-white/15 bg-white/5 text-amber-100 hover:bg-white/12'
          : 'border-amber-300/30 bg-amber-400/15 text-amber-100 hover:bg-amber-400/25';

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={ariaLabel ?? `${label}: ${text}`}
      className={`inline-flex shrink-0 items-center justify-center border font-semibold transition active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${sizeClasses} ${variantClasses} ${className}`}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}
