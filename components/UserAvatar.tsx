// components/UserAvatar.tsx
"use client";

import { useEffect, useState } from 'react';

interface UserAvatarProps {
  avatarUrl?: string | null;
  name?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  shape?: 'circle' | 'rounded';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  sm: 'h-10 w-10 text-sm',
  md: 'h-14 w-14 text-lg',
  lg: 'h-24 w-24 text-2xl',
  xl: 'h-32 w-32 text-4xl',
};

const getInitials = (name?: string | null): string => {
  if (!name || !name.trim()) return 'MV';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
};

export default function UserAvatar({
  avatarUrl,
  name,
  size = 'xl',
  shape = 'rounded',
  className = '',
}: UserAvatarProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [avatarUrl]);

  const shapeClass = shape === 'circle' ? 'rounded-full' : 'rounded-3xl';
  const hasValidImage = Boolean(avatarUrl && avatarUrl.trim() && !imgError);

  return (
    <div
      className={`${SIZE_CLASSES[size]} ${shapeClass} bg-[#1a237e]/10 text-[#1a237e] flex items-center justify-center font-black shrink-0 overflow-hidden select-none ${className}`}
    >
      {hasValidImage ? (
        <img
          src={avatarUrl!}
          alt={name || 'Foto de perfil'}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  );
}