import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { PaymentMethod, PaymentStatus, Transaction } from '../../types/database';
import { Button } from '../ui/Button';
import { Input, Select, Textarea } from '../ui/Input';
import { Modal } from '../ui/Modal';

interface TransactionModalProps {
  open: boolean;
  transaction: Transaction | null;
  onClose: () => void;
  onSave: (
    payload: {
      amount: number;
      payment_method: PaymentMethod;
      payment_status: PaymentStatus;
      notes: string;
      existing_paid_at?: string | null;
    },
    existingId?: string
  ) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export function TransactionModal({
  open,
  transaction,
  onClose,
  onSave,
  onDelete,
}: TransactionModalProps) {
  const [amount, setAmount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('paid');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (transaction) {
      setAmount(String(transaction.amount));
      setPaymentMethod(transaction.payment_method);
      setPaymentStatus(transaction.payment_status);
      setNotes(transaction.notes || '');
    } else {
      setAmount('');
      setPaymentMethod('cash');
      setPaymentStatus('paid');
      setNotes('');
    }
    setConfirmDelete(false);
    setError(null);
  }, [open, transaction]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      setError('Nominal pembayaran tidak valid.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(
        {
          amount: parsedAmount,
          payment_method: paymentMethod,
          payment_status: paymentStatus,
          notes,
          existing_paid_at: transaction?.paid_at ?? null,
        },
        transaction?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!transaction || !onDelete) return;
    setDeleting(true);
    setError(null);
    try {
      await onDelete(transaction.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus transaksi.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={transaction ? 'Perbarui Pembayaran' : 'Catat Transaksi Baru'}
      subtitle={
        transaction?.booking
          ? `${transaction.booking.booking_code} • ${transaction.booking.customer_name}`
          : 'Pencatatan pembayaran langsung'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </div>
        )}

        <Input
          label="Nominal (Rp)"
          type="number"
          min={0}
          step={1000}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
        />

        <div className="grid grid-cols-2 gap-3">
          <Select
            label="Metode Pembayaran"
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
          >
            <option value="cash">Tunai</option>
            <option value="transfer">Transfer Bank</option>
          </Select>

          <Select
            label="Status Pembayaran"
            value={paymentStatus}
            onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
          >
            <option value="pending">Belum Lunas</option>
            <option value="paid">Lunas</option>
            <option value="refunded">Dikembalikan</option>
          </Select>
        </div>

        <Textarea
          label="Catatan Pembayaran"
          rows={2}
          placeholder="Contoh: Transfer BCA a.n. Budi / Lunas tunai di tempat"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />

        <Button type="submit" fullWidth loading={saving} disabled={deleting}>
          Simpan Pembayaran
        </Button>

        {transaction && onDelete && !confirmDelete && (
          <Button
            type="button"
            variant="outline"
            fullWidth
            disabled={saving}
            onClick={() => setConfirmDelete(true)}
            className="border-red-200 text-red-700 hover:bg-red-50"
            icon={<Trash2 className="h-4 w-4" />}
          >
            Hapus Transaksi
          </Button>
        )}

        {confirmDelete && (
          <div className="space-y-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5">
            <p className="text-xs font-semibold text-red-900">
              Yakin ingin menghapus riwayat transaksi ini?
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                loading={deleting}
                onClick={handleDelete}
              >
                Ya, Hapus
              </Button>
            </div>
          </div>
        )}
      </form>
    </Modal>
  );
}
