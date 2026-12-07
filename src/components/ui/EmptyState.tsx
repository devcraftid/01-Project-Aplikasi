import React from 'react';

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-beige-300 bg-cream-50 px-6 py-10 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-beige-100 text-brown-600">
        {icon}
      </div>
      <h3 className="mt-3 text-base font-bold text-brown-900">{title}</h3>
      <p className="mt-1 max-w-xs text-sm text-brown-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
