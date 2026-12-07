import React from 'react';
import {
  Bell,
  CalendarDays,
  ClipboardList,
  HandHeart,
  LayoutDashboard,
  Settings,
  Wallet,
} from 'lucide-react';
import type { AppTab } from '../../types/database';

interface AppShellProps {
  activeTab: AppTab;
  onChangeTab: (tab: AppTab) => void;
  businessName: string;
  pendingCount: number;
  unreadNotifications: number;
  realtimeConnected?: boolean;
  onOpenNotifications: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
  { id: 'bookings', label: 'Pesanan', icon: ClipboardList },
  { id: 'schedule', label: 'Jadwal', icon: CalendarDays },
  { id: 'transactions', label: 'Transaksi', icon: Wallet },
  { id: 'services', label: 'Layanan', icon: HandHeart },
];

export function AppShell({
  activeTab,
  onChangeTab,
  businessName,
  pendingCount,
  unreadNotifications,
  realtimeConnected = false,
  onOpenNotifications,
  children,
}: AppShellProps) {
  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col bg-cream-100 text-brown-900">
      {/* Top App Bar */}
      <header className="sticky top-0 z-30 border-b border-beige-200 bg-cream-100/95 backdrop-blur-sm safe-top">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-brown-500">
                HomeCare Admin
              </p>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  realtimeConnected
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-beige-200 text-brown-600'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    realtimeConnected ? 'bg-emerald-600' : 'bg-brown-400'
                  }`}
                />
                {realtimeConnected ? 'Live' : 'Sync'}
              </span>
            </div>
            <h1 className="truncate text-base font-bold text-brown-900">
              {businessName || 'HomeCare Massage'}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenNotifications}
              className="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-beige-200 bg-white text-brown-800 shadow-soft active:bg-cream-200"
              aria-label="Notifikasi pesanan baru"
            >
              <Bell className="h-5 w-5" />
              {unreadNotifications > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('settings')}
              className={`flex h-11 w-11 items-center justify-center rounded-2xl border shadow-soft transition-colors ${
                activeTab === 'settings'
                  ? 'border-brown-700 bg-brown-700 text-white'
                  : 'border-beige-200 bg-white text-brown-800 active:bg-cream-200'
              }`}
              aria-label="Pengaturan"
            >
              <Settings className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 pb-28 pt-4">{children}</main>

      {/* Bottom Navigation Bar */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg border-t border-beige-200 bg-white/95 backdrop-blur-sm safe-bottom"
        aria-label="Navigasi utama"
      >
        <div className="grid grid-cols-5 px-1.5 pt-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={`relative flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 text-[11px] font-semibold transition-colors ${
                  isActive
                    ? 'bg-beige-100 text-brown-900'
                    : 'text-brown-400 hover:text-brown-700'
                }`}
              >
                <div className="relative">
                  <Icon className={`h-5 w-5 ${isActive ? 'text-brown-700' : ''}`} />
                  {item.id === 'bookings' && pendingCount > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-600 px-1 text-[10px] font-bold text-white">
                      {pendingCount > 9 ? '9+' : pendingCount}
                    </span>
                  )}
                </div>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
