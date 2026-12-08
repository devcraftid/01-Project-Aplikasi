import { useCallback, useEffect, useMemo, useState } from 'react';
import { Banknote, CreditCard, Plus, Wallet } from 'lucide-react';
import { TransactionModal } from '../components/transactions/TransactionModal';
import { ActionSheetModal } from '../components/ui/ActionSheetModal';
import { PaymentStatusBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { LoadingState } from '../components/ui/LoadingState';
import { useAsyncData } from '../hooks/useAsyncData';
import { useToast } from '../hooks/useToast';
import { transactionService } from '../services/transactionService';
import type { PaymentMethod, PaymentStatus, Transaction } from '../types/database';
import {
  formatDateTimeIndo,
  formatRupiah,
  getTodayDateString,
  PAYMENT_METHOD_LABEL,
  toLocalDateString,
} from '../utils/format';

interface TransactionsPageProps {
  refreshSignal: number;
  onMutated: () => void;
}

export function TransactionsPage({ refreshSignal, onMutated }: TransactionsPageProps) {
  const { showToast } = useToast();
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentStatus>('all');
  const [methodFilter, setMethodFilter] = useState<'all' | PaymentMethod>('all');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [actionTx, setActionTx] = useState<Transaction | null>(null);

  const fetcher = useCallback(() => transactionService.listTransactions(), []);
  const { data, loading, error, refresh, silentRefresh } = useAsyncData(fetcher);

  useEffect(() => {
    if (refreshSignal > 0) {
      void silentRefresh();
    }
  }, [refreshSignal, silentRefresh]);

  const summary = useMemo(() => {
    const list = data ?? [];
    const today = getTodayDateString();
    const monthStart = `${today.slice(0, 7)}-01`;

    let paidTotal = 0;
    let todayPaid = 0;
    let monthPaid = 0;
    let pendingTotal = 0;
    let cashTotal = 0;
    let transferTotal = 0;

    for (const tx of list) {
      const amt = Number(tx.amount) || 0;
      if (tx.payment_status === 'paid') {
        paidTotal += amt;
        if (tx.payment_method === 'cash') cashTotal += amt;
        if (tx.payment_method === 'transfer') transferTotal += amt;
        const dateRef = toLocalDateString(tx.paid_at || tx.created_at || '');
        if (dateRef === today) todayPaid += amt;
        if (dateRef >= monthStart) monthPaid += amt;
      } else if (tx.payment_status === 'pending') {
        pendingTotal += amt;
      }
    }

    return { paidTotal, todayPaid, monthPaid, pendingTotal, cashTotal, transferTotal };
  }, [data]);

  const filteredList = useMemo(() => {
    return (data ?? []).filter((tx) => {
      if (statusFilter !== 'all' && tx.payment_status !== statusFilter) return false;
      if (methodFilter !== 'all' && tx.payment_method !== methodFilter) return false;
      return true;
    });
  }, [data, statusFilter, methodFilter]);

  const handleSave = async (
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
    } else {
      await transactionService.createStandaloneTransaction(payload);
      showToast('Transaksi baru dicatat.', 'success');
    }
    await silentRefresh();
    onMutated();
  };

  const handleDelete = async (id: string) => {
    await transactionService.deleteTransaction(id);
    showToast('Transaksi berhasil dihapus.', 'success');
    await silentRefresh();
    onMutated();
  };

  const handleMarkPaid = async (tx: Transaction) => {
    await transactionService.updateTransaction(tx.id, {
      amount: tx.amount,
      payment_method: tx.payment_method,
      payment_status: 'paid',
      notes: tx.notes || '',
      existing_paid_at: tx.paid_at,
    });
    showToast('Pembayaran ditandai Lunas.', 'success');
    await silentRefresh();
    onMutated();
  };

  if (loading && !data) {
    return <LoadingState message="Memuat riwayat transaksi..." />;
  }

  if (error && !data) {
    return <ErrorState message={error} onRetry={refresh} />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-brown-900">Transaksi & Pendapatan</h2>
          <p className="text-xs text-brown-500">
            Pembayaran tunai & transfer • Tekan lama data untuk hapus
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setEditingTx(null);
            setModalOpen(true);
          }}
          icon={<Plus className="h-4 w-4" />}
        >
          Catat
        </Button>
      </div>

      {/* Ringkasan Pendapatan */}
      <Card className="border-brown-700 bg-brown-700 text-white">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-beige-200">Total Pendapatan Lunas</p>
            <p className="mt-1 text-2xl font-bold">{formatRupiah(summary.paidTotal)}</p>
          </div>
          <div className="text-right text-[11px]">
            <p className="text-beige-300">Hari Ini: {formatRupiah(summary.todayPaid)}</p>
            <p className="text-beige-300">Bulan Ini: {formatRupiah(summary.monthPaid)}</p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-brown-600 pt-2.5 text-xs">
          <div>
            <p className="text-beige-300">Tunai</p>
            <p className="font-bold">{formatRupiah(summary.cashTotal)}</p>
          </div>
          <div>
            <p className="text-beige-300">Transfer</p>
            <p className="font-bold">{formatRupiah(summary.transferTotal)}</p>
          </div>
          <div>
            <p className="text-beige-300">Belum Lunas</p>
            <p className="font-bold text-amber-200">{formatRupiah(summary.pendingTotal)}</p>
          </div>
        </div>
      </Card>

      {/* Filter Status & Metode */}
      <div className="space-y-2">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {[
            { id: 'all', label: 'Semua Status' },
            { id: 'paid', label: 'Lunas' },
            { id: 'pending', label: 'Belum Lunas' },
            { id: 'refunded', label: 'Dikembalikan' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStatusFilter(item.id as 'all' | PaymentStatus)}
              className={`min-h-[38px] shrink-0 rounded-full border px-3.5 text-xs font-semibold ${
                statusFilter === item.id
                  ? 'border-brown-700 bg-brown-700 text-white'
                  : 'border-beige-200 bg-white text-brown-700'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          {[
            { id: 'all', label: 'Semua Metode' },
            { id: 'cash', label: 'Tunai' },
            { id: 'transfer', label: 'Transfer' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMethodFilter(item.id as 'all' | PaymentMethod)}
              className={`min-h-[36px] rounded-xl border px-3 text-xs font-semibold ${
                methodFilter === item.id
                  ? 'border-brown-500 bg-beige-100 text-brown-900'
                  : 'border-beige-200 bg-white text-brown-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Daftar Riwayat Pembayaran */}
      {filteredList.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-6 w-6" />}
          title="Belum ada transaksi"
          description="Riwayat pembayaran dari pesanan atau pencatatan langsung akan tampil di sini."
        />
      ) : (
        <div className="space-y-2.5">
          {filteredList.map((tx) => (
            <Card
              key={tx.id}
              onClick={() => {
                setEditingTx(tx);
                setModalOpen(true);
              }}
              onLongPress={() => setActionTx(tx)}
              className="space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-brown-900">
                    {tx.booking
                      ? `${tx.booking.customer_name} • ${tx.booking.booking_code}`
                      : 'Transaksi Langsung'}
                  </p>
                  <p className="truncate text-xs text-brown-500">
                    {tx.booking?.service_name || tx.notes || 'Pembayaran layanan'}
                  </p>
                </div>
                <PaymentStatusBadge status={tx.payment_status} />
              </div>

              <div className="flex items-center justify-between border-t border-beige-100 pt-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brown-600">
                  {tx.payment_method === 'cash' ? (
                    <Banknote className="h-4 w-4 text-emerald-700" />
                  ) : (
                    <CreditCard className="h-4 w-4 text-sky-700" />
                  )}
                  {PAYMENT_METHOD_LABEL[tx.payment_method]}
                </span>
                <span className="text-base font-bold text-brown-900">
                  {formatRupiah(tx.amount)}
                </span>
              </div>

              <p className="text-[11px] text-brown-400">
                {tx.paid_at
                  ? `Dibayar: ${formatDateTimeIndo(tx.paid_at)}`
                  : `Dicatat: ${formatDateTimeIndo(tx.created_at)}`}
              </p>
            </Card>
          ))}
        </div>
      )}

      <TransactionModal
        open={modalOpen}
        transaction={editingTx}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
        onDelete={handleDelete}
      />

      <ActionSheetModal
        open={Boolean(actionTx)}
        title={
          actionTx?.booking
            ? `${actionTx.booking.customer_name} • ${actionTx.booking.booking_code}`
            : 'Transaksi Langsung'
        }
        subtitle={actionTx ? formatRupiah(actionTx.amount) : undefined}
        onClose={() => setActionTx(null)}
        onEdit={() => {
          if (actionTx) {
            setEditingTx(actionTx);
            setModalOpen(true);
          }
        }}
        onMarkPaid={
          actionTx && actionTx.payment_status !== 'paid'
            ? () => handleMarkPaid(actionTx)
            : undefined
        }
        onDelete={async () => {
          if (actionTx) await handleDelete(actionTx.id);
        }}
        deleteLabel="Hapus Transaksi"
      />
    </div>
  );
}
