import { useCallback, useEffect, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { BookingDetailModal } from './components/bookings/BookingDetailModal';
import { IncomingOrderModal } from './components/bookings/IncomingOrderModal';
import { AppShell } from './components/layout/AppShell';
import { NotificationSheet } from './components/layout/NotificationSheet';
import { TransactionModal } from './components/transactions/TransactionModal';
import { LoadingState } from './components/ui/LoadingState';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { useRealtimeBookings } from './hooks/useRealtimeBookings';
import { ToastProvider, useToast } from './hooks/useToast';
import { BookingsPage } from './pages/BookingsPage';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { SchedulePage } from './pages/SchedulePage';
import { ServicesPage } from './pages/ServicesPage';
import { SettingsPage } from './pages/SettingsPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { bookingService } from './services/bookingService';
import { notificationService } from './services/notificationService';
import { orderAlertService } from './services/orderAlertService';
import { settingsService } from './services/settingsService';
import { transactionService } from './services/transactionService';
import type {
  AppTab,
  Booking,
  BookingStatus,
  PaymentMethod,
  PaymentStatus,
  Transaction,
} from './types/database';

function AdminWorkspace() {
  const { session, admin, loading } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [businessName, setBusinessName] = useState('HomeCare Massage');
  const [bookingWebUrl, setBookingWebUrl] = useState('');
  const [pendingCount, setPendingCount] = useState(0);
  const [refreshSignal, setRefreshSignal] = useState(0);

  const [notifOpen, setNotifOpen] = useState(false);
  const [incomingOrder, setIncomingOrder] = useState<Booking | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [txModalOpen, setTxModalOpen] = useState(false);

  const triggerRefresh = useCallback(() => {
    setRefreshSignal((n) => n + 1);
  }, []);

  const isAuthenticated = Boolean(session && admin);

  const { notifications, unreadCount, realtimeConnected, markAllRead, clearNotifications } =
    useRealtimeBookings(
      isAuthenticated,
      session?.access_token,
      triggerRefresh,
      (booking) => setIncomingOrder(booking)
    );

  // Setup Capacitor StatusBar & Android Back Button
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    StatusBar.setStyle({ style: Style.Light }).catch(() => undefined);
    StatusBar.setBackgroundColor({ color: '#FAF6F0' }).catch(() => undefined);

    const listenerPromise = CapApp.addListener('backButton', ({ canGoBack }) => {
      if (selectedBooking) {
        setSelectedBooking(null);
        return;
      }
      if (txModalOpen) {
        setTxModalOpen(false);
        return;
      }
      if (notifOpen) {
        setNotifOpen(false);
        return;
      }
      if (activeTab !== 'dashboard') {
        setActiveTab('dashboard');
        return;
      }
      if (!canGoBack) {
        void CapApp.exitApp();
      }
    });

    return () => {
      void listenerPromise.then((h) => h.remove());
    };
  }, [activeTab, notifOpen, selectedBooking, txModalOpen]);

  // Registrasi FCM, jalankan layanan monitor latar belakang, & muat profil awal setelah login
  useEffect(() => {
    if (!isAuthenticated || !session?.user.id) {
      void orderAlertService.stopBackgroundMonitor();
      return;
    }

    void notificationService.registerAndroidPush(session.user.id);
    void orderAlertService.startBackgroundMonitor(
      session.access_token,
      session.refresh_token ?? ''
    );
    void settingsService
      .getBusinessSettings()
      .then((s) => {
        if (s?.business_name) setBusinessName(s.business_name);
        if (s?.booking_web_url !== undefined) setBookingWebUrl(s.booking_web_url);
      })
      .catch(() => undefined);
  }, [isAuthenticated, session?.user.id, session?.access_token, session?.refresh_token]);

  // Sinkronkan jumlah pesanan pending
  useEffect(() => {
    if (!isAuthenticated) return;
    void bookingService
      .listBookings()
      .then((list) => {
        setPendingCount(list.filter((b) => b.status === 'pending').length);
      })
      .catch(() => undefined);
  }, [isAuthenticated, refreshSignal]);

  const handleAcceptBooking = async (booking: Booking) => {
    await bookingService.acceptBooking(booking);
    showToast(`Pesanan ${booking.booking_code} dikonfirmasi.`, 'success');
    triggerRefresh();
  };

  const handleRejectBooking = async (bookingId: string, reason: string) => {
    await bookingService.rejectBooking(bookingId, reason);
    showToast('Pesanan telah ditolak.', 'info');
    triggerRefresh();
  };

  const handleChangeBookingStatus = async (bookingId: string, status: BookingStatus) => {
    await bookingService.updateStatus(bookingId, status);
    showToast('Status layanan diperbarui.', 'success');
    triggerRefresh();
  };

  const handleDeleteBooking = async (bookingId: string) => {
    await bookingService.deleteBooking(bookingId);
    showToast('Pesanan berhasil dihapus.', 'success');
    triggerRefresh();
  };

  const handleMarkPaidBooking = async (booking: Booking) => {
    if (!booking.transaction) return;
    await transactionService.updateTransaction(booking.transaction.id, {
      amount: booking.transaction.amount,
      payment_method: booking.transaction.payment_method,
      payment_status: 'paid',
      notes: booking.transaction.notes || '',
      existing_paid_at: booking.transaction.paid_at,
    });
    showToast('Pembayaran ditandai Lunas.', 'success');
    triggerRefresh();
  };

  const handleSaveTransaction = async (
    payload: {
      amount: number;
      payment_method: PaymentMethod;
      payment_status: PaymentStatus;
      notes: string;
      existing_paid_at?: string | null;
    },
    existingId?: string
  ) => {
    if (existingId) {
      await transactionService.updateTransaction(existingId, payload);
      showToast('Status pembayaran diperbarui.', 'success');
      triggerRefresh();
    }
  };

  const handleDeleteTransaction = async (id: string) => {
    await transactionService.deleteTransaction(id);
    showToast('Transaksi berhasil dihapus.', 'success');
    triggerRefresh();
  };

  if (loading) {
    return (
      <div className="mx-auto flex min-h-screen max-w-lg items-center justify-center bg-cream-100 p-6">
        <LoadingState message="Memeriksa sesi admin..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return (
    <AppShell
      activeTab={activeTab}
      onChangeTab={setActiveTab}
      businessName={businessName}
      pendingCount={pendingCount}
      unreadNotifications={unreadCount}
      realtimeConnected={realtimeConnected}
      onOpenNotifications={() => {
        setNotifOpen(true);
        markAllRead();
      }}
    >
      {activeTab === 'dashboard' && (
        <DashboardPage
          refreshSignal={refreshSignal}
          notifications={notifications}
          bookingWebUrl={bookingWebUrl}
          onNavigate={setActiveTab}
          onSelectBooking={setSelectedBooking}
          onOpenNotifications={() => {
            setNotifOpen(true);
            markAllRead();
          }}
        />
      )}

      {activeTab === 'bookings' && (
        <BookingsPage
          refreshSignal={refreshSignal}
          onSelectBooking={setSelectedBooking}
          onMutated={triggerRefresh}
        />
      )}

      {activeTab === 'schedule' && (
        <SchedulePage
          refreshSignal={refreshSignal}
          onSelectBooking={setSelectedBooking}
        />
      )}

      {activeTab === 'transactions' && (
        <TransactionsPage
          refreshSignal={refreshSignal}
          onMutated={triggerRefresh}
        />
      )}

      {activeTab === 'services' && <ServicesPage />}

      {activeTab === 'settings' && (
        <SettingsPage
          onBusinessNameUpdated={(name) => setBusinessName(name)}
          onBookingWebUrlUpdated={(url) => setBookingWebUrl(url)}
        />
      )}

      <NotificationSheet
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        notifications={notifications}
        onMarkAllRead={markAllRead}
        onClear={clearNotifications}
        onSelectBooking={() => setActiveTab('bookings')}
      />

      <BookingDetailModal
        booking={selectedBooking}
        onClose={() => setSelectedBooking(null)}
        onAccept={handleAcceptBooking}
        onReject={handleRejectBooking}
        onChangeStatus={handleChangeBookingStatus}
        onDelete={handleDeleteBooking}
        onMarkPaid={handleMarkPaidBooking}
        onOpenPayment={(booking) => {
          if (booking.transaction) {
            setEditingTransaction({
              ...booking.transaction,
              booking: {
                id: booking.id,
                booking_code: booking.booking_code,
                customer_name: booking.customer_name,
                service_name: booking.service_name,
                booking_date: booking.booking_date,
                start_time: booking.start_time,
                status: booking.status,
              },
            });
            setTxModalOpen(true);
          }
        }}
      />

      <TransactionModal
        open={txModalOpen}
        transaction={editingTransaction}
        onClose={() => setTxModalOpen(false)}
        onSave={handleSaveTransaction}
        onDelete={handleDeleteTransaction}
      />

      <IncomingOrderModal
        booking={incomingOrder}
        onAccept={handleAcceptBooking}
        onReject={handleRejectBooking}
        onMute={() => void orderAlertService.stopAlert()}
        onDismiss={() => {
          void orderAlertService.stopAlert();
          setIncomingOrder(null);
        }}
      />
    </AppShell>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AdminWorkspace />
      </AuthProvider>
    </ToastProvider>
  );
}
