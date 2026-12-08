import { useCallback, useState } from 'react';
import { Clock, Edit3, HandHeart, Plus, Trash2 } from 'lucide-react';
import { ServiceFormModal } from '../components/services/ServiceFormModal';
import { ActionSheetModal } from '../components/ui/ActionSheetModal';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { LoadingState } from '../components/ui/LoadingState';
import { useAsyncData } from '../hooks/useAsyncData';
import { useToast } from '../hooks/useToast';
import {
  serviceCatalogService,
  type ServiceFormInput,
} from '../services/serviceCatalogService';
import type { ServiceItem } from '../types/database';
import { formatRupiah } from '../utils/format';

export function ServicesPage() {
  const { showToast } = useToast();
  const [formOpen, setFormOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionService, setActionService] = useState<ServiceItem | null>(null);

  const fetcher = useCallback(() => serviceCatalogService.listServices(), []);
  const { data, loading, error, refresh } = useAsyncData(fetcher);

  const handleSave = async (input: ServiceFormInput, existingId?: string) => {
    if (existingId) {
      await serviceCatalogService.updateService(existingId, input);
      showToast('Layanan berhasil diperbarui.', 'success');
    } else {
      await serviceCatalogService.createService(input);
      showToast('Layanan baru berhasil ditambahkan.', 'success');
    }
    await refresh();
  };

  const handleDelete = async (service: ServiceItem) => {
    const confirmed = window.confirm(
      `Hapus layanan "${service.name}"? Riwayat pesanan lama tetap tersimpan.`
    );
    if (!confirmed) return;

    setDeletingId(service.id);
    try {
      await serviceCatalogService.deleteService(service.id);
      showToast('Layanan berhasil dihapus.', 'success');
      await refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus layanan.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  if (loading && !data) {
    return <LoadingState message="Memuat daftar layanan..." />;
  }

  if (error && !data) {
    return <ErrorState message={error} onRetry={refresh} />;
  }

  const services = data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-brown-900">Katalog Layanan</h2>
          <p className="text-xs text-brown-500">Atur jenis pijat, tarif, durasi, dan foto</p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setEditingService(null);
            setFormOpen(true);
          }}
          icon={<Plus className="h-4 w-4" />}
        >
          Tambah
        </Button>
      </div>

      {services.length === 0 ? (
        <EmptyState
          icon={<HandHeart className="h-6 w-6" />}
          title="Belum ada layanan pijat"
          description="Tambahkan layanan pijat homecare pertama Anda beserta harga dan durasinya."
          action={
            <Button
              size="sm"
              onClick={() => {
                setEditingService(null);
                setFormOpen(true);
              }}
              icon={<Plus className="h-4 w-4" />}
            >
              Tambah Layanan
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {services.map((service) => (
            <Card
              key={service.id}
              onLongPress={() => setActionService(service)}
              className="space-y-3"
            >
              <div className="flex gap-3.5">
                {service.image_url ? (
                  <img
                    src={service.image_url}
                    alt={service.name}
                    className="h-20 w-20 shrink-0 rounded-2xl border border-beige-200 object-cover"
                  />
                ) : (
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-beige-100 text-brown-600">
                    <HandHeart className="h-7 w-7" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="truncate text-base font-bold text-brown-900">
                      {service.name}
                    </h3>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        service.is_active
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-stone-200 text-stone-600'
                      }`}
                    >
                      {service.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>

                  <p className="mt-1 text-sm font-bold text-brown-700">
                    {formatRupiah(service.price)}
                  </p>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-brown-500">
                    <Clock className="h-3.5 w-3.5" />
                    {service.duration_minutes} menit
                  </p>
                </div>
              </div>

              {service.description && (
                <p className="text-xs leading-relaxed text-brown-600">{service.description}</p>
              )}

              <div className="grid grid-cols-2 gap-2.5 border-t border-beige-100 pt-2.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setEditingService(service);
                    setFormOpen(true);
                  }}
                  icon={<Edit3 className="h-4 w-4" />}
                >
                  Edit
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  loading={deletingId === service.id}
                  onClick={() => handleDelete(service)}
                  className="border-red-200 text-red-700 hover:bg-red-50"
                  icon={<Trash2 className="h-4 w-4" />}
                >
                  Hapus
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ServiceFormModal
        open={formOpen}
        initialService={editingService}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
      />

      <ActionSheetModal
        open={Boolean(actionService)}
        title={actionService?.name || ''}
        subtitle={actionService ? formatRupiah(actionService.price) : undefined}
        onClose={() => setActionService(null)}
        onEdit={() => {
          if (actionService) {
            setEditingService(actionService);
            setFormOpen(true);
          }
        }}
        onDelete={async () => {
          if (actionService) {
            await serviceCatalogService.deleteService(actionService.id);
            showToast('Layanan berhasil dihapus.', 'success');
            await refresh();
          }
        }}
        deleteLabel="Hapus Layanan"
      />
    </div>
  );
}
