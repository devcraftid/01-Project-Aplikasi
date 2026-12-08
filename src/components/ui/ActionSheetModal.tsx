import { useEffect, useState } from 'react';
import { Check, Edit3, Eye, Trash2 } from 'lucide-react';
import { Button } from './Button';
import { Modal } from './Modal';

interface ActionSheetModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  onView?: () => void;
  onEdit?: () => void;
  onMarkPaid?: () => Promise<void>;
  onDelete: () => Promise<void>;
  deleteLabel?: string;
}

export function ActionSheetModal({
  open,
  title,
  subtitle,
  onClose,
  onView,
  onEdit,
  onMarkPaid,
  onDelete,
  deleteLabel = 'Hapus Data',
}: ActionSheetModalProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmDelete(false);
      setBusy(false);
    }
  }, [open]);

  const handleDelete = async () => {
    setBusy(true);
    try {
      await onDelete();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleMarkPaid = async () => {
    if (!onMarkPaid) return;
    setBusy(true);
    try {
      await onMarkPaid();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={title} subtitle={subtitle}>
      {confirmDelete ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            Data yang dihapus tidak dapat dikembalikan. Yakin ingin menghapus data ini?
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              onClick={() => setConfirmDelete(false)}
              disabled={busy}
            >
              Batal
            </Button>
            <Button
              variant="danger"
              onClick={handleDelete}
              loading={busy}
              icon={<Trash2 className="h-4 w-4" />}
            >
              Ya, Hapus
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {onView && (
            <Button
              variant="outline"
              fullWidth
              onClick={() => {
                onClose();
                onView();
              }}
              icon={<Eye className="h-4 w-4" />}
            >
              Lihat Detail
            </Button>
          )}

          {onEdit && (
            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                onClose();
                onEdit();
              }}
              icon={<Edit3 className="h-4 w-4" />}
            >
              Edit Data
            </Button>
          )}

          {onMarkPaid && (
            <Button
              variant="success"
              fullWidth
              loading={busy}
              onClick={handleMarkPaid}
              icon={<Check className="h-4 w-4" />}
            >
              Tandai Lunas
            </Button>
          )}

          <Button
            variant="danger"
            fullWidth
            disabled={busy}
            onClick={() => setConfirmDelete(true)}
            icon={<Trash2 className="h-4 w-4" />}
          >
            {deleteLabel}
          </Button>
        </div>
      )}
    </Modal>
  );
}
