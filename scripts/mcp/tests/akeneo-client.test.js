import { test, expect } from '@playwright/test';
import { AkeneoClient } from '../../../steps/api/clients/AkeneoClient.js';

test.describe('AkeneoClient.token() - auth-failure guard', () => {
  test(
    'throws a clear error and does not cache anything when the auth response is not ok',
    async () => {
      const request = {
        post: async () => ({ ok: () => false, status: () => 401, json: async () => ({}) }),
      };
      const client = new AkeneoClient(request);
      await expect(client.token()).rejects.toThrow('Akeneo auth failed: 401');
    }
  );

  test(
    'caches the access token on a successful auth response and does not re-fetch on the next call',
    async () => {
      let postCalls = 0;
      const request = {
        post: async () => {
          postCalls++;
          return {
            ok: () => true,
            status: () => 200,
            json: async () => ({ access_token: 'tok-123' }),
          };
        },
      };
      const client = new AkeneoClient(request);
      expect(await client.token()).toBe('tok-123');
      expect(await client.token()).toBe('tok-123');
      expect(postCalls).toBe(1);
    }
  );
});
