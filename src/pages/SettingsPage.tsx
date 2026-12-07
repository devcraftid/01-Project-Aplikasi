import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  KeyRound,
  LogOut,
  MapPin,
  Plus,
  Share2,
  Store,
  UserCheck,
  Volume2,
  X,
} from 'lucide-react';
import { OperatingHoursSheet } from '../components/schedule/OperatingHoursSheet';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ErrorState } from '../components/ui/ErrorState';
import { Input, Textarea } from '../components/ui/Input';
import { LoadingState } from '../components/ui/LoadingState';
import { useAsyncData } from '../hooks/useAsyncData';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { authService } from '../services/authService';
import { notificationService } from '../services/notificationService';
import { orderAlertService } from '../services/orderAlertService';
import { scheduleService } from '../services/scheduleService';
import { settingsService } from '../services/settingsService';
import type { OperatingHour } from '../types/database';
import { buildWhatsappUrl } from '../utils/format';

interface SettingsPageProps {
  onBusinessNameUpdated: (name: string) => void;
  onBookingWebUrlUpdated: (url: string) => void;
}

export function SettingsPage({
  onBusinessNameUpdated,
  onBookingWebUrlUpdated,
}: SettingsPageProps) {
  const { admin, session, signOut, refreshAdmin } = useAuth();
  const { showToast } = useToast();

  const fetcher = useCallback(async () => {
    const [settings, operatingHours] = await Promise.all([
      settingsService.getBusinessSettings(),
      scheduleService.getOperatingHours(),
    ]);
    return { settings, operatingHours };
  }, []);

  const { data, loading, error, refresh } = useAsyncData(fetcher);

  // Form Profil Usaha
  const [businessName, setBusinessName] = useState('HomeCare Massage');
  const [therapistName, setTherapistName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [bufferMinutes, setBufferMinutes] = useState('30');
  const [bookingWebUrl, setBookingWebUrl] = useState('');
  const [serviceAreas, setServiceAreas] = useState<string[]>([]);
  const [newArea, setNewArea] = useState('');
  const [savingBusiness, setSavingBusiness] = useState(false);

  // Form Akun Admin
  const [adminFullName, setAdminFullName] = useState(admin?.full_name ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Jam operasional & FCM & baterai latar belakang
  const [hoursOpen, setHoursOpen] = useState(false);
  const [fcmStatus, setFcmStatus] = useState<string | null>(null);
  const [batteryUnrestricted, setBatteryUnrestricted] = useState<boolean>(true);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    void orderAlertService.isIgnoringBatteryOptimizations().then(setBatteryUnrestricted);
  }, []);

  useEffect(() => {
    if (data?.settings) {
      setBusinessName(data.settings.business_name);
      setTherapistName(data.settings.therapist_name);
      setWhatsappNumber(data.settings.whatsapp_number);
      setAddress(data.settings.address);
      setDescription(data.settings.description);
      setBufferMinutes(String(data.settings.booking_buffer_minutes));
      setBookingWebUrl(data.settings.booking_web_url || '');
      setServiceAreas(data.settings.service_areas || []);
    }
  }, [data?.settings]);

  useEffect(() => {
    if (admin?.full_name) {
      setAdminFullName(admin.full_name);
    }
  }, [admin?.full_name]);

  const handleAddArea = () => {
    const clean = newArea.trim();
    if (!clean) return;
    if (!serviceAreas.includes(clean)) {
      setServiceAreas((prev) => [...prev, clean]);
    }
    setNewArea('');
  };

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName.trim()) {
      showToast('Nama usaha wajib diisi.', 'error');
      return;
    }

    setSavingBusiness(true);
    try {
      const saved = await settingsService.saveBusinessSettings(
        {
          business_name: businessName,
          therapist_name: therapistName,
          whatsapp_number: whatsappNumber,
          service_areas: serviceAreas,
          address,
          description,
          booking_buffer_minutes: Math.max(0, Number(bufferMinutes) || 0),
          booking_web_url: bookingWebUrl,
        },
        data?.settings?.id
      );
      onBusinessNameUpdated(saved.business_name);
      onBookingWebUrlUpdated(saved.booking_web_url);
      showToast('Profil usaha & area pelayanan disimpan.', 'success');
      await refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan profil.', 'error');
    } finally {
      setSavingBusiness(false);
    }
  };

  const handleSaveHours = async (
    hours: Pick<OperatingHour, 'day_of_week' | 'is_open' | 'open_time' | 'close_time'>[]
  ) => {
    await scheduleService.saveOperatingHours(hours);
    showToast('Jam operasional diperbarui.', 'success');
    await refresh();
  };

  const handleUpdateAdminName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminFullName.trim()) return;
    setSavingAdmin(true);
    try {
      await authService.updateAdminProfile(adminFullName);
      await refreshAdmin();
      showToast('Nama akun admin diperbarui.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui akun.', 'error');
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      showToast('Kata sandi baru minimal 6 karakter.', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      await authService.updatePassword(newPassword);
      setNewPassword('');
      showToast('Kata sandi berhasil diubah.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah kata sandi.', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleCheckFcm = async () => {
    if (!session?.user.id) return;
    const res = await notificationService.registerAndroidPush(session.user.id);
    if (res.token) {
      setFcmStatus('Aktif (Token perangkat tersimpan di database)');
      showToast('Push notification Android aktif.', 'success');
    } else {
      setFcmStatus(res.note || 'Belum aktif');
      showToast(res.note || 'FCM belum aktif.', 'info');
    }
  };

  const handleLogout = async () => {
    const ok = window.confirm('Keluar dari akun Admin HomeCare?');
    if (!ok) return;
    setLoggingOut(true);
    try {
      await signOut();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal keluar.', 'error');
      setLoggingOut(false);
    }
  };

  if (loading && !data) {
    return <LoadingState message="Memuat pengaturan usaha..." />;
  }

  if (error && !data) {
    return <ErrorState message={error} onRetry={refresh} />;
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-brown-900">Pengaturan</h2>
        <p className="text-xs text-brown-500">Profil usaha tunggal, area layanan, dan akun admin</p>
      </div>

      {/* Profil Usaha & Area Pelayanan */}
      <Card>
        <form onSubmit={handleSaveBusiness} className="space-y-4">
          <div className="flex items-center gap-2 text-brown-900">
            <Store className="h-5 w-5 text-brown-700" />
            <h3 className="text-base font-bold">Profil Usaha & Terapis</h3>
          </div>

          <Input
            label="Nama Usaha"
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            placeholder="Contoh: Serenity HomeCare Massage"
            required
          />

          <Input
            label="Nama Terapis Utama"
            value={therapistName}
            onChange={(e) => setTherapistName(e.target.value)}
            placeholder="Nama terapis tunggal"
          />

          <Input
            label="Nomor WhatsApp Usaha"
            type="tel"
            value={whatsappNumber}
            onChange={(e) => setWhatsappNumber(e.target.value)}
            placeholder="0812xxxxxxxx"
          />

          <Input
            label="Jeda Perjalanan Antar Sesi (Menit)"
            type="number"
            min={0}
            max={180}
            step={5}
            value={bufferMinutes}
            onChange={(e) => setBufferMinutes(e.target.value)}
            helper="Otomatis memberi jeda antar pesanan agar tidak bentrok."
          />

          <Textarea
            label="Alamat Basis Terapis"
            rows={2}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Lokasi awal keberangkatan terapis"
          />

          <Textarea
            label="Deskripsi Singkat Usaha"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Layanan pijat panggilan profesional..."
          />

          <div className="space-y-2 border-t border-beige-100 pt-3">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-brown-800">
              <Globe className="h-4 w-4 text-brown-600" />
              <span>Link Website Booking Pelanggan</span>
            </div>
            <Input
              label="URL Website"
              type="url"
              value={bookingWebUrl}
              onChange={(e) => setBookingWebUrl(e.target.value)}
              placeholder="https://booking.homecareanda.com"
              helper="Simpan link web booking agar mudah dibuka atau dibagikan ke pelanggan."
            />
            {bookingWebUrl.trim() && (
              <div className="grid grid-cols-3 gap-2">
                <a
                  href={bookingWebUrl.trim()}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-brown-700 px-2 text-xs font-semibold text-white"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Buka
                </a>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(bookingWebUrl.trim());
                      showToast('Link website disalin.', 'success');
                    } catch {
                      showToast(bookingWebUrl.trim(), 'info');
                    }
                  }}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-beige-300 bg-white px-2 text-xs font-semibold text-brown-800"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Salin
                </button>
                <a
                  href={buildWhatsappUrl(
                    whatsappNumber || '',
                    `Silakan pesan jadwal pijat HomeCare kami melalui website: ${bookingWebUrl.trim()}`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-emerald-700 px-2 text-xs font-semibold text-white"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Share WA
                </a>
              </div>
            )}
          </div>

          {/* Area Pelayanan */}
          <div className="space-y-2 border-t border-beige-100 pt-3">
            <label className="flex items-center gap-1.5 text-sm font-semibold text-brown-800">
              <MapPin className="h-4 w-4 text-brown-600" />
              Area Pelayanan
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newArea}
                onChange={(e) => setNewArea(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddArea();
                  }
                }}
                placeholder="Tambah kecamatan / kota..."
                className="min-h-[44px] flex-1 rounded-2xl border border-beige-300 bg-white px-3.5 text-sm text-brown-900"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleAddArea}
                icon={<Plus className="h-4 w-4" />}
              >
                Tambah
              </Button>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {serviceAreas.length === 0 ? (
                <span className="text-xs text-brown-400">Belum ada area pelayanan ditambahkan.</span>
              ) : (
                serviceAreas.map((area) => (
                  <span
                    key={area}
                    className="inline-flex items-center gap-1.5 rounded-full border border-beige-300 bg-beige-100 px-3 py-1.5 text-xs font-semibold text-brown-900"
                  >
                    {area}
                    <button
                      type="button"
                      onClick={() =>
                        setServiceAreas((prev) => prev.filter((item) => item !== area))
                      }
                      className="rounded-full p-0.5 text-brown-600 hover:bg-beige-200"
                      aria-label={`Hapus area ${area}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>

          <Button type="submit" fullWidth loading={savingBusiness}>
            Simpan Profil Usaha
          </Button>
        </form>
      </Card>

      {/* Jam Operasional */}
      <Card className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-beige-100 text-brown-700">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-brown-900">Jam Operasional</h3>
            <p className="text-xs text-brown-500">Atur hari buka & jam layanan harian</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => setHoursOpen(true)}>
          Atur
        </Button>
      </Card>

      {/* Notifikasi Push FCM */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-beige-100 text-brown-700">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-brown-900">Notifikasi Push Android (FCM)</h3>
              <p className="text-xs text-brown-500">
                {fcmStatus || 'Daftarkan perangkat Android untuk notifikasi latar belakang'}
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={handleCheckFcm}>
            Aktifkan
          </Button>
        </div>
        <div className="space-y-2 border-t border-beige-100 pt-3">
          <Button
            variant="secondary"
            size="sm"
            fullWidth
            onClick={() => void orderAlertService.testVoiceAlert()}
            icon={<Volume2 className="h-4 w-4" />}
          >
            Tes Suara Notifikasi Orderan Masuk
          </Button>
          {!batteryUnrestricted && (
            <Button
              variant="outline"
              size="sm"
              fullWidth
              onClick={async () => {
                await orderAlertService.requestIgnoreBatteryOptimizations();
                setTimeout(() => {
                  void orderAlertService
                    .isIgnoringBatteryOptimizations()
                    .then(setBatteryUnrestricted);
                }, 1500);
              }}
            >
              Izinkan Jalan di Latar Belakang (Bebas Hemat Baterai)
            </Button>
          )}
        </div>
      </Card>

      {/* Pengaturan Akun Admin */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2 text-brown-900">
          <UserCheck className="h-5 w-5 text-brown-700" />
          <div>
            <h3 className="text-base font-bold">Akun Admin</h3>
            <p className="text-xs text-brown-500">{admin?.email || session?.user.email}</p>
          </div>
        </div>

        <form onSubmit={handleUpdateAdminName} className="space-y-3">
          <Input
            label="Nama Tampilan Admin"
            value={adminFullName}
            onChange={(e) => setAdminFullName(e.target.value)}
            required
          />
          <Button type="submit" variant="secondary" fullWidth loading={savingAdmin}>
            Perbarui Nama Admin
          </Button>
        </form>

        <form onSubmit={handleUpdatePassword} className="space-y-3 border-t border-beige-100 pt-3">
          <Input
            label="Ubah Kata Sandi"
            type="password"
            placeholder="Minimal 6 karakter"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <Button
            type="submit"
            variant="outline"
            fullWidth
            loading={savingPassword}
            icon={<KeyRound className="h-4 w-4" />}
          >
            Simpan Kata Sandi Baru
          </Button>
        </form>
      </Card>

      {/* Logout */}
      <Button
        variant="danger"
        fullWidth
        loading={loggingOut}
        onClick={handleLogout}
        icon={<LogOut className="h-4 w-4" />}
      >
        Keluar (Logout)
      </Button>

      <OperatingHoursSheet
        open={hoursOpen}
        onClose={() => setHoursOpen(false)}
        operatingHours={data?.operatingHours ?? []}
        onSave={handleSaveHours}
      />
    </div>
  );
}
