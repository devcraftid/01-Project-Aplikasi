import React, { useState } from 'react';
import { Coffee, Trash2 } from 'lucide-react';
import type { BreakTime } from '../../types/database';
import {
  DAY_NAMES_ID,
  formatDateShortIndo,
  formatTimeShort,
  getTodayDateString,
} from '../../utils/format';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/Input';
import { Modal } from '../ui/Modal';

interface BreakTimeModalProps {
  open: boolean;
  onClose: () => void;
  breakTimes: BreakTime[];
  onAdd: (input: {
    title: string;
    is_recurring: boolean;
    day_of_week: number | null;
    specific_date: string | null;
    start_time: string;
    end_time: string;
  }) => Promise<void>;
  onToggle: (id: string, isActive: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function BreakTimeModal({
  open,
  onClose,
  breakTimes,
  onAdd,
  onToggle,
  onDelete,
}: BreakTimeModalProps) {
  const [title, setTitle] = useState('Istirahat Siang');
  const [isRecurring, setIsRecurring] = useState(true);
  const [dayOfWeek, setDayOfWeek] = useState<string>('all');
  const [specificDate, setSpecificDate] = useState(getTodayDateString());
  const [startTime, setStartTime] = useState('12:00');
  const [endTime, setEndTime] = useState('13:00');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (endTime <= startTime) {
      setError('Jam selesai istirahat harus lebih akhir dari jam mulai.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onAdd({
        title,
        is_recurring: isRecurring,
        day_of_week: isRecurring && dayOfWeek !== 'all' ? Number(dayOfWeek) : null,
        specific_date: isRecurring ? null : specificDate,
        start_time: startTime,
        end_time: endTime,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah waktu istirahat.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Pengaturan Waktu Istirahat"
      subtitle="Slot istirahat mencegah pesanan masuk di jam tersebut"
    >
      <div className="space-y-4">
        <form onSubmit={handleAdd} className="space-y-3 rounded-2xl border border-beige-200 bg-white p-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
              {error}
            </div>
          )}
          <Input
            label="Nama Jadwal Istirahat"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Istirahat & Sholat"
            required
          />

          <Select
            label="Pola Pengulangan"
            value={isRecurring ? 'recurring' : 'once'}
            onChange={(e) => setIsRecurring(e.target.value === 'recurring')}
          >
            <option value="recurring">Berulang Mingguan / Setiap Hari</option>
            <option value="once">Tanggal Tertentu Saja</option>
          </Select>

          {isRecurring ? (
            <Select
              label="Hari"
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(e.target.value)}
            >
              <option value="all">Setiap Hari</option>
              {DAY_NAMES_ID.map((name, idx) => (
                <option key={name} value={String(idx)}>
                  Setiap {name}
                </option>
              ))}
            </Select>
          ) : (
            <Input
              label="Tanggal"
              type="date"
              value={specificDate}
              onChange={(e) => setSpecificDate(e.target.value)}
              required
            />
          )}

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Jam Mulai"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              required
            />
            <Input
              label="Jam Selesai"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              required
            />
          </div>

          <Button type="submit" fullWidth loading={busy}>
            Simpan Waktu Istirahat
          </Button>
        </form>

        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-brown-500">
            Daftar Waktu Istirahat ({breakTimes.length})
          </h4>
          {breakTimes.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-beige-300 p-4 text-center text-sm text-brown-500">
              Belum ada waktu istirahat.
            </p>
          ) : (
            breakTimes.map((br) => (
              <div
                key={br.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-beige-200 bg-white p-3.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Coffee className="h-5 w-5 shrink-0 text-brown-600" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-brown-900">{br.title}</p>
                    <p className="text-xs text-brown-500">
                      {formatTimeShort(br.start_time)} - {formatTimeShort(br.end_time)} •{' '}
                      {br.is_recurring
                        ? br.day_of_week === null
                          ? 'Setiap hari'
                          : `Setiap ${DAY_NAMES_ID[br.day_of_week]}`
                        : formatDateShortIndo(br.specific_date || '')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggle(br.id, !br.is_active)}
                    className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold ${
                      br.is_active
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-stone-200 text-stone-600'
                    }`}
                  >
                    {br.is_active ? 'Aktif' : 'Nonaktif'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(br.id)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-red-600 hover:bg-red-50"
                    aria-label="Hapus waktu istirahat"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
}
