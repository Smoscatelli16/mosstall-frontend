// components/StoreAvatar.tsx
"use client";

import { useState } from 'react';

export interface StoreAvatarProps {
  logoUrl?: string | null;
  name?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  shape?: 'circle' | 'rounded';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<StoreAvatarProps['size']>, string> = {
  xs: 'h-7 w-7 text-[10px]',
  sm: 'h-9 w-9 text-xs',
  md: 'h-12 w-12 text-sm',
  lg: 'h-16 w-16 text-lg',
  xl: 'h-24 w-24 text-2xl',
};

const PALETTE = [
  'bg-[#1a237e] text-white',
  'bg-[#283593] text-white',
  'bg-slate-800 text-white',
  'bg-indigo-900 text-white',
  'bg-slate-700 text-white',
];

const getInitials = (rawName?: string | null): string => {
  const cleaned = (rawName || '').trim();
  if (!cleaned) return 'MV';

  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
};

const getDeterministicPalette = (rawName?: string | null): string => {
  const str = (rawName || 'MV').trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) % 997;
  }
  return PALETTE[Math.abs(hash) % PALETTE.length];
};

export default function StoreAvatar({
  logoUrl,
  name,
  size = 'md',
  shape = 'rounded',
  className = '',
}: StoreAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const shapeClass = shape === 'circle' ? 'rounded-full' : 'rounded-2xl';
  const sizeClass = SIZE_CLASSES[size];
  const validUrl = logoUrl && logoUrl.trim().length > 0 && !imgFailed ? logoUrl.trim() : null;

  if (validUrl) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden border border-slate-200 bg-slate-100 ${sizeClass} ${shapeClass} ${className}`}
      >
        <img
          src={validUrl}
          alt={name || 'Tienda Mission Vende'}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      aria-label={name || 'Tienda Mission Vende'}
      className={`shrink-0 flex items-center justify-center font-black tracking-tight select-none border border-black/5 shadow-xs ${sizeClass} ${shapeClass} ${getDeterministicPalette(
        name
      )} ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}