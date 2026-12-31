export interface PartnerActivityRow {
  sector: string;
  area: string | null;
  girls: number;
  boys: number;
  women: number;
  men: number;
  disability: number;
}

export interface PartnerNeedRow {
  kind: string;
  stage: number;
}

export interface OrgShareSettings {
  orgCode: string;
  orgName: string;
  shareProfile: boolean;
  shareActivity: boolean;
  shareNeeds: boolean;
  shareSafe: boolean;
  readinessLabels: string[];
}

export type SuppressedCount = number | string;

export interface SanitizedPartnerSummary {
  orgCode: string;
  orgName: string;
  profile: {
    blocksCovered: SuppressedCount;
    sectorsCovered: SuppressedCount;
  } | null;
  attendanceBySector: Array<{
    sector: string;
    girls: string;
    boys: string;
    women: string;
    men: string;
    disability: string;
  }> | null;
  openNeedsByKind: Array<{
    kind: string;
    count: string;
  }> | null;
  safeguards: {
    items: string[];
    disclaimer: string;
  } | null;
}

/**
 * Applies k-anonymity small-cell suppression (k=5) so counts 1..4 are masked as "<5".
 */
export function suppressSmallCount(count: number): string {
  const normalized = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  if (normalized > 0 && normalized < 5) {
    return '<5';
  }
  return String(normalized);
}

function suppressProfileCount(count: number): SuppressedCount {
  return count > 0 && count < 5 ? '<5' : count;
}

/**
 * Suppresses small cells and, when a single small cell could be recovered by
 * subtracting the other disclosed cells from a total, suppresses a complementary
 * cell as well. A zero is used only when there is no positive complement: leaving
 * every other cell exact can still reveal a small cell when a total is published.
 */
export function maskSmallCounts(counts: number[]): string[] {
  const normalized = counts.map((count) =>
    Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0,
  );
  const masked = normalized.map(suppressSmallCount);
  const smallIndexes = normalized
    .map((count, index) => ({ count, index }))
    .filter(({ count }) => count > 0 && count < 5)
    .map(({ index }) => index);

  if (smallIndexes.length === 1 && normalized.length > 1) {
    const smallIndex = smallIndexes[0];
    const positiveComplement = normalized.findIndex(
      (count, index) => index !== smallIndex && count > 0,
    );
    const complementIndex =
      positiveComplement >= 0
        ? positiveComplement
        : normalized.findIndex((_, index) => index !== smallIndex);
    if (complementIndex >= 0) masked[complementIndex] = '<5';
  }
  return masked;
}

/**
 * Builds an aggregate-only, partner-safe summary that never exposes case narratives,
 * case codes, safeguarding reports, or small identifiable counts.
 */
export function buildPartnerSummary(opts: {
  settings: OrgShareSettings;
  activities: PartnerActivityRow[];
  needs: PartnerNeedRow[];
}): SanitizedPartnerSummary {
  const { settings, activities, needs } = opts;

  const blocks = new Set(
    activities.map((a) => (a.area ?? '').trim()).filter(Boolean),
  );
  const sectors = [...new Set(activities.map((a) => a.sector).filter(Boolean))];

  let attendanceBySector: SanitizedPartnerSummary['attendanceBySector'] = null;
  if (settings.shareActivity) {
    const rows = sectors.map((sector) =>
      activities.filter((activity) => activity.sector === sector),
    );
    const sum = (rowsForSector: PartnerActivityRow[], pick: (row: PartnerActivityRow) => number) =>
      rowsForSector.reduce((acc, row) => acc + Math.max(0, pick(row) || 0), 0);
    const fields = ['girls', 'boys', 'women', 'men', 'disability'] as const;
    const maskedByField = Object.fromEntries(
      fields.map((field) => [
        field,
        maskSmallCounts(
          rows.map((rowsForSector) => sum(rowsForSector, (row) => row[field])),
        ),
      ]),
    ) as Record<(typeof fields)[number], string[]>;

    attendanceBySector = sectors.map((sector, index) => ({
      sector,
      girls: maskedByField.girls[index] ?? '<5',
      boys: maskedByField.boys[index] ?? '<5',
      women: maskedByField.women[index] ?? '<5',
      men: maskedByField.men[index] ?? '<5',
      disability: maskedByField.disability[index] ?? '<5',
    }));
  }

  let openNeedsByKind: SanitizedPartnerSummary['openNeedsByKind'] = null;
  if (settings.shareNeeds) {
    const counts = new Map<string, number>();
    for (const need of needs) {
      if (need.stage < 4) {
        counts.set(need.kind, (counts.get(need.kind) ?? 0) + 1);
      }
    }
    const entries = [...counts.entries()];
    const masked = maskSmallCounts(entries.map(([, count]) => count));
    openNeedsByKind = entries.map(([kind], index) => ({
      kind,
      count: masked[index] ?? '<5',
    }));
  }

  return {
    orgCode: settings.orgCode,
    orgName: settings.orgName,
    // Blocks and sectors are derived from activity rows. If activity sharing is
    // disabled, do not expose those counts through the profile as a side channel.
    profile: settings.shareProfile && settings.shareActivity
      ? {
          blocksCovered: suppressProfileCount(blocks.size),
          sectorsCovered: suppressProfileCount(sectors.length),
        }
      : null,
    attendanceBySector,
    openNeedsByKind,
    safeguards: settings.shareSafe
      ? {
          items: settings.readinessLabels,
          disclaimer: 'Self-reported by the community group; not externally verified.',
        }
      : null,
  };
}
