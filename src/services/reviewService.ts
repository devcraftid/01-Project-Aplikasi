import { requireSupabase } from '../config/supabase';
import type { CustomerReview } from '../types/database';

export const reviewService = {
  async listReviews(): Promise<CustomerReview[]> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('customer_reviews')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes('customer_reviews') || msg.includes('schema cache')) {
        return [];
      }
      throw new Error(error.message);
    }

    return (data ?? []) as CustomerReview[];
  },

  async setVisibility(reviewId: string, isVisible: boolean): Promise<void> {
    const sb = requireSupabase();
    const { error } = await sb
      .from('customer_reviews')
      .update({ is_visible: isVisible })
      .eq('id', reviewId);
    if (error) throw new Error(error.message);
  },

  async deleteReview(reviewId: string): Promise<void> {
    const sb = requireSupabase();
    const { error } = await sb.from('customer_reviews').delete().eq('id', reviewId);
    if (error) throw new Error(error.message);
  },
};
