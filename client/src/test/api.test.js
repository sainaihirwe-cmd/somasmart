import { afterEach, describe, expect, it, vi } from 'vitest';

describe('API base URL', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it.each([
    ['https://api.example.com', 'https://api.example.com/api'],
    ['https://api.example.com/', 'https://api.example.com/api'],
    ['https://api.example.com/api', 'https://api.example.com/api'],
    ['', '/api'],
  ])('uses %s as %s', async (configuredUrl, expected) => {
    vi.stubEnv('VITE_API_URL', configuredUrl);
    vi.resetModules();
    const { api } = await import('../services/api');

    expect(api.defaults.baseURL).toBe(expected);
  });
});
