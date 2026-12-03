import React from 'react';
import { User } from 'lucide-react';

interface UserAvatarProps {
  src?: string | null;
  alt?: string;
  className?: string;
  iconClassName?: string;
}

/**
 * Shows the uploaded avatar when present and falls back to a neutral user icon
 * when Supabase returns a NULL avatar_url.
 */
export const UserAvatar: React.FC<UserAvatarProps> = ({
  src,
  alt = '',
  className = '',
  iconClassName = 'h-1/2 w-1/2'
}) => {
  const hasImage = typeof src === 'string' && src.trim().length > 0;

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden bg-neutral-100 text-neutral-400 dark:bg-[#20232B] dark:text-neutral-500 ${className}`}
    >
      {hasImage ? (
        <img src={src} alt={alt} className="h-full w-full object-cover" />
      ) : (
        <User aria-hidden="true" className={iconClassName} />
      )}
    </span>
  );
};
