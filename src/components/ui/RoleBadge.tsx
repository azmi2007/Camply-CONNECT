import React from 'react';
import { UserRole } from '../../types';
import { cn } from '../../lib/utils';

interface RoleBadgeProps {
  role: UserRole;
  /** Kept for call-site compatibility; all role badges now share one compact size. */
  size?: 'sm' | 'md';
  /** Kept for call-site compatibility; role colors already differentiate roles. */
  showDot?: boolean;
  className?: string;
}

export const RoleBadge: React.FC<RoleBadgeProps> = ({ role, className }) => {
  const getStyles = () => {
    switch (role) {
      case 'STUDENT':
        return {
          bg: 'bg-blue-50/90 text-blue-700 border-blue-200/80'
        };
      case 'ALUMNI':
        return {
          bg: 'bg-purple-50/90 text-[#6252C0] border-purple-200/80'
        };
      case 'LECTURER':
        return {
          bg: 'bg-emerald-50/90 text-[#0B6B42] border-emerald-200/80'
        };
      case 'ADMIN':
        return {
          bg: 'bg-neutral-900 text-white border-neutral-800 shadow-sm'
        };
      default:
        return {
          bg: 'bg-gray-100 text-gray-700 border-gray-200'
        };
    }
  };

  const style = getStyles();
  const label = role.charAt(0) + role.slice(1).toLowerCase();

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors',
        style.bg,
        className
      )}
    >
      {label}
    </span>
  );
};
