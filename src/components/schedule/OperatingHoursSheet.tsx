import { useEffect, useState } from 'react';
import type { OperatingHour } from '../../types/database';
import { DAY_NAMES_ID, formatTimeShort } from '../../utils/format';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface OperatingHoursSheetProps {
  open: boolean;
  onClose: () => void;
  operatingHours: OperatingHour[];
  onSave: (
    hours: Pick<OperatingHour, 'day_of_week' | 'is_open' | 'open_time' | 'close_time'>[]
  ) => Promise<void>;
}

const ORDERED_DAYS = [1, 2, 3, 4, 5, 6, 0];

export function OperatingHoursSheet({
  open,
  onClose,
  operatingHours,
  onSave,
}: OperatingHoursSheetProps) {
  const [rows, setRows] = useState<
    Pick<OperatingHour, 'day_of_week' | 'is_open' | 'open_time' | 'close_time'>[]
  >([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const mapped = ORDERED_DAYS.map((dow) => {
      const existing = operatingHours.find((o) => o.day_of_week === dow);
      return {
        day_of_week: dow,
        is_open: existing ? existing.is_open : dow !== 0,
        open_time: existing ? formatTimeShort(existing.open_time) : '08:00',
        close_time: existing ? formatTimeShort(existing.close_time) : '20:00',
      };
    });
    setRows(mapped);
    setError(null);
  }, [open, operatingHours]);

  const updateRow = (
    dow: number,
    patch: Partial<Pick<OperatingHour, 'is_open' | 'open_time' | 'close_time'>>
  ) => {
    setRows((prev) =>
      prev.map((r) => (r.day_of_week === dow ? { ...r, ...patch } : r))
    );
  };

  const handleSave = async () => {
    for (const r of rows) {
      if (r.is_open && r.close_time <= r.open_time) {
        setError(`Jam tutup hari ${DAY_NAMES_ID[r.day_of_week]} harus lebih akhir dari jam buka.`);
        return;
      }
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(rows);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan jam operasional.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Jam Operasional Mingguan"
      subtitle="Atur hari kerja dan jam layanan terapis"
    >
      <div className="space-y-3">
        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </div>
        )}

        {rows.map((row) => (
          <div
            key={row.day_of_week}
            className="rounded-2xl border border-beige-200 bg-white p-3.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-brown-900">
                {DAY_NAMES_ID[row.day_of_week]}
              </span>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-brown-700">
                <input
                  type="checkbox"
                  checked={row.is_open}
                  onChange={(e) => updateRow(row.day_of_week, { is_open: e.target.checked })}
                  className="h-5 w-5 rounded border-beige-300 text-brown-700 focus:ring-brown-600"
                />
                {row.is_open ? 'Buka' : 'Tutup'}
              </label>
            </div>

            {row.is_open && (
              <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                <div>
                  <span className="mb-1 block text-[11px] font-medium text-brown-500">
                    Jam Buka
                  </span>
                  <input
                    type="time"
                    value={row.open_time}
                    onChange={(e) => updateRow(row.day_of_week, { open_time: e.target.value })}
                    className="min-h-[42px] w-full rounded-xl border border-beige-300 bg-cream-50 px-3 text-sm text-brown-900"
                  />
                </div>
                <div>
                  <span className="mb-1 block text-[11px] font-medium text-brown-500">
                    Jam Tutup
                  </span>
                  <input
                    type="time"
                    value={row.close_time}
                    onChange={(e) => updateRow(row.day_of_week, { close_time: e.target.value })}
                    className="min-h-[42px] w-full rounded-xl border border-beige-300 bg-cream-50 px-3 text-sm text-brown-900"
                  />
                </div>
              </div>
            )}
          </div>
        ))}

        <Button fullWidth onClick={handleSave} loading={saving}>
          Simpan Jam Operasional
        </Button>
      </div>
    </Modal>
  );
}
