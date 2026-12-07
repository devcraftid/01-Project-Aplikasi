import { requireSupabase } from '../config/supabase';
import type { ServiceItem } from '../types/database';

const BUCKET_NAME = 'service-images';

export interface ServiceFormInput {
  name: string;
  description: string;
  duration_minutes: number;
  price: number;
  is_active: boolean;
  image_url: string | null;
}

export const serviceCatalogService = {
  async listServices(): Promise<ServiceItem[]> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('services')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw new Error(`Gagal memuat daftar layanan: ${error.message}`);
    return (data ?? []) as ServiceItem[];
  },

  async uploadServicePhoto(file: File): Promise<string> {
    const sb = requireSupabase();
    const maxBytes = 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      throw new Error('Ukuran foto maksimal 5 MB.');
    }

    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const fileName = `service-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const { error: uploadError } = await sb.storage.from(BUCKET_NAME).upload(fileName, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || 'image/jpeg',
    });

    if (uploadError) {
      throw new Error(`Gagal mengunggah foto: ${uploadError.message}`);
    }

    const { data } = sb.storage.from(BUCKET_NAME).getPublicUrl(fileName);
    return data.publicUrl;
  },

  async createService(input: ServiceFormInput): Promise<ServiceItem> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('services')
      .insert({
        name: input.name.trim(),
        description: input.description.trim(),
        duration_minutes: input.duration_minutes,
        price: input.price,
        is_active: input.is_active,
        image_url: input.image_url,
      })
      .select()
      .single();

    if (error) throw new Error(`Gagal menambahkan layanan: ${error.message}`);
    return data as ServiceItem;
  },

  async updateService(id: string, input: ServiceFormInput): Promise<ServiceItem> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('services')
      .update({
        name: input.name.trim(),
        description: input.description.trim(),
        duration_minutes: input.duration_minutes,
        price: input.price,
        is_active: input.is_active,
        image_url: input.image_url,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw new Error(`Gagal memperbarui layanan: ${error.message}`);
    return data as ServiceItem;
  },

  async deleteService(id: string): Promise<void> {
    const sb = requireSupabase();
    const { error } = await sb.from('services').delete().eq('id', id);
    if (error) throw new Error(`Gagal menghapus layanan: ${error.message}`);
  },
};
