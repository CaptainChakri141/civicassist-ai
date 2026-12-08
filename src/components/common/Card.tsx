import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  tagName?: 'div' | 'section' | 'article' | 'aside';
  onClick?: () => void;
  ariaLabel?: string;
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  tagName: Tag = 'div',
  onClick,
  ariaLabel,
}) => {
  const interactive = Boolean(onClick);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (onClick && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onClick();
    }
  };

  return (
    <Tag
      className={`rounded-2xl bg-white border border-slate-200/90 p-4 sm:p-5 shadow-xs ${
        interactive
          ? 'cursor-pointer transition-all hover:border-[#5A52E6]/50 hover:shadow-md active:scale-[0.99]'
          : ''
      } ${className}`}
      onClick={onClick}
      onKeyDown={interactive ? handleKeyDown : undefined}
      tabIndex={interactive ? 0 : undefined}
      role={interactive ? 'button' : undefined}
      aria-label={ariaLabel}
    >
      {children}
    </Tag>
  );
};
