import React, { useState } from 'react';
import { Eye, EyeOff, Flower2, Lock, Mail, Database } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { useAuth } from '../hooks/useAuth';

export function LoginPage() {
  const { signIn, configured, error: authError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Masukkan email dan kata sandi admin.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await signIn(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login gagal. Periksa kembali akun Anda.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col justify-center bg-cream-100 px-5 py-8 safe-top safe-bottom">
      <div className="mb-7 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-brown-700 text-cream-100 shadow-card">
          <Flower2 className="h-8 w-8" />
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-brown-900">HomeCare Admin</h1>
        <p className="mt-1 text-sm text-brown-600">
          Panel pengelola bisnis pijat homecare (terapis tunggal)
        </p>
      </div>

      {!configured ? (
        <Card className="space-y-3 border-amber-200 bg-white">
          <div className="flex items-center gap-2.5 text-amber-800">
            <Database className="h-5 w-5 shrink-0" />
            <h2 className="text-base font-bold">Konfigurasi Supabase Diperlukan</h2>
          </div>
          <p className="text-sm leading-relaxed text-brown-700">
            Aplikasi ini terhubung langsung ke database Supabase tanpa data dummy. Silakan lengkapi
            konfigurasi berikut sebelum build atau menjalankan aplikasi:
          </p>
          <ol className="list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-brown-700">
            <li>
              Salin file <code className="rounded bg-beige-100 px-1.5 py-0.5">.env.example</code>{' '}
              menjadi <code className="rounded bg-beige-100 px-1.5 py-0.5">.env</code>.
            </li>
            <li>
              Isi <code className="rounded bg-beige-100 px-1.5 py-0.5">VITE_SUPABASE_URL</code> dan{' '}
              <code className="rounded bg-beige-100 px-1.5 py-0.5">VITE_SUPABASE_ANON_KEY</code>{' '}
              (jangan pernah gunakan service role key).
            </li>
            <li>
              Jalankan script{' '}
              <code className="rounded bg-beige-100 px-1.5 py-0.5">supabase/schema.sql</code> di
              SQL Editor Supabase, lalu buat user admin pada menu Authentication Supabase.
            </li>
          </ol>
        </Card>
      ) : (
        <Card className="p-5 shadow-card">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-brown-900">Masuk sebagai Admin</h2>
              <p className="text-xs text-brown-500">
                Gunakan akun Supabase Auth yang terdaftar sebagai admin.
              </p>
            </div>

            {(error || authError) && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">
                {error || authError}
              </div>
            )}

            <div className="relative">
              <Input
                label="Email Admin"
                type="email"
                autoComplete="email"
                placeholder="admin@homecaremassage.id"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-11"
                required
              />
              <Mail className="pointer-events-none absolute left-4 top-[42px] h-5 w-5 text-brown-400" />
            </div>

            <div className="relative">
              <Input
                label="Kata Sandi"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Masukkan kata sandi"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-11 pr-12"
                required
              />
              <Lock className="pointer-events-none absolute left-4 top-[42px] h-5 w-5 text-brown-400" />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2 top-[34px] flex h-10 w-10 items-center justify-center rounded-xl text-brown-500 hover:bg-cream-100"
                aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>

            <Button type="submit" fullWidth size="lg" loading={submitting}>
              Masuk ke Dashboard
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
