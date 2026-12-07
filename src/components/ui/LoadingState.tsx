import { Loader2 } from 'lucide-react';

export function LoadingState({ message = 'Memuat data...' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-beige-200 bg-white px-6 py-12 text-center shadow-soft">
      <Loader2 className="h-8 w-8 animate-spin text-brown-600" />
      <p className="mt-3 text-sm font-medium text-brown-600">{message}</p>
    </div>
  );
}
