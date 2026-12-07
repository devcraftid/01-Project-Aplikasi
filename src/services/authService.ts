import { requireSupabase, supabase } from '../config/supabase';
import type { AdminUser } from '../types/database';

export const authService = {
  async getSession() {
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    return data.session;
  },

  async signIn(email: string, password: string) {
    const sb = requireSupabase();
    const { data, error } = await sb.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      if (error.message.toLowerCase().includes('invalid login')) {
        throw new Error('Email atau kata sandi salah.');
      }
      throw new Error(error.message);
    }

    if (!data.user) {
      throw new Error('Gagal memverifikasi akun admin.');
    }

    const admin = await this.ensureAdminAccess(data.user.email ?? '');
    if (!admin) {
      await sb.auth.signOut();
      throw new Error(
        'Akun ini tidak memiliki izin Admin. Hubungi pemilik usaha atau daftarkan UID pada tabel admin_users.'
      );
    }

    return { session: data.session, admin };
  },

  async ensureAdminAccess(fallbackName = 'Admin Terapis'): Promise<AdminUser | null> {
    const sb = requireSupabase();
    const { data: userData } = await sb.auth.getUser();
    const user = userData.user;
    if (!user) return null;

    // Cek apakah sudah terdaftar sebagai admin
    const { data: existing, error: selectErr } = await sb
      .from('admin_users')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (selectErr) {
      throw new Error(`Gagal memeriksa akses admin: ${selectErr.message}`);
    }
    if (existing) {
      return existing as AdminUser;
    }

    // Jika tabel admin_users masih kosong, klaim otomatis sebagai admin tunggal pertama
    const { data: claimed, error: rpcErr } = await sb.rpc('claim_initial_admin', {
      p_full_name: fallbackName || 'Admin Terapis',
    });

    if (rpcErr || !claimed) {
      return null;
    }

    const { data: created } = await sb
      .from('admin_users')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    return (created as AdminUser | null) ?? null;
  },

  async updateAdminProfile(fullName: string) {
    const sb = requireSupabase();
    const { data: userData } = await sb.auth.getUser();
    if (!userData.user) throw new Error('Sesi berakhir, silakan login ulang.');

    const { data, error } = await sb
      .from('admin_users')
      .update({ full_name: fullName.trim() })
      .eq('user_id', userData.user.id)
      .select()
      .single();

    if (error) throw new Error(`Gagal memperbarui profil admin: ${error.message}`);
    return data as AdminUser;
  },

  async updatePassword(newPassword: string) {
    const sb = requireSupabase();
    const { error } = await sb.auth.updateUser({ password: newPassword });
    if (error) throw new Error(`Gagal mengubah kata sandi: ${error.message}`);
  },

  async signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(`Gagal keluar: ${error.message}`);
  },
};
