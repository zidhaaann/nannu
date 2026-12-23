import React from 'react';

interface AvatarProps {
  name: string;
  src?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  ring?: boolean;
  online?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: { outer: 'w-4 h-4', text: 'text-[8px]', dot: 'hidden' },
  sm: { outer: 'w-8 h-8', text: 'text-xs', dot: 'w-2.5 h-2.5 border-2' },
  md: { outer: 'w-11 h-11', text: 'text-sm', dot: 'w-3 h-3 border-2' },
  lg: { outer: 'w-14 h-14', text: 'text-base', dot: 'w-3.5 h-3.5 border-2' },
  xl: { outer: 'w-20 h-20', text: 'text-2xl', dot: 'w-4 h-4 border-[3px]' },
};

export const Avatar: React.FC<AvatarProps> = ({
  name,
  src,
  size = 'md',
  ring = false,
  online = false,
  className = '',
}) => {
  const s = SIZE_MAP[size];
  const initial = (name || '?').trim().charAt(0).toUpperCase();

  const inner = src ? (
    <img
      src={src}
      alt={name}
      className="w-full h-full object-cover rounded-full"
      draggable={false}
    />
  ) : (
    <div
      className={`w-full h-full rounded-full bg-gradient-to-br from-rose-500 via-fuchsia-500 to-indigo-500 flex items-center justify-center text-white font-semibold select-none ${s.text}`}
    >
      {initial}
    </div>
  );

  return (
    <div className={`relative shrink-0 ${s.outer} ${className}`}>
      {ring ? (
        <div className="w-full h-full rounded-full p-[2px] ig-ring">
          <div className="w-full h-full rounded-full p-[2px] bg-white dark:bg-black">
            {inner}
          </div>
        </div>
      ) : (
        inner
      )}
      {online && (
        <span
          className={`absolute bottom-0 right-0 rounded-full bg-emerald-500 border-white dark:border-black ${s.dot}`}
        />
      )}
    </div>
  );
};
