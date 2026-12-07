import React, { useEffect, useState } from 'react';
import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import {
  serviceCatalogService,
  type ServiceFormInput,
} from '../../services/serviceCatalogService';
import type { ServiceItem } from '../../types/database';
import { Button } from '../ui/Button';
import { Input, Textarea } from '../ui/Input';
import { Modal } from '../ui/Modal';

interface ServiceFormModalProps {
  open: boolean;
  initialService: ServiceItem | null;
  onClose: () => void;
  onSave: (input: ServiceFormInput, existingId?: string) => Promise<void>;
}

export function ServiceFormModal({
  open,
  initialService,
  onClose,
  onSave,
}: ServiceFormModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [price, setPrice] = useState('150000');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isActive, setIsActive] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialService) {
      setName(initialService.name);
      setDescription(initialService.description);
      setDurationMinutes(String(initialService.duration_minutes));
      setPrice(String(initialService.price));
      setImageUrl(initialService.image_url);
      setIsActive(initialService.is_active);
    } else {
      setName('');
      setDescription('');
      setDurationMinutes('60');
      setPrice('150000');
      setImageUrl(null);
      setIsActive(true);
    }
    setError(null);
  }, [open, initialService]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const publicUrl = await serviceCatalogService.uploadServicePhoto(file);
      setImageUrl(publicUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah foto layanan.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedDuration = Number(durationMinutes);
    const parsedPrice = Number(price);

    if (!name.trim()) {
      setError('Nama layanan wajib diisi.');
      return;
    }
    if (!Number.isFinite(parsedDuration) || parsedDuration < 15 || parsedDuration > 480) {
      setError('Durasi layanan harus antara 15 sampai 480 menit.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError('Harga layanan tidak valid.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(
        {
          name,
          description,
          duration_minutes: parsedDuration,
          price: parsedPrice,
          is_active: isActive,
          image_url: imageUrl,
        },
        initialService?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan layanan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialService ? 'Edit Layanan' : 'Tambah Layanan Baru'}
      subtitle="Atur harga, durasi, dan foto layanan pijat"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">
            {error}
          </div>
        )}

        {/* Upload Foto */}
        <div className="space-y-2">
          <span className="block text-sm font-semibold text-brown-800">Foto Layanan</span>
          {imageUrl ? (
            <div className="relative overflow-hidden rounded-2xl border border-beige-200 bg-white">
              <img
                src={imageUrl}
                alt={name || 'Preview layanan'}
                className="h-44 w-full object-cover"
              />
              <button
                type="button"
                onClick={() => setImageUrl(null)}
                className="absolute right-2.5 top-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-red-600 shadow"
                aria-label="Hapus foto"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-beige-300 bg-white px-4 py-6 text-center hover:bg-cream-50">
              {uploading ? (
                <>
                  <Loader2 className="h-7 w-7 animate-spin text-brown-600" />
                  <span className="mt-2 text-xs font-medium text-brown-600">
                    Mengunggah foto...
                  </span>
                </>
              ) : (
                <>
                  <ImagePlus className="h-7 w-7 text-brown-500" />
                  <span className="mt-2 text-sm font-semibold text-brown-800">
                    Pilih Foto Layanan
                  </span>
                  <span className="mt-0.5 text-xs text-brown-500">JPG, PNG, WebP (maks. 5 MB)</span>
                </>
              )}
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
                disabled={uploading}
              />
            </label>
          )}
        </div>

        <Input
          label="Nama Layanan"
          placeholder="Contoh: Pijat Relaksasi Full Body"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Durasi (Menit)"
            type="number"
            min={15}
            max={480}
            step={15}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(e.target.value)}
            required
          />
          <Input
            label="Harga (Rp)"
            type="number"
            min={0}
            step={5000}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
          />
        </div>

        <Textarea
          label="Deskripsi Layanan"
          rows={3}
          placeholder="Manfaat dan detail singkat pijat..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-beige-200 bg-white px-4 py-3">
          <div>
            <p className="text-sm font-bold text-brown-900">Layanan Aktif</p>
            <p className="text-xs text-brown-500">Tampilkan pada pilihan pesanan baru</p>
          </div>
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-5 w-5 rounded border-beige-300 text-brown-700 focus:ring-brown-600"
          />
        </label>

        <Button type="submit" fullWidth loading={saving} disabled={uploading}>
          {initialService ? 'Simpan Perubahan' : 'Tambah Layanan'}
        </Button>
      </form>
    </Modal>
  );
}
