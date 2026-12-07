import { requireSupabase } from '../config/supabase';
import type { BusinessSettings } from '../types/database';

export const settingsService = {
  async getBusinessSettings(): Promise<BusinessSettings | null> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('business_settings')
      .select('*')
      .limit(1)
      .maybeSingle();

    if (error) throw new Error(`Gagal memuat profil usaha: ${error.message}`);
    return (data as BusinessSettings | null) ?? null;
  },

  async saveBusinessSettings(
    input: Omit<BusinessSettings, 'id' | 'created_at' | 'updated_at'>,
    existingId?: string
  ): Promise<BusinessSettings> {
    const sb = requireSupabase();

    const payload = {
      business_name: input.business_name.trim(),
      therapist_name: input.therapist_name.trim(),
      whatsapp_number: input.whatsapp_number.trim(),
      service_areas: input.service_areas.map((s) => s.trim()).filter(Boolean),
      address: input.address.trim(),
      description: input.description.trim(),
      booking_buffer_minutes: input.booking_buffer_minutes,
      booking_web_url: (input.booking_web_url || '').trim(),
    };

    if (existingId) {
      const { data, error } = await sb
        .from('business_settings')
        .update(payload)
        .eq('id', existingId)
        .select()
        .single();
      if (error) throw new Error(`Gagal menyimpan profil usaha: ${error.message}`);
      return data as BusinessSettings;
    }

    const { data, error } = await sb
      .from('business_settings')
      .insert(payload)
      .select()
      .single();
    if (error) throw new Error(`Gagal membuat profil usaha: ${error.message}`);
    return data as BusinessSettings;
  },
};
