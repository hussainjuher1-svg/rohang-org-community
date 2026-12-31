import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { handlePatchMember } from '@/app/api/governance/members/route';
import { handlePostPartnerInquiry } from '@/app/api/partner/summary/route';
import { handlePostAsk } from '@/app/api/public/ask/route';
import { handlePostOperations } from '@/app/api/team/operations/route';
import { handleGetTeamWorkspace } from '@/app/api/team/workspace/route';
import { recordAuditEvent } from '@/lib/audit';
import { resetMemoryRateLimitsForTests } from '@/lib/security/rate-limit';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const TARGET_ID = '22222222-2222-4222-8222-222222222222';

function userClient(role: string): SupabaseClient {
  return {
    auth: {
      getUser: async () => ({
        data: { user: { id: USER_ID, email: 'user@org.test' } },
        error: null,
      }),
    },
    from: (table: string) => {
      if (table !== 'members') {
        throw new Error(`Unexpected direct table access: ${table}`);
      }
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: {
                role,
                active: true,
                display_name: 'Test User',
                position_title: role,
              },
              error: null,
            }),
          }),
        }),
      };
    },
  } as unknown as SupabaseClient;
}

function jsonRequest(path: string, body: unknown) {
  return new Request(`https://app.example.org${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'https://app.example.org',
    },
    body: JSON.stringify(body),
  });
}

describe('Remediation route boundaries', () => {
  it('delegates stock movement to the atomic private RPC', async () => {
    const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];
    const admin = {
      schema: () => ({
        rpc: async (fn: string, args: Record<string, unknown>) => {
          calls.push({ fn, args });
          if (fn === 'record_stock_movement') {
            return { data: { id: 1, available: 5 }, error: null };
          }
          return { data: true, error: null };
        },
      }),
    } as unknown as SupabaseClient;

    const response = await handlePostOperations(
      jsonRequest('/api/team/operations', {
        kind: 'stock_movement',
        data: {
          stock_item_id: 1,
          movement_type: 'Issue',
          quantity: 2,
          reason: 'Field distribution',
        },
      }),
      { supabaseClient: userClient('finance_ops'), supabaseAdmin: admin },
    );

    expect(response.status).toBe(201);
    expect(calls[0]?.fn).toBe('record_stock_movement');
    expect(calls[0]?.args).toMatchObject({
      p_stock_item_id: 1,
      p_movement_type: 'Issue',
      p_quantity: 2,
      p_actor_id: USER_ID,
    });
  });

  it('maps an insufficient-stock RPC rollback to a conflict', async () => {
    const admin = {
      schema: () => ({
        rpc: async () => ({
          data: null,
          error: { code: 'P0003', message: 'Insufficient stock' },
        }),
      }),
    } as unknown as SupabaseClient;
    const response = await handlePostOperations(
      jsonRequest('/api/team/operations', {
        kind: 'stock_movement',
        data: {
          stock_item_id: 1,
          movement_type: 'Issue',
          quantity: 99,
          reason: 'Field distribution',
        },
      }),
      { supabaseClient: userClient('finance_ops'), supabaseAdmin: admin },
    );
    expect(response.status).toBe(409);
  });

  it('uses the authorized server client for coordinator member updates', async () => {
    const updates: unknown[] = [];
    const admin = {
      from: (table: string) => {
        expect(table).toBe('members');
        return {
          update: (payload: unknown) => {
            updates.push(payload);
            return {
              eq: () => ({
                select: () => ({
                  single: async () => ({
                    data: { user_id: TARGET_ID, ...(payload as object) },
                    error: null,
                  }),
                }),
              }),
            };
          },
        };
      },
      schema: () => ({
        rpc: async () => ({ data: true, error: null }),
      }),
    } as unknown as SupabaseClient;

    const response = await handlePatchMember(
      new Request('https://app.example.org/api/governance/members', {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          origin: 'https://app.example.org',
        },
        body: JSON.stringify({ user_id: TARGET_ID, role: 'team', active: true }),
      }),
      { supabaseClient: userClient('coordinator'), supabaseAdmin: admin },
    );
    expect(response.status).toBe(200);
    expect(updates).toHaveLength(1);
  });

  it('enforces the body limit before reporting an unconfigured backend', async () => {
    const response = await handlePostAsk(
      jsonRequest('/api/public/ask', { detail: 'x'.repeat(5000) }),
      { supabaseAdmin: null },
    );
    expect(response.status).toBe(413);
  });

  it('consumes the public limiter before accepting or validating request bodies', async () => {
    resetMemoryRateLimitsForTests();
    let limiterCalls = 0;
    const admin = {
      schema: () => ({
        rpc: async (fn: string) => {
          if (fn === 'consume_server_rate_limit') limiterCalls += 1;
          return { data: true, error: null };
        },
      }),
    } as unknown as SupabaseClient;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await handlePostAsk(
        jsonRequest('/api/public/ask', {}),
        { supabaseAdmin: admin },
      );
      expect(response.status).toBe(422);
    }
    const blocked = await handlePostAsk(
      jsonRequest('/api/public/ask', {}),
      { supabaseAdmin: admin },
    );
    expect(blocked.status).toBe(429);
    expect(limiterCalls).toBe(5);
  });

  it('returns a controlled workspace error when a query rejects', async () => {
    const response = await handleGetTeamWorkspace({
      supabaseClient: userClient('team'),
    });
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'Unable to load the workspace.' });
  });

  it('reports audit RPC failures instead of silently ignoring them', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const admin = {
      schema: () => ({
        rpc: async () => ({
          data: null,
          error: { message: 'audit backend unavailable' },
        }),
      }),
    } as unknown as SupabaseClient;

    try {
      await expect(
        recordAuditEvent({
          actorId: null,
          actorRole: 'anonymous',
          action: 'public.ask_help',
          resourceType: 'needs',
          supabaseAdmin: admin,
        }),
      ).resolves.toBe(false);
      expect(errorSpy).toHaveBeenCalledOnce();
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('returns 503 rather than allowing a partner inquiry when durable limiting fails', async () => {
    const admin = {
      schema: () => ({
        rpc: async () => ({
          data: null,
          error: { message: 'rate limiter unavailable' },
        }),
      }),
    } as unknown as SupabaseClient;
    const response = await handlePostPartnerInquiry(
      jsonRequest('/api/partner/summary', { message: 'Request aggregate data' }),
      { supabaseClient: userClient('partner'), supabaseAdmin: admin },
    );
    expect(response.status).toBe(503);
  });
});
