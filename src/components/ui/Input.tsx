import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  helper?: string;
}

export function Input({ label, helper, className = '', id, ...rest }: InputProps) {
  const inputId = id || label.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-sm font-semibold text-brown-800">
        {label}
      </label>
      <input
        id={inputId}
        className={`min-h-[48px] w-full rounded-2xl border border-beige-300 bg-white px-4 py-2.5 text-brown-900 placeholder:text-brown-400 focus:border-brown-600 focus:outline-none focus:ring-2 focus:ring-brown-600/15 ${className}`}
        {...rest}
      />
      {helper && <p className="text-xs text-brown-500">{helper}</p>}
    </div>
  );
}

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  helper?: string;
}

export function Textarea({ label, helper, className = '', id, ...rest }: TextareaProps) {
  const inputId = id || label.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-sm font-semibold text-brown-800">
        {label}
      </label>
      <textarea
        id={inputId}
        className={`w-full rounded-2xl border border-beige-300 bg-white px-4 py-3 text-brown-900 placeholder:text-brown-400 focus:border-brown-600 focus:outline-none focus:ring-2 focus:ring-brown-600/15 ${className}`}
        {...rest}
      />
      {helper && <p className="text-xs text-brown-500">{helper}</p>}
    </div>
  );
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
}

export function Select({ label, className = '', id, children, ...rest }: SelectProps) {
  const inputId = id || label.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-sm font-semibold text-brown-800">
        {label}
      </label>
      <select
        id={inputId}
        className={`min-h-[48px] w-full rounded-2xl border border-beige-300 bg-white px-4 py-2.5 text-brown-900 focus:border-brown-600 focus:outline-none focus:ring-2 focus:ring-brown-600/15 ${className}`}
        {...rest}
      >
        {children}
      </select>
    </div>
  );
}
