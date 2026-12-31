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

export interface SanitizedPartnerSummary {
  orgCode: string;
  orgName: string;
  profile: {
    blocksCovered: number;
    sectorsCovered: number;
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

  const attendanceBySector = settings.shareActivity
    ? sectors.map((sector) => {
        const rows = activities.filter((a) => a.sector === sector);
        const sum = (pick: (r: PartnerActivityRow) => number) =>
          rows.reduce((acc, r) => acc + Math.max(0, pick(r) || 0), 0);
        return {
          sector,
          girls: suppressSmallCount(sum((r) => r.girls)),
          boys: suppressSmallCount(sum((r) => r.boys)),
          women: suppressSmallCount(sum((r) => r.women)),
          men: suppressSmallCount(sum((r) => r.men)),
          disability: suppressSmallCount(sum((r) => r.disability)),
        };
      })
    : null;

  let openNeedsByKind: SanitizedPartnerSummary['openNeedsByKind'] = null;
  if (settings.shareNeeds) {
    const counts = new Map<string, number>();
    for (const need of needs) {
      if (need.stage < 4) {
        counts.set(need.kind, (counts.get(need.kind) ?? 0) + 1);
      }
    }
    openNeedsByKind = [...counts.entries()].map(([kind, total]) => ({
      kind,
      count: suppressSmallCount(total),
    }));
  }

  return {
    orgCode: settings.orgCode,
    orgName: settings.orgName,
    profile: settings.shareProfile
      ? {
          blocksCovered: blocks.size,
          sectorsCovered: sectors.length,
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
