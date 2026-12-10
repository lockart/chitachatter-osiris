'use client';

export type StorageKey = 'dashboard_preferences' | 'saved_map_areas' | 'watchlist';

async function request(path: string, init?: RequestInit) {
  const response = await fetch('/api/chitachatter/' + path, {
    ...init, credentials: 'same-origin', cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!response.ok) throw new Error('OSIRIS storage request failed (' + response.status + ')');
  return response.json();
}

export function loginStorage(accessKey: string) {
  return request('session', { method: 'POST', body: JSON.stringify({ accessKey }) });
}
export function logoutStorage() {
  return request('session', { method: 'DELETE' });
}
export async function loadSetting(key: StorageKey): Promise<unknown> {
  const result = await request('settings?key=' + encodeURIComponent(key));
  return result.setting?.setting_value ?? null;
}
export function saveSetting(key: StorageKey, value: unknown) {
  return request('settings', { method: 'PUT', body: JSON.stringify({ key, value }) });
}
