import { describe, expect, it } from 'vitest';
import {
  createConsultationSchema,
  updateConsultationSchema,
} from '@/lib/validation/schemas';

const consultation = {
  topic: 'Learning access',
  method: 'Small-group dialogue',
  participant_group: 'Mixed community group',
  participant_count: 5,
  signal: 'Access or availability barrier',
  decision: 'Assign a follow-up',
};

describe('Community workflow privacy controls', () => {
  it('accepts an undisclosed count or a group of at least five', () => {
    expect(
      createConsultationSchema.safeParse({ ...consultation, participant_count: 0 }).success,
    ).toBe(true);
    expect(
      createConsultationSchema.safeParse({ ...consultation, participant_count: 5 }).success,
    ).toBe(true);
  });

  it('rejects small consultation groups instead of storing identifiable cells', () => {
    for (const participant_count of [1, 2, 3, 4]) {
      expect(
        createConsultationSchema.safeParse({ ...consultation, participant_count }).success,
      ).toBe(false);
    }
  });

  it('applies the existing PII guard to consultation metadata', () => {
    expect(
      createConsultationSchema.safeParse({
        ...consultation,
        method: 'Contact person@example.org',
      }).success,
    ).toBe(false);
    expect(
      createConsultationSchema.safeParse({
        ...consultation,
        signal: 'Call 01712345678',
      }).success,
    ).toBe(false);
  });

  it('allows only the existing consultation follow-up statuses', () => {
    expect(
      updateConsultationSchema.safeParse({ id: 1, status: 'Action underway' }).success,
    ).toBe(true);
    expect(
      updateConsultationSchema.safeParse({ id: 1, status: 'Deleted' }).success,
    ).toBe(false);
  });
});
