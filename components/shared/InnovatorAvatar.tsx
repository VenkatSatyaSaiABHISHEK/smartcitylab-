'use client';

import React, { useState, useEffect } from 'react';
import { getMediaDisplayUrl, isRealMediaPhoto } from '@/lib/mediaService';

interface InnovatorAvatarProps {
  name: string;
  designation?: string;
  photoUrl?: string;
  className?: string;
  initialsClassName?: string;
  showRoleCaption?: boolean;
}

export function getPersonInitials(name: string): string {
  const cleaned = (name || '')
    .replace(/^(Mr\.|Ms\.|Mrs\.|Dr\.|Prof\.)\s*/i, '')
    .trim();
  if (!cleaned) return 'SC';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function InnovatorAvatar({
  name,
  designation,
  photoUrl,
  className = '',
  initialsClassName = 'text-[26px]',
  showRoleCaption = true,
}: InnovatorAvatarProps) {
  const resolvedUrl = getMediaDisplayUrl(photoUrl);
  const canTryImage = isRealMediaPhoto(resolvedUrl);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedUrl]);

  if (canTryImage && !imgFailed) {
    return (
      <img
        src={resolvedUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`w-full h-full object-cover object-top ${className}`}
      />
    );
  }

  return (
    <div className="w-full h-full bg-gradient-to-br from-blue-600 via-indigo-600 to-slate-900 flex flex-col items-center justify-center text-white p-3 text-center select-none">
      <span className={`${initialsClassName} font-black tracking-wider`}>
        {getPersonInitials(name)}
      </span>
      {showRoleCaption && designation && (
        <span className="text-[10px] font-medium text-blue-100 mt-1 uppercase tracking-wider">
          {designation}
        </span>
      )}
    </div>
  );
}
