'use client';

import React, { useState, useRef, useEffect } from 'react';

export interface GroqModelOption {
  id: string;
  label: string;
  desc: string;
}

interface GroqModelSelectorProps {
  value: string;
  options: readonly GroqModelOption[];
  onChange: (modelId: string) => void;
  disabled?: boolean;
  accentColor?: string;
  isLight?: boolean;
  direction?: 'up' | 'down';
  align?: 'left' | 'right';
}

export function GroqModelSelector({
  value,
  options,
  onChange,
  disabled = false,
  accentColor = '#fbbf24',
  isLight = false,
  direction = 'down',
  align = 'right',
}: GroqModelSelectorProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.id === value) || options[0];

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-flex shrink-0">
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        title="Trocar modelo Groq (útil se o limite de um modelo esgotar)"
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px] font-bold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          isLight
            ? 'bg-black/[0.05] hover:bg-black/[0.09] border-black/10 text-slate-800'
            : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/15 text-white/90'
        }`}
        style={
          open
            ? {
                borderColor: `${accentColor}88`,
                boxShadow: `0 0 16px ${accentColor}25`,
              }
            : undefined
        }
      >
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke={accentColor}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="shrink-0"
        >
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <rect x="9" y="9" width="6" height="6" rx="1" />
        </svg>
        <span className="whitespace-nowrap">{selected?.label}</span>
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`shrink-0 opacity-60 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          className={`absolute z-[1200] w-56 rounded-2xl border p-1.5 shadow-[0_20px_60px_rgba(0,0,0,0.55)] overflow-hidden animate-in fade-in zoom-in-95 duration-150 ${
            direction === 'up' ? 'bottom-[calc(100%+8px)]' : 'top-[calc(100%+8px)]'
          } ${align === 'left' ? 'left-0' : 'right-0'} ${
            isLight
              ? 'bg-white/90 border-slate-200/90 text-slate-900'
              : 'bg-[#10131d]/90 border-white/15 text-white'
          }`}
          style={{
            backdropFilter: 'blur(28px) saturate(160%)',
            WebkitBackdropFilter: 'blur(28px) saturate(160%)',
          }}
        >
          {/* Specular top line */}
          <div className="absolute top-0 left-1/4 right-1/4 h-[1px] rounded-full pointer-events-none bg-gradient-to-r from-transparent via-white/60 to-transparent" />

          <div
            className={`px-2.5 pt-1.5 pb-1 text-[9px] font-black uppercase tracking-widest ${
              isLight ? 'text-slate-400' : 'text-white/40'
            }`}
          >
            Modelo Groq
          </div>

          <div className="flex flex-col gap-0.5">
            {options.map((opt) => {
              const isSelected = opt.id === value;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onChange(opt.id);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left transition-all cursor-pointer border ${
                    isSelected
                      ? isLight
                        ? 'bg-slate-900/[0.06] border-slate-300/60'
                        : 'bg-white/[0.12] border-white/15'
                      : isLight
                      ? 'border-transparent hover:bg-slate-900/[0.04]'
                      : 'border-transparent hover:bg-white/[0.07]'
                  }`}
                >
                  <div className="min-w-0">
                    <div
                      className="text-xs font-bold leading-tight truncate"
                      style={isSelected ? { color: accentColor } : undefined}
                    >
                      {opt.label}
                    </div>
                    <div
                      className={`text-[10px] leading-tight mt-0.5 truncate ${
                        isLight ? 'text-slate-500' : 'text-white/45'
                      }`}
                    >
                      {opt.desc}
                    </div>
                  </div>

                  {isSelected && (
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke={accentColor}
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="shrink-0"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
