import React, { useState } from 'react';
import { CalendarOff, Trash2 } from 'lucide-react';
import type { Holiday } from '../../types/database';
import { formatDateIndo, getTodayDateString } from '../../utils/format';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';

interface HolidayModalProps {
  open: boolean;
  onClose: () => void;
  holidays: Holiday[];
  onAdd: (date: string, reason: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function HolidayModal({ open, onClose, holidays, onAdd, onDelete }: HolidayModalProps) {
  const [date, setDate] = useState(getTodayDateString());
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) return;
    setBusy(true);
    setError(null);
    try {
      await onAdd(date, reason);
      setReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah hari libur.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Pengaturan Hari Libur"
      subtitle="Tanggal libur otomatis memblokir pesanan baru"
    >
      <div className="space-y-4">
        <form onSubmit={handleAdd} className="space-y-3 rounded-2xl border border-beige-200 bg-white p-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
              {error}
            </div>
          )}
          <Input
            label="Tanggal Libur"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
          <Input
            label="Keterangan"
            placeholder="Contoh: Libur Hari Raya / Cuti Pribadi"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <Button type="submit" fullWidth loading={busy}>
            Tambah Hari Libur
          </Button>
        </form>

        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-brown-500">
            Daftar Hari Libur ({holidays.length})
          </h4>
          {holidays.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-beige-300 p-4 text-center text-sm text-brown-500">
              Belum ada hari libur yang dijadwalkan.
            </p>
          ) : (
            holidays.map((h) => (
              <div
                key={h.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-beige-200 bg-white p-3.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <CalendarOff className="h-5 w-5 shrink-0 text-red-600" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-brown-900">
                      {formatDateIndo(h.holiday_date)}
                    </p>
                    <p className="truncate text-xs text-brown-500">{h.reason}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDelete(h.id)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-red-600 hover:bg-red-50"
                  aria-label="Hapus hari libur"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
}
