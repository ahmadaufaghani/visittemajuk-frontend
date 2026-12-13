import { apiRequest } from '../lib/api';
import type { Banner } from '../types/banner';
import { buildBannerFormData, type SaveBannerInput } from '../utils/bannerHelpers';

export async function getBannerByMenu(menu: string): Promise<Banner | null> {
  const response = await apiRequest<Banner[]>(`/banners?menu=${encodeURIComponent(menu)}`, {
    method: 'GET',
  });

  return response.data[0] ?? null;
}

export async function createBanner(
  payload: SaveBannerInput,
  token: string,
): Promise<Banner> {
  const response = await apiRequest<Banner>('/banners', {
    method: 'POST',
    token,
    body: buildBannerFormData(payload),
  });

  return response.data;
}

export async function updateBanner(
  id: number,
  payload: SaveBannerInput,
  token: string,
): Promise<Banner> {
  const response = await apiRequest<Banner>(`/banners/${id}`, {
    method: 'POST',
    token,
    body: buildBannerFormData(payload),
  });

  return response.data;
}
