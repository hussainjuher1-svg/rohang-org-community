import { z } from 'zod';
import { checkForDisallowedPii } from '@/lib/security/pii-guard';

export const NEED_TYPES = [
  'Health',
  'Protection',
  'Shelter and fire',
  'Food',
  'Education',
  'Documents',
] as const;

export const NEED_PRIORITIES = ['High', 'Medium', 'Low'] as const;

export const REFERRAL_TARGETS = [
  'Site office',
  'UN agency',
  'NGO partner',
  'Health post',
  '',
] as const;

export const FEEDBACK_KINDS = [
  'Complaint',
  'Suggestion',
  'Question',
  'Safeguarding concern',
] as const;

export const MEMBER_ROLES = [
  'coordinator',
  'safeguarding_focal',
  'meal_lead',
  'finance_ops',
  'team',
  'partner',
] as const;

export const SECTORS = [
  'Protection',
  'Child protection',
  'Gender-based violence',
  'Education',
  'Health',
  'Shelter',
  'Water and hygiene',
  'Food security',
  'Shelter / CCCM',
  'WASH',
  'Nutrition',
  'Livelihoods and skills',
  'AAP / inclusion',
  'Emergency preparedness',
] as const;

function noPiiRefine(value: string, ctx: z.RefinementCtx) {
  const check = checkForDisallowedPii(value);
  if (!check.safe) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: check.message ?? 'Personal identifiers are not allowed.',
    });
  }
}

export const askHelpSchema = z
  .object({
    kind: z.enum(NEED_TYPES),
    area: z.string().trim().min(1).max(60).superRefine(noPiiRefine),
    detail: z.string().trim().min(3).max(500).superRefine(noPiiRefine),
    urgent: z.boolean().default(false),
    consent: z.literal(true, {
      message: 'Consent is required before submitting.',
    }),
    website: z.string().max(0).optional(), // honeypot
  })
  .strict();

export const checkNeedSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(6)
      .max(64)
      .regex(/^[A-Za-z0-9-]+$/, 'Invalid reference code format.'),
  })
  .strict();

export const sendFeedbackSchema = z
  .object({
    kind: z.enum(FEEDBACK_KINDS),
    body: z.string().trim().min(2).max(500).superRefine(noPiiRefine),
    website: z.string().max(0).optional(), // honeypot
  })
  .strict();

export const createNeedSchema = z
  .object({
    kind: z.enum(NEED_TYPES),
    area: z.string().trim().min(1).max(60).superRefine(noPiiRefine),
    detail: z.string().trim().min(2).max(500).superRefine(noPiiRefine),
    priority: z.enum(NEED_PRIORITIES).default('Medium'),
    consent: z.boolean().default(false),
  })
  .strict();

export const updateNeedSchema = z
  .object({
    id: z.number().int().positive(),
    stage: z.number().int().min(0).max(4).optional(),
    priority: z.enum(NEED_PRIORITIES).optional(),
    consent: z.boolean().optional(),
    sent_to: z.enum(REFERRAL_TARGETS).optional(),
    steps: z.array(z.number().int().min(0).max(20)).max(20).optional(),
  })
  .strict();

export const createActivitySchema = z
  .object({
    sector: z.string().trim().min(1).max(80),
    what: z.string().trim().min(2).max(160).superRefine(noPiiRefine),
    area: z.string().trim().max(60).superRefine(noPiiRefine).default(''),
    day: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    girls: z.number().int().min(0).max(100000).default(0),
    boys: z.number().int().min(0).max(100000).default(0),
    women: z.number().int().min(0).max(100000).default(0),
    men: z.number().int().min(0).max(100000).default(0),
    disability: z.number().int().min(0).max(100000).default(0),
  })
  .strict();

export const createNoticeSchema = z
  .object({
    body: z.string().trim().min(2).max(300).superRefine(noPiiRefine),
  })
  .strict();

export const updateFeedbackSchema = z
  .object({
    id: z.number().int().positive(),
    status: z.enum(['open', 'answered']),
  })
  .strict();

export const updateSafeguardingSchema = z
  .object({
    id: z.number().int().positive(),
    status: z.enum(['open', 'triaged', 'referred', 'closed']),
    focal_notes: z.string().trim().max(2000).superRefine(noPiiRefine).optional(),
  })
  .strict();

export const createProgrammeSchema = z
  .object({
    name: z.string().trim().min(2).max(140),
    sector: z.string().trim().min(1).max(80),
    lead_role: z.string().trim().min(1).max(80).default('Unassigned role'),
    objective: z.string().trim().min(2).max(500),
    output_label: z.string().trim().min(2).max(200),
  })
  .strict();

export const updateProgrammeStageSchema = z
  .object({
    id: z.number().int().positive(),
    stage: z.enum(['Design', 'Planning', 'Active', 'On hold', 'Completed']),
  })
  .strict();

export const createConsultationSchema = z
  .object({
    topic: z.string().trim().min(2).max(140).superRefine(noPiiRefine),
    method: z.string().trim().min(2).max(100).superRefine(noPiiRefine),
    participant_group: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .superRefine(noPiiRefine),
    participant_count: z
      .number()
      .int()
      .min(0)
      .max(50000)
      .refine(
        (count) => count === 0 || count >= 5,
        'Use 0 for an undisclosed count or at least 5 participants; smaller groups must be suppressed.',
      ),
    signal: z.string().trim().min(2).max(500).superRefine(noPiiRefine),
    decision: z.string().trim().min(2).max(500).superRefine(noPiiRefine),
  })
  .strict();

export const updateConsultationSchema = z
  .object({
    id: z.number().int().positive(),
    status: z.enum(['Planned', 'In review', 'Action underway', 'Completed']),
  })
  .strict();

export const updatePolicySchema = z
  .object({
    id: z.number().int().positive(),
    status: z.enum([
      'Draft',
      'In review',
      'Needs approval',
      'Approved',
      'Under revision',
    ]),
  })
  .strict();

export const stockMovementSchema = z
  .object({
    stock_item_id: z.number().int().positive(),
    movement_type: z.enum(['Receive', 'Issue', 'Adjustment']),
    quantity: z.number().int().min(1).max(100000),
    reason: z.string().trim().min(2).max(240).superRefine(noPiiRefine),
  })
  .strict();

export const updateOrgSettingsSchema = z
  .object({
    share_profile: z.boolean().optional(),
    share_activity: z.boolean().optional(),
    share_needs: z.boolean().optional(),
    share_safe: z.boolean().optional(),
    readiness: z.record(z.string().max(16), z.boolean()).optional(),
  })
  .strict();

export const updateMemberRoleSchema = z
  .object({
    user_id: z.string().uuid(),
    role: z.enum(MEMBER_ROLES),
    active: z.boolean(),
    display_name: z.string().trim().max(80).optional(),
    position_title: z.string().trim().max(80).optional(),
  })
  .strict();

export const partnerInquirySchema = z
  .object({
    message: z.string().trim().min(3).max(500).superRefine(noPiiRefine),
  })
  .strict();
