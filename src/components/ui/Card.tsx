import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  tone?: 'white' | 'cream' | 'beige';
}

const TONE_CLASSES = {
  white: 'bg-white border-beige-200',
  cream: 'bg-cream-50 border-beige-200',
  beige: 'bg-beige-100 border-beige-300',
};

export function Card({ children, className = '', onClick, tone = 'white' }: CardProps) {
  const interactive = onClick
    ? 'cursor-pointer active:bg-cream-100 transition-colors text-left w-full'
    : '';

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`rounded-2xl border p-4 shadow-soft ${TONE_CLASSES[tone]} ${interactive} ${className}`}
      >
        {children}
      </button>
    );
  }

  return (
    <div className={`rounded-2xl border p-4 shadow-soft ${TONE_CLASSES[tone]} ${className}`}>
      {children}
    </div>
  );
}
