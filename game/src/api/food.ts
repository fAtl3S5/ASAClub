import { request, getInitData, BASE } from './client';

export type Per100 = { kcal_100: number; protein_100: number; fat_100: number; carbs_100: number; fiber_100: number; sugar_100: number; sodium_100: number };
export type FoodTotals = { kcal: number; protein_g: number; fat_g: number; carbs_g: number; fiber_g: number; sugar_g: number; sodium_mg: number };
export type FoodItem = Per100 & FoodTotals & { id: number; entry_id: number; name: string; grams: number; confidence: number; edited: boolean };
export type FoodEntry = { id: number; day: string; meal: string; source: 'photo' | 'manual' | 'barcode' | 'recipe'; dish: string | null; created_at: string; items: FoodItem[] };
export type FoodTarget = { kcal: number; protein_g: number; fat_g: number; carbs_g: number };
export type FoodMeal = { meal: string; title: string; entries: FoodEntry[]; totals: FoodTotals };
export type FoodDay = { day: string; today: string; meals: FoodMeal[]; totals: FoodTotals; target: FoodTarget | null; ai_ready: boolean; remaining: number; daily_limit: number };
export type FoodWeek = { days: (FoodTotals & { day: string })[]; average: FoodTotals | null; logged_days: number };
export type FoodCatalogItem = Per100 & { id: number; name: string; brand: string | null; barcode: string | null; serving_grams: number | null; serving_name: string | null; uses: number; source: string };
export type FoodItemInput = { name: string; grams: number; kcal_100: number; protein_100: number; fat_100: number; carbs_100: number; fiber_100?: number; sugar_100?: number; sodium_100?: number; barcode?: string };
export type FoodItemPatch = Partial<{ name: string; grams: number; kcal: number; protein_g: number; fat_g: number; carbs_g: number; fiber_g: number; sugar_g: number; sodium_mg: number; meal: string }>;
export type FoodRecipe = { id: number; name: string; total_grams: number; uses: number; created_at: string; totals: FoodTotals; items: (Per100 & { id: number; name: string; grams: number })[] };

export const foodApi = {
  day: (date?: string) => request<FoodDay>(`/api/food/day${date ? `?date=${date}` : ''}`),
  week: (end?: string) => request<FoodWeek>(`/api/food/week${end ? `?end=${end}` : ''}`),
  catalog: (q: string) => request<{ items: FoodCatalogItem[] }>(`/api/food/catalog?q=${encodeURIComponent(q)}`),
  barcode: (code: string) => request<{ found: boolean; source: string; item: FoodCatalogItem }>(`/api/food/barcode/${encodeURIComponent(code)}`),
  addEntry: (body: { request_id: string; day?: string; meal: string; items: FoodItemInput[] }) =>
    request<{ entry: FoodEntry }>('/api/food/entries', { method: 'POST', body: JSON.stringify(body) }),
  addItem: (entryId: number, body: FoodItemInput) => request<{ item: FoodItem }>(`/api/food/entries/${entryId}/items`, { method: 'POST', body: JSON.stringify(body) }),
  patchItem: (id: number, body: FoodItemPatch) => request<{ item: FoodItem }>(`/api/food/items/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  removeItem: (id: number) => request<{ ok: boolean; entry_removed: boolean }>(`/api/food/items/${id}`, { method: 'DELETE' }),
  removeEntry: (id: number) => request<{ ok: boolean }>(`/api/food/entries/${id}`, { method: 'DELETE' }),
  recipes: () => request<{ recipes: FoodRecipe[]; limit: number }>('/api/food/recipes'),
  addRecipe: (body: { name: string; from_entry_id?: number; items?: FoodItemInput[] }) => request<{ recipe: FoodRecipe }>('/api/food/recipes', { method: 'POST', body: JSON.stringify(body) }),
  removeRecipe: (id: number) => request<{ ok: boolean }>(`/api/food/recipes/${id}`, { method: 'DELETE' }),
  logRecipe: (id: number, body: { request_id: string; day?: string; meal: string; grams?: number }) =>
    request<{ entry: FoodEntry }>(`/api/food/recipes/${id}/log`, { method: 'POST', body: JSON.stringify(body) }),
  /** Photo → recognised foods. Multipart, so it bypasses `request` (which sets a JSON content type). 90 s: recognition is slow. */
  recognize: async (blob: Blob, meal: string, requestId: string, day?: string): Promise<{ entry: FoodEntry; remaining: number; repeated: boolean }> => {
    const fd = new FormData();
    fd.append('image', blob, 'meal.jpg');
    fd.append('meal', meal);
    fd.append('request_id', requestId);
    if (day) fd.append('day', day);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 90_000);
    try {
      const res = await fetch(`${BASE}/api/food/recognize`, { method: 'POST', headers: { 'X-Init-Data': getInitData() }, body: fd, signal: controller.signal });
      let data: any = null;
      try { data = await res.json(); } catch { /* no body */ }
      if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Не удалось распознать фото');
      return data;
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw new Error('Распознавание заняло слишком долго. Попробуй ещё раз.');
      throw e;
    } finally { clearTimeout(timer); }
  },
};
