'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  MEMBER_ROLES,
  NEED_PRIORITIES,
  NEED_TYPES,
  REFERRAL_TARGETS,
  SECTORS,
} from '@/lib/validation/schemas';
import type { SignedInUser } from './AuthGate';
import { WorkspaceSettingsActions } from './AppearanceSettings';
import { CommunityGuide } from './CommunityGuide';
import { COMMUNITY_NEEDS } from '@/lib/community-guide';

interface NeedRecord {
  id: number;
  code: string;
  kind: string;
  area: string;
  detail: string;
  priority: string;
  urgent: boolean;
  consent: boolean;
  stage: number;
  sent_to: string;
  steps?: number[];
  created_at: string;
}

interface ActivityRecord {
  id: number;
  sector: string;
  what: string;
  area: string;
  day: string;
  girls: number;
  boys: number;
  women: number;
  men: number;
  disability: number;
}

interface NoticeRecord {
  id: number;
  body: string;
  created_at: string;
}

interface FeedbackRecord {
  id: number;
  kind: string;
  body: string;
  status: string;
  created_at: string;
}

interface SafeguardingRecord {
  id: number;
  reference_code: string;
  category: string;
  summary: string;
  status: string;
  focal_notes: string;
  created_at: string;
}

interface ProgrammeRecord {
  id: number;
  name: string;
  sector: string;
  lead_role: string;
  stage: string;
  objective: string;
  output_label: string;
  target: number;
  current_value: number;
}

interface ConsultationRecord {
  id: number;
  session_date: string;
  topic: string;
  method: string;
  participant_group: string;
  participant_count: number;
  signal: string;
  decision: string;
  status: string;
}

interface BudgetRecord {
  id: number;
  programme: string;
  currency: string;
  approved: number;
  committed: number;
  spent: number;
}

interface StockItemRecord {
  id: number;
  item: string;
  unit: string;
  available: number;
  minimum: number;
  location: string;
  category: string;
}

interface PolicyRecord {
  id: number;
  name: string;
  owner_role: string;
  status: string;
  next_review: string;
}

interface AuditLogRecord {
  id: number;
  actor_role: string;
  action: string;
  resource_type: string;
  resource_id: string;
  created_at: string;
}

interface MemberRecord {
  user_id: string;
  role: string;
  active: boolean;
  display_name: string;
  position_title: string;
}

interface OrgSettingsRecord {
  org_code: string;
  org_name: string;
  share_profile: boolean;
  share_activity: boolean;
  share_needs: boolean;
  share_safe: boolean;
  readiness?: Record<string, boolean>;
}

interface OrgPerson {
  id: number;
  name: string;
  boss: number | null;
  duties: Array<[string, number]>;
  checkedIn: boolean;
  hue: number;
}

interface LocalGoal {
  t: string;
  who: number;
  left: number;
  kr: Array<[string, number, number]>;
}

interface LocalProject {
  id: number;
  title: string;
  who: number;
  stage: 0 | 1 | 2;
  dueDays: number;
  steps: Array<[string, boolean]>;
}

interface LocalTask {
  id: number;
  who: number;
  title: string;
  dueLabel: string;
  overdue: boolean;
  done: boolean;
}

interface LocalRequest {
  id: number;
  from: number;
  title: string;
  status: 'Waiting' | 'Approved' | 'Declined';
}

const STAGES = ['New', 'Sent', 'Received', 'Accepted', 'Resolved'];

const PLAYBOOK: Record<string, string[]> = {
  Health: [
    'Ask if they can travel',
    'Arrange an escort to the health post',
    'Visit again within 3 days',
  ],
  Protection: [
    'Speak in private',
    'Record consent',
    'Tell the focal person only',
  ],
  'Shelter and fire': [
    'Check the roof, walls and cooking area',
    'Move at-risk people first',
    'Refer to an authorized shelter service',
  ],
  Food: [
    'Check the household has food today',
    'Refer to the food service',
    'Confirm it was received',
  ],
  Education: [
    'Note age group only',
    'Find a learning place',
    'Confirm first attendance',
  ],
  Documents: [
    'List which papers are missing',
    'Refer to the site office',
    'Keep no copies or numbers',
  ],
};

const CHS_COMMITMENTS = [
  'People and communities can exercise their rights and participate in decisions.',
  'People and communities can access the support they need at the right time.',
  'People and communities are better prepared and more resilient.',
  'People and communities can access support without avoidable harm.',
  'People and communities can safely raise concerns and receive a response.',
  'Support is coordinated and complementary.',
  'Support is adapted and improved through feedback and learning.',
  'Staff and volunteers are respectful, competent and well-managed.',
  'Resources are managed responsibly and ethically.',
];

const UN_CHECKS = [
  ['Purpose and leadership', 'Who you are, led by displaced people'],
  ['Concept note', 'Problem, activities, who benefits, budget'],
  ['Activity log', 'Records of work already done'],
  ['Code of conduct', 'Signed by every volunteer'],
  ['Sexual abuse protection (PSEA)', 'A named focal person and a safe way to report'],
  ['Child safeguarding', 'Rules for adults around children'],
  ['Data protection', 'What you collect, who sees it, when you delete it'],
  ['Feedback channel', 'How people complain and get an answer'],
  ['Referral pathway', 'Which service takes which need'],
] as const;

const FIELD_PREP_CHECKLIST = [
  'Carry no name lists',
  'Ask consent before referring',
  'Phone charged, route shared',
  'Know who the focal person is',
];

const SEASONAL_PREP = {
  fire: [
    'Water and sand at each block',
    'A volunteer named for each block',
    'Paths wide enough to get out',
    'Cooking gas and wiring checked',
  ],
  rain: [
    'Safe place agreed for each block',
    'Drains cleared',
    'Weak slopes reported',
    'Documents kept in waterproof bags',
  ],
} as const;

const INITIAL_PEOPLE: OrgPerson[] = [
  'Coordinator|Set priorities|Meet site leaders|Review safety',
  'Education|Run learning sessions|Support teachers|Enrol new arrivals',
  'Protection|Follow up urgent needs|Make safe referrals|Guard privacy',
  'Women and girls|Hold safe hours|Hear concerns|Link to services',
  'Health referrals|Guide to clinics|Follow up patients|Share health notices',
  'Fire and monsoon|Check hazards|Train volunteers|Plan safe points',
  'Youth|Mentor young people|Run skills evenings|Include new voices',
  'Language and culture|Teach the script|Keep stories alive|Translate notices',
  'Community information|Check rumours|Share verified news|Collect questions',
  'Volunteers|Welcome volunteers|Plan shifts|Look after wellbeing',
  'Supplies|Count stock|Plan handouts|Record donations',
  'Health volunteer|Visit households|Note needs|Escort to clinic',
  'Block volunteer|Pass on notices|Spot hazards|Report back',
].map((raw, i) => {
  const [name = 'Team', ...d] = raw.split('|');
  const hues = [18, 222, 262, 335, 208, 8, 248, 292, 225, 32, 42, 208, 225];
  return {
    id: i,
    name,
    boss: i === 0 ? null : i < 11 ? 0 : i === 11 ? 4 : 8,
    duties: d.map((label, j) => [label, 35 + 5 * ((i * 7 + j * 5) % 13)]),
    checkedIn: i % 3 !== 0,
    hue: hues[i] ?? 22,
  };
});

const INITIAL_GOALS: LocalGoal[] = [
  {
    t: 'Keep children learning',
    who: 1,
    left: 40,
    kr: [
      ['Sessions held', 45, 60],
      ['Teachers active', 14, 16],
    ],
  },
  {
    t: 'Follow up every urgent need',
    who: 2,
    left: 20,
    kr: [
      ['Urgent needs followed up', 17, 30],
      ['Referrals closed', 9, 25],
    ],
  },
  {
    t: 'Be ready for fire and monsoon',
    who: 5,
    left: 60,
    kr: [
      ['Blocks with a safety volunteer', 9, 12],
      ['Households briefed', 140, 400],
    ],
  },
];

const INITIAL_PROJECTS: LocalProject[] = [
  {
    id: 1,
    title: 'Learning timetable',
    who: 1,
    stage: 1,
    dueDays: 12,
    steps: [
      ['Agree scope', true],
      ['Do the work', true],
      ['Review and sign off', false],
    ],
  },
  {
    id: 2,
    title: 'Monsoon shelter checklist',
    who: 5,
    stage: 1,
    dueDays: -2,
    steps: [
      ['Agree scope', true],
      ['Do the work', false],
      ['Review and sign off', false],
    ],
  },
  {
    id: 3,
    title: 'Safe referral guide',
    who: 2,
    stage: 0,
    dueDays: 20,
    steps: [
      ['Agree scope', false],
      ['Do the work', false],
      ['Review and sign off', false],
    ],
  },
  {
    id: 4,
    title: 'First aid day',
    who: 4,
    stage: 2,
    dueDays: -5,
    steps: [
      ['Agree scope', true],
      ['Do the work', true],
      ['Review and sign off', true],
    ],
  },
];

const SAMPLE_NEEDS: NeedRecord[] = [
  {
    id: 101,
    code: 'SAMPLE-A1B2C3D4',
    kind: 'Shelter and fire',
    area: 'Block A',
    detail: 'Roof damaged, rain gets in',
    priority: 'High',
    urgent: true,
    consent: true,
    stage: 0,
    sent_to: '',
    steps: [0],
    created_at: new Date(Date.now() - 30 * 3600_000).toISOString(),
  },
  {
    id: 104,
    code: 'SAMPLE-D4E5F6A7',
    kind: 'Protection',
    area: 'Block D',
    detail: 'Family asks for a safer place',
    priority: 'High',
    urgent: true,
    consent: false,
    stage: 0,
    sent_to: '',
    steps: [],
    created_at: new Date(Date.now() - 5 * 3600_000).toISOString(),
  },
  {
    id: 102,
    code: 'SAMPLE-E5F6G7H8',
    kind: 'Health',
    area: 'Block C',
    detail: 'Older person needs help reaching the clinic',
    priority: 'Medium',
    urgent: false,
    consent: true,
    stage: 1,
    sent_to: 'Health post',
    steps: [0, 1],
    created_at: new Date(Date.now() - 20 * 3600_000).toISOString(),
  },
  {
    id: 105,
    code: 'SAMPLE-B2C3D4E5',
    kind: 'Food',
    area: 'Block B',
    detail: 'Household missed this distribution',
    priority: 'Medium',
    urgent: false,
    consent: true,
    stage: 0,
    sent_to: '',
    steps: [],
    created_at: new Date(Date.now() - 8 * 3600_000).toISOString(),
  },
  {
    id: 103,
    code: 'SAMPLE-C3D4E5F6',
    kind: 'Education',
    area: 'Block B',
    detail: 'New arrivals need learning places',
    priority: 'Low',
    urgent: false,
    consent: false,
    stage: 0,
    sent_to: '',
    steps: [],
    created_at: new Date(Date.now() - 48 * 3600_000).toISOString(),
  },
];

const SAMPLE_ACTIVITIES: ActivityRecord[] = [
  {
    id: 1,
    sector: 'Education',
    what: 'Learning session',
    area: 'Block B',
    day: new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10),
    girls: 18,
    boys: 21,
    women: 2,
    men: 1,
    disability: 2,
  },
  {
    id: 2,
    sector: 'Protection',
    what: 'Safety briefing',
    area: 'Block C',
    day: new Date(Date.now() - 864e5).toISOString().slice(0, 10),
    girls: 0,
    boys: 0,
    women: 34,
    men: 12,
    disability: 3,
  },
];

const SAMPLE_CONSULTATIONS: ConsultationRecord[] = [
  {
    id: 1,
    session_date: '2026-12-18',
    topic: 'Learning session timing',
    method: 'Small-group dialogue',
    participant_group: 'Caregivers and young people',
    participant_count: 18,
    signal: 'Current hours conflict with household and study responsibilities.',
    decision: 'Test one later session each week and collect feedback.',
    status: 'Action underway',
  },
  {
    id: 2,
    session_date: '2026-12-12',
    topic: 'Access to community notices',
    method: 'Open community conversation',
    participant_group: 'Older people and people with disabilities',
    participant_count: 11,
    signal: 'Notices need larger text and a clearer verbal explanation.',
    decision: 'Prepare a large-text version and a read-aloud option.',
    status: 'Planned',
  },
  {
    id: 3,
    session_date: '2026-12-05',
    topic: 'Water-point access',
    method: 'Volunteer feedback round',
    participant_group: 'Women and caregivers',
    participant_count: 23,
    signal: 'The route and opening information are not always clear.',
    decision: 'Validate public service information with the responsible provider.',
    status: 'In review',
  },
];

const CONSULTATION_METHODS = [
  'Small-group dialogue',
  'Separate women or youth dialogues',
  'Interpreter-assisted dialogue',
  'Accessible community visit',
  'Anonymous suggestion channel',
] as const;

const CONSULTATION_GROUPS = [
  'Women and girls',
  'Young people',
  'Older people',
  'People with disabilities',
  'Mixed community group',
  'Host-community group',
] as const;

const CONSULTATION_STATUSES = [
  'Planned',
  'In review',
  'Action underway',
  'Completed',
] as const;

const NEED_AREA_CODES = [
  'Area not given',
  'Block A',
  'Block B',
  'Block C',
  'Block D',
  'Cox’s Bazar camps',
  'Bhasan Char',
  'Host community',
  'Other coded area',
] as const;

const NEED_DETAIL_OPTIONS: Record<
  (typeof NEED_TYPES)[number],
  readonly string[]
> = {
  Health: [
    'General health access',
    'Maternal or newborn care',
    'Mental-health support',
    'Clinic referral',
  ],
  Protection: [
    'General protection concern',
    'Safety referral',
    'Documentation assistance',
  ],
  'Shelter and fire': [
    'Shelter repair',
    'Fire preparedness',
    'Flood or landslide preparedness',
  ],
  Food: ['Food assistance', 'Nutrition support'],
  Education: [
    'Learning access',
    'Language or format support',
    'Youth skills',
  ],
  Documents: [
    'Civil documentation',
    'Legal information',
    'Other documentation need',
  ],
};

const CONSULTATION_SIGNALS = [
  'Access or availability barrier',
  'Language or communication barrier',
  'Safety or referral concern',
  'Service or information gap',
  'Community participation concern',
] as const;

const CONSULTATION_DECISIONS = [
  'Assign a follow-up',
  'Provide accessible information',
  'Review an authorized referral',
  'Schedule community validation',
  'Keep under review',
] as const;

const NAV_ICONS: Record<string, string[]> = {
  brief: ['M4 11l8-7 8 7v9H4z', 'M10 20v-6h4v6'],
  field: [
    'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 0 2 1 3 2 3 1-2 1-5 1-8z',
  ],
  needs: ['M4 13c3 0 4 3 8 3s5-3 8-3v6H4z', 'M12 4v8M8 8h8'],
  today: ['M5 17a7 7 0 0 1 14 0', 'M3 20h18M12 4v3'],
  requests: ['M4 13h5a3 3 0 0 0 6 0h5v6H4z', 'M4 13l3-8h10l3 8'],
  feedback: ['M4 5h16v11H11l-5 4v-4H4z'],
  safeguarding: ['M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z', 'M9 12l2 2 4-4'],
  safety: ['M5 20v-9a7 7 0 0 1 14 0v9', 'M9 20v-7a3 3 0 0 1 6 0v7'],
  projects: ['M4 5h4v14H4zM10 5h4v9h-4zM16 5h4v12h-4z'],
  goals: ['M6 21V4', 'M6 5h12l-3 4 3 4H6'],
  insights: ['M4 19c4 0 4-9 8-9s3 5 8-5'],
  activity: ['M8 6h12M8 12h12M8 18h8', 'M4 6h.1M4 12h.1M4 18h.1'],
  people: [
    'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20a6 6 0 0 1 12 0',
    'M16 5a3 3 0 0 1 0 6M18 14c2 1 3 3 3 6',
  ],
  org: ['M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6z', 'M12 8v4M6 16v-4h12v4'],
  quality: ['M5 4h14v17H5z', 'M8 13l3 3 5-6'],
  programmes: ['M12 3l9 5-9 5-9-5z', 'M3 13l9 5 9-5'],
  resources: ['M3 6h7l2 3h9v10H3z'],
  governance: ['M3 9l9-6 9 6z', 'M6 10v8M12 10v8M18 10v8M3 21h18'],
  sharing: ['M12 15V4M8 8l4-4 4 4', 'M5 13v7h14v-7'],
  docs: ['M6 3h8l4 4v14H6z', 'M9 12h6M9 16h6'],
  note: ['M5 4h14v17H5z', 'M9 2h6v4H9zM9 11h6M9 15h4'],
  find: ['M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'M16 16l5 5'],
  community: ['M3 12h4l3-7 4 14 3-7h4'],
  guide: ['M4 5h16v14H4z', 'M8 9h8M8 13h8M8 17h5'],
  work: ['M4 7h16v13H4z', 'M9 7V4h6v3M4 12h16'],
  partners: [
    'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20a6 6 0 0 1 12 0',
    'M16 5a3 3 0 0 1 0 6M18 14c2 1 3 3 3 6',
  ],
  collapse: ['M4 5h16v14H4z', 'M10 5v14', 'M15 9l-3 3 3 3'],
  expand: ['M4 5h16v14H4z', 'M10 5v14', 'M12 9l3 3-3 3'],
  hide: [
    'M3 3l18 18',
    'M10.6 10.6a2 2 0 0 0 2.8 2.8',
    'M9.9 5.2A10.5 10.5 0 0 1 12 5c5 0 9 7 9 7a17 17 0 0 1-3.1 4.1M6.1 6.1C3.7 7.8 3 12 3 12s4 7 9 7a10 10 0 0 0 4.1-.9',
  ],
  signout: ['M10 4H4v16h6', 'M14 8l4 4-4 4', 'M18 12H8'],
};

const NAV_GROUP_ICONS: Record<string, string> = {
  Needs: 'needs',
  Work: 'work',
  People: 'people',
  'Partners and knowledge': 'partners',
};

function NavIcon({ k }: { k: string }) {
  const paths = NAV_ICONS[k] ?? NAV_ICONS.brief ?? [];
  return (
    <svg className="v10ic" viewBox="0 0 24 24" aria-hidden="true">
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

function BrandMark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path
        d="M2 14C2 7.4 7.4 2 14 2h1v9a4 4 0 0 1-4 4H2z"
        fill="currentColor"
        transform="rotate(0 16 16)"
      />
      <path
        d="M2 14C2 7.4 7.4 2 14 2h1v9a4 4 0 0 1-4 4H2z"
        fill="#c4573b"
        transform="rotate(90 16 16)"
      />
      <path
        d="M2 14C2 7.4 7.4 2 14 2h1v9a4 4 0 0 1-4 4H2z"
        fill="currentColor"
        transform="rotate(180 16 16)"
      />
      <path
        d="M2 14C2 7.4 7.4 2 14 2h1v9a4 4 0 0 1-4 4H2z"
        fill="currentColor"
        transform="rotate(270 16 16)"
      />
    </svg>
  );
}

function initials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function avgDuty(p: OrgPerson): number {
  if (!p.duties.length) return 0;
  return Math.round(p.duties.reduce((s, d) => s + d[1], 0) / p.duties.length);
}

function dueHoursLeft(n: NeedRecord): number {
  const days = n.priority === 'High' ? 1 : n.priority === 'Low' ? 7 : 3;
  const dueMs = new Date(n.created_at).getTime() + days * 864e5;
  return Math.round((dueMs - Date.now()) / 36e5);
}

function formatParticipantCount(count: number): string {
  if (count === 0) return 'Undisclosed';
  if (count > 0 && count < 5) return '<5';
  return String(count);
}

function formatClock(n: NeedRecord): { text: string; bad: boolean; warn: boolean } {
  if (n.stage === 4) return { text: 'Closed', bad: false, warn: false };
  const h = dueHoursLeft(n);
  if (h < 0) return { text: `${-h} h overdue`, bad: true, warn: false };
  if (h < 48) return { text: `${h} h left`, bad: false, warn: h < 24 };
  return { text: `${Math.round(h / 24)} days left`, bad: false, warn: false };
}

type Tab =
  | 'brief'
  | 'field'
  | 'needs'
  | 'today'
  | 'requests'
  | 'feedback'
  | 'safeguarding'
  | 'safety'
  | 'projects'
  | 'goals'
  | 'insights'
  | 'activity'
  | 'people'
  | 'org'
  | 'quality'
  | 'programmes'
  | 'resources'
  | 'governance'
  | 'sharing'
  | 'docs'
  | 'note'
  | 'find'
  | 'community'
  | 'guide';

const TAB_TITLES: Record<Tab, string> = {
  brief: 'Home',
  field: 'Response',
  needs: 'Needs desk',
  today: 'Today',
  requests: 'Requests',
  feedback: 'Feedback',
  safeguarding: 'Safeguarding',
  safety: 'Safety',
  projects: 'Projects',
  goals: 'Goals',
  insights: 'Insights',
  activity: 'Activity log',
  people: 'People',
  org: 'Org tree',
  quality: 'UN readiness & Quality',
  programmes: 'Programmes',
  resources: 'Resources',
  governance: 'Governance & RBAC',
  sharing: 'Sharing',
  docs: 'Docs',
  note: 'Field brief',
  find: 'Find',
  community: 'Community pulse',
  guide: 'Community guide',
};

export function TeamWorkspace(props: {
  user: SignedInUser | null;
  demoMode: boolean;
  onSignOut: () => void;
  onHide: () => void;
  onToast: (msg: string) => void;
}) {
  const [tab, setTab] = useState<Tab>('brief');
  const [homeSubTab, setHomeSubTab] = useState<'Today' | 'Progress' | 'Organisation'>('Today');
  const [openGroup, setOpenGroup] = useState<string>('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activityLog, setActivityLog] = useState<string[]>([]);

  const [needs, setNeeds] = useState<NeedRecord[]>(props.demoMode ? SAMPLE_NEEDS : []);
  const [selectedNeedId, setSelectedNeedId] = useState<number | null>(null);
  const [activities, setActivities] = useState<ActivityRecord[]>(
    props.demoMode ? SAMPLE_ACTIVITIES : [],
  );
  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [feedback, setFeedback] = useState<FeedbackRecord[]>(
    props.demoMode
      ? [
          {
            id: 1,
            kind: 'Complaint',
            body: 'Path to the water point is dark at night',
            status: 'open',
            created_at: new Date().toISOString(),
          },
        ]
      : [],
  );
  const [safeguarding, setSafeguarding] = useState<SafeguardingRecord[]>([]);
  const [consultations, setConsultations] = useState<ConsultationRecord[]>(
    props.demoMode ? SAMPLE_CONSULTATIONS : [],
  );
  const [programmes, setProgrammes] = useState<ProgrammeRecord[]>([]);
  const [budgets, setBudgets] = useState<BudgetRecord[]>([]);
  const [stockItems, setStockItems] = useState<StockItemRecord[]>([]);
  const [policies, setPolicies] = useState<PolicyRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [orgSettings, setOrgSettings] = useState<OrgSettingsRecord>({
    org_code: 'ORG-ROHANG',
    org_name: 'Community-led organisation',
    share_profile: true,
    share_activity: true,
    share_needs: true,
    share_safe: false,
    readiness: {},
  });

  // Org interactive states
  const [people, setPeople] = useState<OrgPerson[]>(INITIAL_PEOPLE);
  const [peopleQuery, setPeopleQuery] = useState('');
  const [orgFilter, setOrgFilter] = useState<'all' | 'behind' | 'out'>('all');
  const [goals, setGoals] = useState<LocalGoal[]>(INITIAL_GOALS);
  const [projects, setProjects] = useState<LocalProject[]>(INITIAL_PROJECTS);
  const [newProjectTitle, setNewProjectTitle] = useState('');
  const [tasks, setTasks] = useState<LocalTask[]>([
    { id: 1, who: 0, title: 'Review safety rules', dueLabel: '3 Jan', overdue: false, done: false },
    { id: 2, who: 2, title: 'Follow up two referrals', dueLabel: 'Yesterday', overdue: true, done: false },
    { id: 3, who: 1, title: 'Print learning timetable', dueLabel: '2 Jan', overdue: false, done: false },
  ]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [dailyReport, setDailyReport] = useState('');
  const [reqs, setReqs] = useState<LocalRequest[]>([
    { id: 1, from: 4, title: 'Supplies: first aid kits', status: 'Waiting' },
    { id: 2, from: 11, title: 'Time away: Thursday', status: 'Waiting' },
  ]);
  const [docs, setDocs] = useState([
    {
      t: 'How we protect each other',
      b: 'Record needs, never names.\nNo phone numbers, ID numbers or photos.\nShare only what a partner needs.\nHide the screen if someone you do not trust is near.',
    },
    {
      t: 'Referral steps',
      b: 'Ask permission first. Log the need. Refer it. Follow up within three days.',
    },
  ]);
  const [activeDocIdx, setActiveDocIdx] = useState(0);

  // Field brief & Find & Response states
  const [fieldChecks, setFieldChecks] = useState<Record<number, boolean>>({});
  const [findQuery, setFindQuery] = useState('');
  const [findKind, setFindKind] = useState('');
  const [findBlock, setFindBlock] = useState('');
  const [respKind, setRespKind] = useState<'Fire' | 'Flood or landslide'>('Fire');
  const [respBlock, setRespBlock] = useState('');
  const [respPrep, setRespPrep] = useState<Record<string, boolean>>({});
  const [incidents, setIncidents] = useState<
    Array<{ id: number; kind: string; block: string; done: number[]; startedAt: string }>
  >([]);

  // Form states for backend CRUD
  const [nKind, setNKind] = useState<(typeof NEED_TYPES)[number]>('Health');
  const [nArea, setNArea] = useState<(typeof NEED_AREA_CODES)[number]>('Area not given');
  const [nDetail, setNDetail] = useState('General health access');
  const [nPriority, setNPriority] = useState<(typeof NEED_PRIORITIES)[number]>('Medium');
  const [nConsent, setNConsent] = useState(false);
  const [needQuery, setNeedQuery] = useState('');
  const [caseFilter, setCaseFilter] = useState<'Open' | 'Overdue' | 'High priority' | 'Closed'>('Open');

  const [aSector, setASector] = useState<string>(SECTORS[0]);
  const [aWhat, setAWhat] = useState('');
  const [aArea, setAArea] = useState('');
  const [aGirls, setAGirls] = useState(0);
  const [aBoys, setABoys] = useState(0);
  const [aWomen, setAWomen] = useState(0);
  const [aMen, setAMen] = useState(0);
  const [aDisability, setADisability] = useState(0);

  const [noticeText, setNoticeText] = useState('');
  const [cTopic, setCTopic] = useState(
    COMMUNITY_NEEDS[0]?.title ?? 'Community participation',
  );
  const [cMethod, setCMethod] = useState<(typeof CONSULTATION_METHODS)[number]>(
    CONSULTATION_METHODS[0],
  );
  const [cGroup, setCGroup] = useState<(typeof CONSULTATION_GROUPS)[number]>(
    CONSULTATION_GROUPS[0],
  );
  const [cCount, setCCount] = useState(12);
  const [cSignal, setCSignal] = useState<(typeof CONSULTATION_SIGNALS)[number]>(
    CONSULTATION_SIGNALS[0],
  );
  const [cDecision, setCDecision] = useState<(typeof CONSULTATION_DECISIONS)[number]>(
    CONSULTATION_DECISIONS[0],
  );

  const [pName, setPName] = useState('');
  const [pSector, setPSector] = useState<string>(SECTORS[3]);
  const [pObjective, setPObjective] = useState('');
  const [pOutput, setPOutput] = useState('');

  const [moveItemId, setMoveItemId] = useState<number>(0);
  const [moveType, setMoveType] = useState<'Receive' | 'Issue' | 'Adjustment'>('Receive');
  const [moveQty, setMoveQty] = useState(1);
  const [moveReason, setMoveReason] = useState('');

  const canSafeguarding =
    !props.demoMode &&
    (props.user?.role === 'coordinator' ||
      props.user?.role === 'safeguarding_focal');
  const isCoordinator = !props.demoMode && props.user?.role === 'coordinator';

  const recordLog = (entry: string) => {
    setActivityLog((prev) => [`Coordinator: ${entry}`, ...prev].slice(0, 20));
  };

  async function refreshAll() {
    if (props.demoMode) return;
    const res = await fetch('/api/team/workspace');
    if (!res.ok) {
      props.onToast('Session expired or workspace unavailable.');
      return;
    }
    const data = await res.json();
    setNeeds(data.needs ?? []);
    setActivities(data.activities ?? []);
    setNotices(data.notices ?? []);
    setFeedback(data.feedback ?? []);
    setConsultations(data.consultations ?? []);
    setProgrammes(data.programmes ?? []);
    setBudgets(data.budgets ?? []);
    setStockItems(data.stockItems ?? []);
    if (data.stockItems?.[0] && moveItemId === 0) {
      setMoveItemId(data.stockItems[0].id);
    }
    setPolicies(data.policies ?? []);
    if (data.orgSettings) setOrgSettings(data.orgSettings);

    if (canSafeguarding) {
      const sgRes = await fetch('/api/safeguarding');
      if (sgRes.ok) {
        const sgData = await sgRes.json();
        setSafeguarding(sgData.reports ?? []);
      }
    }

    if (isCoordinator) {
      const [audRes, memRes] = await Promise.all([
        fetch('/api/audit'),
        fetch('/api/governance/members'),
      ]);
      if (audRes.ok) setAuditLogs((await audRes.json()).logs ?? []);
      if (memRes.ok) setMembers((await memRes.json()).members ?? []);
    }
  }

  useEffect(() => {
    refreshAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.demoMode, props.user?.id]);

  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 860px)');
    const resetCollapsedSidebar = () => {
      if (mobile.matches) setSidebarCollapsed(false);
    };
    resetCollapsedSidebar();
    mobile.addEventListener('change', resetCollapsedSidebar);
    return () => mobile.removeEventListener('change', resetCollapsedSidebar);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === 'Escape' && (searchOpen || mobileNavOpen)) {
        e.preventDefault();
        e.stopPropagation();
        setSearchOpen(false);
        setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [searchOpen, mobileNavOpen]);

  const selectTab = (next: Tab) => {
    setTab(next);
    setMobileNavOpen(false);
  };

  const toggleNavGroup = (name: string) => {
    if (sidebarCollapsed) {
      setSidebarCollapsed(false);
      setOpenGroup(name);
      return;
    }
    setOpenGroup((current) => (current === name ? '' : name));
  };

  function guardDemoWrite(): boolean {
    if (props.demoMode) {
      props.onToast('Sample preview is read-only. Sign in to save to Supabase.');
      return true;
    }
    return false;
  }

  async function createNeed(e: React.FormEvent) {
    e.preventDefault();
    if (guardDemoWrite()) return;
    const res = await fetch('/api/team/needs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: nKind,
        area: nArea.trim() || 'Area not given',
        detail: nDetail.trim(),
        priority: nPriority,
        consent: nConsent,
      }),
    });
    const data = await res.json();
    if (!res.ok) return props.onToast(data.error || 'Unable to log need.');
    setNArea('Area not given');
    setNDetail(NEED_DETAIL_OPTIONS[nKind][0] ?? '');
    setNConsent(false);
    recordLog(`Need logged (${nKind})`);
    props.onToast('Need logged.');
    refreshAll();
  }

  async function updateNeed(
    id: number,
    patch: Partial<{ stage: number; sent_to: string; consent: boolean; steps: number[] }>,
  ) {
    if (guardDemoWrite()) return;
    const res = await fetch('/api/team/needs', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...patch }),
    });
    const data = await res.json();
    if (!res.ok) return props.onToast(data.error || 'Update failed.');
    recordLog(`Updated case #${id}`);
    props.onToast('Case updated.');
    refreshAll();
  }

  async function createActivity(e: React.FormEvent) {
    e.preventDefault();
    if (guardDemoWrite()) return;
    const res = await fetch('/api/team/activities', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sector: aSector,
        what: aWhat.trim(),
        area: aArea.trim(),
        girls: aGirls,
        boys: aBoys,
        women: aWomen,
        men: aMen,
        disability: aDisability,
      }),
    });
    const data = await res.json();
    if (!res.ok) return props.onToast(data.error || 'Unable to save activity.');
    setAWhat('');
    setAArea('');
    setAGirls(0);
    setABoys(0);
    setAWomen(0);
    setAMen(0);
    setADisability(0);
    recordLog(`Activity logged (${aSector})`);
    props.onToast('Activity recorded.');
    refreshAll();
  }

  async function publishNotice(e: React.FormEvent) {
    e.preventDefault();
    if (guardDemoWrite()) return;
    const res = await fetch('/api/team/notices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: noticeText.trim() }),
    });
    const data = await res.json();
    if (!res.ok) return props.onToast(data.error || 'Unable to post notice.');
    setNoticeText('');
    recordLog('Notice published');
    props.onToast('Notice published.');
    refreshAll();
  }

  async function markFeedbackAnswered(id: number) {
    if (guardDemoWrite()) return;
    const res = await fetch('/api/team/notices', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status: 'answered' }),
    });
    if (res.ok) {
      props.onToast('Feedback marked answered.');
      refreshAll();
    }
  }

  async function updateSafeguarding(id: number, status: string) {
    if (guardDemoWrite()) return;
    const res = await fetch('/api/safeguarding', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      props.onToast('Safeguarding case updated.');
      refreshAll();
    }
  }

  async function createConsultation(e: React.FormEvent) {
    e.preventDefault();
    if (guardDemoWrite()) return;
    if (consultationCountInvalid) {
      props.onToast('Use 0 for an undisclosed count or at least 5 participants.');
      return;
    }
    const res = await fetch('/api/team/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'consultation',
        data: {
          topic: cTopic.trim(),
          method: cMethod,
          participant_group: cGroup,
          participant_count: cCount,
          signal: cSignal.trim(),
          decision: cDecision.trim(),
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) return props.onToast(data.error || 'Unable to save listening record.');
    setCTopic(COMMUNITY_NEEDS[0]?.title ?? 'Community participation');
    setCSignal(CONSULTATION_SIGNALS[0]);
    setCDecision(CONSULTATION_DECISIONS[0]);
    props.onToast('Listening record saved.');
    refreshAll();
  }

  async function updateConsultationStatus(id: number, status: string) {
    if (guardDemoWrite()) return;
    if (!CONSULTATION_STATUSES.includes(status as (typeof CONSULTATION_STATUSES)[number])) {
      props.onToast('Choose a valid follow-up status.');
      return;
    }
    const res = await fetch('/api/team/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'consultation_status',
        data: { id, status },
      }),
    });
    const data = await res.json();
    if (!res.ok) return props.onToast(data.error || 'Unable to update follow-up.');
    recordLog(`Listening follow-up updated (${status})`);
    props.onToast('Follow-up status updated.');
    refreshAll();
  }

  async function createProgramme(e: React.FormEvent) {
    e.preventDefault();
    if (guardDemoWrite()) return;
    const res = await fetch('/api/team/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'programme',
        data: {
          name: pName.trim(),
          sector: pSector,
          lead_role: props.user?.positionTitle || 'Team',
          objective: pObjective.trim(),
          output_label: pOutput.trim(),
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) return props.onToast(data.error || 'Failed to add programme.');
    setPName('');
    setPObjective('');
    setPOutput('');
    props.onToast('Programme saved.');
    refreshAll();
  }

  async function submitStockMovement(e: React.FormEvent) {
    e.preventDefault();
    if (guardDemoWrite()) return;
    const res = await fetch('/api/team/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'stock_movement',
        data: {
          stock_item_id: moveItemId,
          movement_type: moveType,
          quantity: moveQty,
          reason: moveReason.trim(),
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) return props.onToast(data.error || 'Stock update failed.');
    setMoveReason('');
    props.onToast('Stock movement logged.');
    refreshAll();
  }

  async function updateShareSetting(
    key: 'share_profile' | 'share_activity' | 'share_needs' | 'share_safe',
    value: boolean,
  ) {
    if (guardDemoWrite()) return;
    const res = await fetch('/api/team/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'org_settings',
        data: { [key]: value },
      }),
    });
    const data = await res.json();
    if (!res.ok) return props.onToast(data.error || 'Coordinator role required.');
    setOrgSettings(data.orgSettings);
    props.onToast('Sharing settings updated.');
  }

  async function toggleReadiness(idx: number, checked: boolean) {
    if (guardDemoWrite()) return;
    const next = { ...(orgSettings.readiness ?? {}), [String(idx)]: checked };
    const res = await fetch('/api/team/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'org_settings',
        data: { readiness: next },
      }),
    });
    const data = await res.json();
    if (!res.ok) return props.onToast(data.error || 'Coordinator role required.');
    setOrgSettings(data.orgSettings);
  }

  async function updateMember(m: MemberRecord, role: string, active: boolean) {
    if (guardDemoWrite()) return;
    const res = await fetch('/api/governance/members', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: m.user_id, role, active }),
    });
    const data = await res.json();
    if (!res.ok) return props.onToast(data.error || 'Unable to update member.');
    props.onToast('Member permissions updated.');
    refreshAll();
  }

  const openNeeds = useMemo(
    () =>
      needs
        .filter((n) => n.stage < 4)
        .sort((a, b) => dueHoursLeft(a) - dueHoursLeft(b)),
    [needs],
  );
  const overdueCount = openNeeds.filter((n) => dueHoursLeft(n) < 0).length;
  const selectedNeed = needs.find((n) => n.id === selectedNeedId) ?? null;

  const isDrySeason = new Date().getMonth() > 9 || new Date().getMonth() < 3;
  const seasonKey = isDrySeason ? 'fire' : 'rain';
  const seasonChecklist = SEASONAL_PREP[seasonKey];

  const blocks = useMemo(() => {
    const names = new Set(['Block A', 'Block B', 'Block C', 'Block D']);
    for (const n of openNeeds) if (n.area) names.add(n.area);
    return [...names].sort();
  }, [openNeeds]);

  const waitingReqs = reqs.filter((r) => r.status === 'Waiting');

  const navGroups: Array<{
    name: string;
    items: Array<{ id: Tab; label: string; badge?: number }>;
  }> = [
    {
      name: 'Needs',
      items: [
        { id: 'field', label: 'Response' },
        { id: 'needs', label: 'Needs desk' },
        { id: 'today', label: 'Today' },
        { id: 'requests', label: 'Requests', badge: waitingReqs.length || undefined },
        { id: 'feedback', label: 'Feedback' },
        ...(canSafeguarding
          ? [{ id: 'safeguarding' as const, label: 'Safeguarding', badge: safeguarding.length || undefined }]
          : []),
        { id: 'safety', label: 'Safety' },
      ],
    },
    {
      name: 'Work',
      items: [
        { id: 'projects', label: 'Projects' },
        { id: 'goals', label: 'Goals' },
        { id: 'insights', label: 'Insights' },
        { id: 'activity', label: 'Activity log' },
      ],
    },
    {
      name: 'People',
      items: [
        { id: 'people', label: 'People' },
        { id: 'org', label: 'Org tree' },
      ],
    },
    {
      name: 'Partners and knowledge',
      items: [
        { id: 'guide', label: 'Community guide' },
        { id: 'quality', label: 'UN readiness' },
        { id: 'programmes', label: 'Programmes' },
        { id: 'resources', label: 'Resources' },
        ...(isCoordinator ? [{ id: 'governance' as const, label: 'Governance & RBAC' }] : []),
        { id: 'sharing', label: 'Sharing' },
        { id: 'docs', label: 'Docs' },
      ],
    },
  ];

  const standaloneItems: Array<{ id: Tab; label: string }> = [
    { id: 'note', label: 'Field brief' },
    { id: 'find', label: 'Find' },
    { id: 'community', label: 'Community pulse' },
  ];

  const searchItems = (Object.keys(TAB_TITLES) as Tab[])
    .filter((id) => id !== 'safeguarding' || canSafeguarding)
    .filter((id) => id !== 'governance' || isCoordinator)
    .filter((id) =>
      TAB_TITLES[id].toLowerCase().includes(searchQuery.toLowerCase()),
    );

  const me = people[0] as OrgPerson;
  const meanProgress = Math.round(
    people.reduce((s, p) => s + avgDuty(p), 0) / people.length,
  );
  const filteredPeople = people.filter((p) =>
    `${p.name} ${avgDuty(p) < 60 ? 'behind' : 'on track'}`
      .toLowerCase()
      .includes(peopleQuery.toLowerCase()),
  );

  const filteredNeeds = needs.filter((n) => {
    if (
      needQuery.trim() &&
      !`${n.code} ${n.kind} ${n.area} ${n.detail}`
        .toLowerCase()
        .includes(needQuery.trim().toLowerCase())
    ) {
      return false;
    }
    if (caseFilter === 'Open') return n.stage < 4;
    if (caseFilter === 'Overdue') return n.stage < 4 && dueHoursLeft(n) < 0;
    if (caseFilter === 'High priority') return n.stage < 4 && n.priority === 'High';
    return n.stage === 4;
  });
  const consultationCountInvalid = cCount > 0 && cCount < 5;

  const findHits = openNeeds.filter(
    (n) =>
      (!findBlock || n.area === findBlock) &&
      (!findKind || n.kind === findKind) &&
      `${n.detail} ${n.area} ${n.kind}`
        .toLowerCase()
        .includes(findQuery.toLowerCase()),
  );

  return (
    <div className={`shell v9-shell${sidebarCollapsed ? ' sidebar-collapsed' : ''}`}>
      <nav
        id="workspace-navigation"
        aria-label="Workspace navigation"
        className={mobileNavOpen ? 'nav-open' : ''}
      >
        <div className="brand">
          <span className="av">
            <BrandMark />
          </span>
          <span className="brand-name">Workspace</span>
          <button
            type="button"
            className="mob-toggle"
            aria-expanded={mobileNavOpen}
            aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileNavOpen((v) => !v)}
          >
            {mobileNavOpen ? 'Close' : 'Menu'}
          </button>
          <button
            type="button"
            className="sidebar-toggle"
            aria-expanded={!sidebarCollapsed}
            aria-controls="workspace-navigation"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
          >
            <NavIcon k={sidebarCollapsed ? 'expand' : 'collapse'} />
          </button>
        </div>

        <div className="v9-nav-items">
          <div className="v9-nav-primary">
            <button
              type="button"
              className={tab === 'brief' ? 'on' : ''}
              aria-label="Home"
              title={sidebarCollapsed ? 'Home' : undefined}
              onClick={() => selectTab('brief')}
            >
              <NavIcon k="brief" />
              <span>Home</span>
            </button>

            {navGroups.map((grp) => {
              const isOpen = openGroup === grp.name;
              return (
                <div className={`grp ${isOpen ? 'open' : ''}`} key={grp.name}>
                  <div
                    className="grp-h"
                    role="button"
                    tabIndex={0}
                    aria-expanded={!sidebarCollapsed && isOpen}
                    aria-label={grp.name}
                    title={sidebarCollapsed ? grp.name : undefined}
                    onClick={() => toggleNavGroup(grp.name)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleNavGroup(grp.name);
                      }
                    }}
                  >
                    <NavIcon k={NAV_GROUP_ICONS[grp.name] ?? 'brief'} />
                    <span>{grp.name}</span>
                  </div>
                  <div className="grp-b">
                    <div>
                      {grp.items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className={tab === item.id ? 'on' : ''}
                          aria-label={item.label}
                          onClick={() => selectTab(item.id)}
                        >
                          <NavIcon k={item.id} />
                          <span>{item.label}</span>
                          {item.badge !== undefined && <em>{item.badge}</em>}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}

            {standaloneItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={tab === item.id ? 'on' : ''}
                aria-label={item.label}
                title={sidebarCollapsed ? item.label : undefined}
                onClick={() => selectTab(item.id)}
              >
                <NavIcon k={item.id} />
                <span>{item.label}</span>
              </button>
            ))}

            <button
              type="button"
              aria-label="Search"
              title={sidebarCollapsed ? 'Search' : undefined}
              onClick={() => {
                setMobileNavOpen(false);
                setSearchOpen(true);
              }}
            >
              <NavIcon k="find" />
              <span>Search</span>
              <kbd>⌘K</kbd>
            </button>

            <WorkspaceSettingsActions variant="nav" collapsed={sidebarCollapsed} />
          </div>
        </div>
      </nav>

      <main>
        <header className="appbar">
          <span>
            Organisation / <b>{TAB_TITLES[tab]}</b>
          </span>
          <button
            type="button"
            className="s"
            onClick={() => setSearchOpen(true)}
          >
            Search or run a command ⌘K
          </button>
          <button
            type="button"
            className="p"
            onClick={() => setTab('needs')}
          >
            Log a need
          </button>
        </header>

        {props.demoMode && (
          <div className="banner">
            Read-only sample preview. Sign in with a Supabase team account to
            save changes or inspect restricted registers.
          </div>
        )}

        {tab === 'brief' && (
          <>
            <div className="hero2">
              <h1>
                {openNeeds.length} need{openNeeds.length === 1 ? ' is' : 's are'}{' '}
                open. {overdueCount ? `${overdueCount} overdue.` : 'None overdue.'}
              </h1>
              <p className="sub">
                {new Date().toLocaleDateString('en-GB', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                })}
                . Start at the top of the list.
              </p>
            </div>

            <div className="v6tabs" role="tablist" aria-label="Home sections">
              {(['Today', 'Progress', 'Organisation'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={homeSubTab === k}
                  onClick={() => setHomeSubTab(k)}
                >
                  {k}
                </button>
              ))}
            </div>

            {homeSubTab === 'Today' && (
              <div className="bento">
                <section className="w">
                  <h3>Do these next</h3>
                  {openNeeds.slice(0, 5).map((n) => {
                    const clk = formatClock(n);
                    return (
                      <button
                        type="button"
                        className="ln"
                        key={n.id}
                        onClick={() => {
                          setSelectedNeedId(n.id);
                          setTab('needs');
                        }}
                      >
                        <span>
                          {n.detail}
                          <br />
                          <em>{n.area}</em>
                        </span>
                        <em className={clk.bad ? 'x' : ''}>{clk.text}</em>
                      </button>
                    );
                  })}
                  {openNeeds.length === 0 && <p>Nothing waiting.</p>}
                </section>

                <section>
                  <h3>By block</h3>
                  <div className="sq">
                    {blocks.slice(0, 4).map((b) => {
                      const c = openNeeds.filter((n) => n.area === b).length;
                      return (
                        <div
                          key={b}
                          style={{ '--w': `${Math.min(40, c * 14)}%` } as React.CSSProperties}
                        >
                          {b}
                          <b>{c}</b>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {homeSubTab === 'Progress' && (
              <div className="bento">
                <section>
                  <h3>Goals</h3>
                  {goals.map((g) => {
                    const pct = Math.round(
                      (g.kr.reduce((a, k) => a + Math.min(1, k[1] / k[2]), 0) /
                        g.kr.length) *
                        100,
                    );
                    return (
                      <div key={g.t} style={{ marginBottom: 14 }}>
                        <div className="row" style={{ justifyContent: 'space-between' }}>
                          <span>{g.t}</span>
                          <b>{pct}%</b>
                        </div>
                        <div className="meter">
                          <i style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </section>

                <section className="w">
                  <h3>What changed</h3>
                  {activityLog.slice(0, 5).map((entry, idx) => (
                    <div className="ln" key={idx}>
                      <span>{entry}</span>
                    </div>
                  ))}
                  {activityLog.length === 0 && (
                    <p className="sub">Actions your team takes appear here.</p>
                  )}
                </section>
              </div>
            )}

            {homeSubTab === 'Organisation' && (
              <>
                <h2 className="sec">The organisation at a glance</h2>
                <div className="ex-grid four">
                  {(
                    [
                      [consultations.length, 'Listening records', 'community'],
                      [programmes.length || 5, 'Programme areas', 'programmes'],
                      [people.length, 'Positions tracked', 'people'],
                      [openNeeds.length, 'Open community needs', 'needs'],
                    ] as ReadonlyArray<readonly [number, string, Tab]>
                  ).map(([val, label, dest]) => (
                    <button
                      type="button"
                      key={String(label)}
                      className="box ex-home-tile"
                      onClick={() => setTab(dest)}
                    >
                      <b>{val}</b>
                      <span>{label}</span>
                      <small>Open workspace →</small>
                    </button>
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {tab === 'field' && (
          <>
            <div className="ph">
              <div>
                <h1>Response</h1>
              </div>
            </div>
            <div className="season">
              <div>
                <h2>
                  {isDrySeason
                    ? 'Dry season. Fire risk is high.'
                    : 'Rain and storm season.'}
                </h2>
                <p>
                  Check each block is ready, and start a response as soon as
                  something is reported.
                </p>
              </div>
              <b>
                {seasonChecklist.filter((_, i) => respPrep[`${seasonKey}${i}`]).length}{' '}
                of {seasonChecklist.length} ready
              </b>
            </div>

            <h2 className="sec">Where help is needed</h2>
            <p className="sub">
              Open needs by block. A stronger colour means more waiting. No names
              or map locations are stored.
            </p>
            <div className="blocks">
              {blocks.map((b) => {
                const list = openNeeds.filter((n) => n.area === b);
                const urgCount = list.filter((n) => n.priority === 'High').length;
                return (
                  <button
                    type="button"
                    key={b}
                    className="blk"
                    style={{ '--w': `${Math.min(30, list.length * 10)}%` } as React.CSSProperties}
                    onClick={() => setRespBlock(b)}
                  >
                    <span>{b}</span>
                    <b>{list.length}</b>
                    <small>{urgCount} urgent</small>
                  </button>
                );
              })}
            </div>

            <div className="cols">
              <div>
                <section className="box inc">
                  <h3>Start a response</h3>
                  <div className="f">
                    <select
                      value={respKind}
                      onChange={(e) =>
                        setRespKind(e.target.value as 'Fire' | 'Flood or landslide')
                      }
                    >
                      <option value="Fire">Fire</option>
                      <option value="Flood or landslide">Flood or landslide</option>
                    </select>
                    <input
                      type="text"
                      value={respBlock}
                      onChange={(e) => setRespBlock(e.target.value)}
                      placeholder="Block, e.g. Block D"
                    />
                    <button
                      type="button"
                      className="go"
                      onClick={() => {
                        if (!respBlock.trim()) return;
                        setIncidents((prev) => [
                          {
                            id: Date.now(),
                            kind: respKind,
                            block: respBlock.trim(),
                            done: [],
                            startedAt: new Date().toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            }),
                          },
                          ...prev,
                        ]);
                        recordLog(`Response started in ${respBlock.trim()}`);
                        props.onToast(`Response started in ${respBlock.trim()}`);
                      }}
                    >
                      Start response
                    </button>
                  </div>
                </section>

                {incidents.map((inc) => (
                  <section className="box inc" key={inc.id}>
                    <h3>
                      {inc.kind} in {inc.block}
                    </h3>
                    <small>Started {inc.startedAt}</small>
                    {[
                      'Check immediate safety',
                      'Account for children & older people',
                      'Refer damaged households by code',
                    ].map((stepLabel, idx) => (
                      <label key={stepLabel}>
                        <input
                          type="checkbox"
                          checked={inc.done.includes(idx)}
                          onChange={(e) =>
                            setIncidents((prev) =>
                              prev.map((x) =>
                                x.id === inc.id
                                  ? {
                                      ...x,
                                      done: e.target.checked
                                        ? [...x.done, idx]
                                        : x.done.filter((d) => d !== idx),
                                    }
                                  : x,
                              ),
                            )
                          }
                        />
                        <span>{stepLabel}</span>
                      </label>
                    ))}
                  </section>
                ))}
              </div>

              <section className="box inc">
                <h3>Get ready</h3>
                {seasonChecklist.map((item, idx) => (
                  <label key={item}>
                    <input
                      type="checkbox"
                      checked={Boolean(respPrep[`${seasonKey}${idx}`])}
                      onChange={(e) =>
                        setRespPrep((prev) => ({
                          ...prev,
                          [`${seasonKey}${idx}`]: e.target.checked,
                        }))
                      }
                    />
                    <span>{item}</span>
                  </label>
                ))}
              </section>
            </div>
          </>
        )}

        {tab === 'note' && (
          <>
            <div className="ph">
              <div>
                <h1>This week in our blocks</h1>
              </div>
              <button
                type="button"
                className="hot"
                onClick={() => {
                  const text = openNeeds
                    .map((n) => `${n.area}: ${n.detail} (${n.code.slice(0, 10)})`)
                    .join('\n');
                  navigator.clipboard?.writeText(text).catch(() => {});
                  props.onToast('Field brief copied.');
                }}
              >
                Copy brief
              </button>
            </div>

            <div className="fb">
              <article>
                <small>Tap a highlighted need to act on it</small>
                {openNeeds.map((n) => (
                  <p key={n.id}>
                    In {n.area},{' '}
                    <button
                      type="button"
                      className="term"
                      onClick={() => {
                        setSelectedNeedId(n.id);
                        setTab('needs');
                      }}
                    >
                      {n.detail}
                    </button>{' '}
                    {dueHoursLeft(n) < 0 ? 'is overdue' : 'is waiting'} with{' '}
                    {n.sent_to || 'our team'}.
                  </p>
                ))}
                {openNeeds.length === 0 && <p>No open needs this week.</p>}
              </article>

              <aside>
                <h2>Before you go to the block</h2>
                {FIELD_PREP_CHECKLIST.map((label, idx) => (
                  <label key={label}>
                    <input
                      type="checkbox"
                      checked={Boolean(fieldChecks[idx])}
                      onChange={(e) =>
                        setFieldChecks((prev) => ({
                          ...prev,
                          [idx]: e.target.checked,
                        }))
                      }
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </aside>
            </div>
          </>
        )}

        {tab === 'find' && (
          <>
            <div className="stage">
              <h1>Which need are you looking for?</h1>
              <input
                aria-label="Search needs"
                placeholder="roof, clinic, school"
                value={findQuery}
                onChange={(e) => setFindQuery(e.target.value)}
              />
              <div className="chips">
                {NEED_TYPES.map((t) => (
                  <button
                    type="button"
                    key={t}
                    className={findKind === t ? 'on' : ''}
                    onClick={() => setFindKind(findKind === t ? '' : t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="map">
              {[...new Set(openNeeds.map((n) => n.area))].sort().map((b) => {
                const list = openNeeds.filter((n) => n.area === b);
                return (
                  <button
                    type="button"
                    key={b}
                    className={findBlock === b ? 'on' : ''}
                    onClick={() => setFindBlock(findBlock === b ? '' : b)}
                  >
                    <svg viewBox="0 0 120 60" aria-hidden="true">
                      <path d="M0 54q60-12 120 0v6H0z" fill="#b9ab8c" />
                      {list.slice(0, 3).map((n, i) => {
                        const x = 8 + i * 38;
                        return (
                          <g key={n.id}>
                            <path
                              d={`M${x} 34l14-14 14 14z`}
                              fill={n.priority === 'High' ? '#e4632a' : '#4a4640'}
                            />
                            <path d={`M${x + 3} 34h22v20h-22z`} fill="#c29a52" />
                            <path d={`M${x + 11} 42h7v12h-7z`} fill="#5b4520" />
                          </g>
                        );
                      })}
                    </svg>
                    <b>{b}</b> {list.length} open
                  </button>
                );
              })}
            </div>

            <div className="hits">
              {findHits.map((n) => (
                <button
                  type="button"
                  key={n.id}
                  onClick={() => {
                    setSelectedNeedId(n.id);
                    setTab('needs');
                  }}
                >
                  <span>{n.detail}</span>
                  <small>
                    {n.area} · {n.kind}
                    <br />
                    {dueHoursLeft(n) < 0 ? 'Overdue' : `${n.priority} priority`}
                  </small>
                </button>
              ))}
              {findHits.length === 0 && (
                <p>No open need matches. Clear a filter.</p>
              )}
            </div>
          </>
        )}

        {tab === 'today' && (
          <>
            <div className="head">
              <div>
                <h1>Good evening, {me.name}</h1>
                <p className="sub">
                  Open tasks: {tasks.filter((t) => !t.done).length}. Overdue:{' '}
                  {tasks.filter((t) => t.overdue && !t.done).length}.
                </p>
              </div>
              <button
                type="button"
                className={me.checkedIn ? '' : 'hot'}
                onClick={() => {
                  setPeople((prev) =>
                    prev.map((p, idx) =>
                      idx === 0 ? { ...p, checkedIn: !p.checkedIn } : p,
                    ),
                  );
                  recordLog('Checked in');
                  props.onToast('Check-in updated.');
                }}
              >
                {me.checkedIn ? '✓ Checked in' : 'Check in'}
              </button>
            </div>

            <div className="duties">
              {me.duties.map(([label, val], j) => (
                <section
                  className="box"
                  key={label}
                  style={{ '--c': val < 60 ? 'var(--hot)' : 'var(--ok)' } as React.CSSProperties}
                >
                  <div
                    className="ring big"
                    style={{ '--p': val } as React.CSSProperties}
                  >
                    <b>{val}</b>
                  </div>
                  <h3>{label}</h3>
                  <input
                    type="range"
                    step={5}
                    min={0}
                    max={100}
                    value={val}
                    aria-label={label}
                    style={{ '--v': `${val}%` } as React.CSSProperties}
                    onChange={(e) => {
                      const nextVal = Number(e.target.value);
                      setPeople((prev) =>
                        prev.map((p, idx) =>
                          idx === 0
                            ? {
                                ...p,
                                duties: p.duties.map((d, di) =>
                                  di === j ? [d[0], nextVal] : d,
                                ),
                              }
                            : p,
                        ),
                      );
                    }}
                  />
                </section>
              ))}
            </div>

            <div className="cols">
              <section className="box">
                <h2>Tasks by deadline</h2>
                {tasks.map((t) => (
                  <label className="line" key={t.id}>
                    <input
                      type="checkbox"
                      checked={t.done}
                      onChange={(e) =>
                        setTasks((prev) =>
                          prev.map((x) =>
                            x.id === t.id ? { ...x, done: e.target.checked } : x,
                          ),
                        )
                      }
                    />
                    <span className={`grow ${t.done ? 'done' : ''}`}>
                      {t.title}
                    </span>
                    <span className={t.overdue ? 'late' : ''}>{t.dueLabel}</span>
                  </label>
                ))}
                <form
                  className="row"
                  style={{ marginTop: 12 }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newTaskTitle.trim()) return;
                    setTasks((prev) => [
                      ...prev,
                      {
                        id: Date.now(),
                        who: 0,
                        title: newTaskTitle.trim(),
                        dueLabel: 'Tomorrow',
                        overdue: false,
                        done: false,
                      },
                    ]);
                    setNewTaskTitle('');
                  }}
                >
                  <input
                    className="grow"
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder="New task"
                  />
                  <button type="submit">Add task</button>
                </form>
              </section>

              <section className="box">
                <h2>Daily report</h2>
                <form
                  className="row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!dailyReport.trim()) return;
                    recordLog('Sent daily report');
                    props.onToast('Report recorded.');
                  }}
                >
                  <input
                    className="grow"
                    value={dailyReport}
                    onChange={(e) => setDailyReport(e.target.value)}
                    placeholder="What did you finish today?"
                  />
                  <button type="submit" className="hot">
                    Send report
                  </button>
                </form>
              </section>
            </div>
          </>
        )}

        {tab === 'requests' && (
          <>
            <div className="ph">
              <div>
                <h1>Requests</h1>
                <p className="sub">
                  Each request goes to the position above the sender.
                </p>
              </div>
            </div>
            <div className="box">
              <h2>Waiting for your approval</h2>
              {reqs.map((r) => (
                <div className="line" key={r.id}>
                  <span className="grow">
                    {people[r.from]?.name ?? 'Team'}: {r.title}
                  </span>
                  {r.status === 'Waiting' ? (
                    <div className="row">
                      <button
                        type="button"
                        className="hot"
                        onClick={() => {
                          setReqs((prev) =>
                            prev.map((x) =>
                              x.id === r.id ? { ...x, status: 'Approved' } : x,
                            ),
                          );
                          props.onToast(`Approved: ${r.title}`);
                        }}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReqs((prev) =>
                            prev.map((x) =>
                              x.id === r.id ? { ...x, status: 'Declined' } : x,
                            ),
                          );
                          props.onToast(`Declined: ${r.title}`);
                        }}
                      >
                        Decline
                      </button>
                    </div>
                  ) : (
                    <span className="chip">{r.status}</span>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {tab === 'people' && (
          <>
            <div className="ph">
              <div>
                <h1>People</h1>
              </div>
            </div>
            <input
              className="wide"
              value={peopleQuery}
              onChange={(e) => setPeopleQuery(e.target.value)}
              placeholder="Filter by position or status"
              aria-label="Filter people"
            />
            <div className="box scroll">
              <table>
                <thead>
                  <tr>
                    <th>Position</th>
                    <th>Reports to</th>
                    <th>Progress</th>
                    <th>Status</th>
                    <th>Today</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPeople.map((p) => {
                    const m = avgDuty(p);
                    const isBehind = m < 60;
                    return (
                      <tr key={p.id}>
                        <td>
                          <span className="av" style={{ display: 'inline-grid', marginRight: 10 }}>
                            {initials(p.name)}
                          </span>
                          {p.name}
                        </td>
                        <td>{p.boss === null ? '' : people[p.boss]?.name}</td>
                        <td>{m}%</td>
                        <td className={isBehind ? 'late' : ''}>
                          {isBehind ? 'Behind' : 'On track'}
                        </td>
                        <td>{p.checkedIn ? 'Checked in' : 'Not in'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === 'org' && (
          <>
            <div className="head">
              <div>
                <h1>Your organisation, live</h1>
                <p className="sub">
                  Duties are {meanProgress}% done on average.
                </p>
              </div>
              <div className="seg">
                {(
                  [
                    ['all', 'Everyone', people.length],
                    ['behind', 'Behind', people.filter((p) => avgDuty(p) < 60).length],
                    ['out', 'Not checked in', people.filter((p) => !p.checkedIn).length],
                  ] as const
                ).map(([k, label, count]) => (
                  <button
                    key={k}
                    type="button"
                    className={orgFilter === k ? 'on' : ''}
                    onClick={() => setOrgFilter(k)}
                  >
                    {label} <em>{count}</em>
                  </button>
                ))}
              </div>
            </div>

            <div className="tree">
              <div className="canvas">
                <div className="top">
                  <OrgNodeCard
                    person={me}
                    dim={
                      (orgFilter === 'behind' && avgDuty(me) >= 60) ||
                      (orgFilter === 'out' && me.checkedIn)
                    }
                  />
                </div>
                <div className="kids">
                  {people
                    .filter((p) => p.boss === 0)
                    .slice(0, 6)
                    .map((p) => (
                      <div className="leg" key={p.id}>
                        <OrgNodeCard
                          person={p}
                          dim={
                            (orgFilter === 'behind' && avgDuty(p) >= 60) ||
                            (orgFilter === 'out' && p.checkedIn)
                          }
                        />
                        {people
                          .filter((child) => child.boss === p.id)
                          .map((child) => (
                            <OrgNodeCard
                              key={child.id}
                              person={child}
                              cls="member"
                              dim={
                                (orgFilter === 'behind' && avgDuty(child) >= 60) ||
                                (orgFilter === 'out' && child.checkedIn)
                              }
                            />
                          ))}
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </>
        )}

        {tab === 'projects' && (
          <>
            <div className="ph">
              <div>
                <h1>Projects</h1>
              </div>
            </div>
            <form
              className="row"
              style={{ marginBottom: 18 }}
              onSubmit={(e) => {
                e.preventDefault();
                if (!newProjectTitle.trim()) return;
                setProjects((prev) => [
                  {
                    id: Date.now(),
                    title: newProjectTitle.trim(),
                    who: 0,
                    stage: 0,
                    dueDays: 14,
                    steps: [['Agree scope', false]],
                  },
                  ...prev,
                ]);
                setNewProjectTitle('');
              }}
            >
              <input
                className="grow"
                value={newProjectTitle}
                onChange={(e) => setNewProjectTitle(e.target.value)}
                placeholder="Name a new project"
              />
              <button type="submit" className="hot">
                Add project
              </button>
            </form>
            <div className="board">
              {(['Planned', 'In progress', 'Done'] as const).map((label, s) => {
                const list = projects.filter((p) => p.stage === s);
                return (
                  <section key={label}>
                    <h2>
                      {label} <em>{list.length}</em>
                    </h2>
                    {list.map((p) => {
                      const doneCount = p.steps.filter((x) => x[1]).length;
                      const pct = Math.round((doneCount / p.steps.length) * 100);
                      return (
                        <article className="box card" key={p.id}>
                          <h3>{p.title}</h3>
                          <small>
                            {doneCount} of {p.steps.length} steps
                          </small>
                          <div className="bar">
                            <i style={{ width: `${pct}%` }} />
                          </div>
                          <div className="row" style={{ marginTop: 10 }}>
                            <span className="av">
                              {initials(people[p.who]?.name ?? 'T')}
                            </span>
                            {s < 2 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setProjects((prev) =>
                                    prev.map((x) =>
                                      x.id === p.id
                                        ? { ...x, stage: (s + 1) as 0 | 1 | 2 }
                                        : x,
                                    ),
                                  )
                                }
                              >
                                {s ? 'Finish' : 'Start'}
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </section>
                );
              })}
            </div>
          </>
        )}

        {tab === 'goals' && (
          <>
            <div className="ph">
              <div>
                <h1>Goals</h1>
                <p className="sub">
                  The red marker shows time used. A bar short of it is behind.
                </p>
              </div>
            </div>
            <div className="goals">
              {goals.map((g, idx) => {
                const pct = Math.round(
                  (g.kr.reduce((a, k) => a + Math.min(1, k[1] / k[2]), 0) /
                    g.kr.length) *
                    100,
                );
                const pace = Math.round(((90 - g.left) / 90) * 100);
                const onPace = pct >= pace - 5;
                return (
                  <section
                    className="box goal"
                    key={g.t}
                    style={
                      {
                        '--hue': people[g.who]?.hue ?? 22,
                        '--c': onPace ? 'var(--ok)' : 'var(--hot)',
                      } as React.CSSProperties
                    }
                  >
                    <header>
                      <small>
                        {people[g.who]?.name ?? 'Team'}, {g.left} days left
                      </small>
                      <h3>{g.t}</h3>
                      <div className="score">
                        <b>{pct}%</b>
                        <span className={onPace ? '' : 'late'}>
                          {onPace ? 'On pace' : 'Behind pace'}
                        </span>
                      </div>
                      <div className="pace">
                        <i style={{ width: `${pct}%` }} />
                        <u style={{ left: `${pace}%` }} />
                      </div>
                    </header>
                    {g.kr.map(([kLabel, cur, tgt], j) => (
                      <div className="kr" key={kLabel}>
                        <span>{kLabel}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setGoals((prev) =>
                              prev.map((item, gi) =>
                                gi === idx
                                  ? {
                                      ...item,
                                      kr: item.kr.map((k, ki) =>
                                        ki === j
                                          ? [k[0], Math.max(0, k[1] - 1), k[2]]
                                          : k,
                                      ),
                                    }
                                  : item,
                              ),
                            )
                          }
                        >
                          −
                        </button>
                        <em>
                          {cur} of {tgt}
                        </em>
                        <button
                          type="button"
                          onClick={() =>
                            setGoals((prev) =>
                              prev.map((item, gi) =>
                                gi === idx
                                  ? {
                                      ...item,
                                      kr: item.kr.map((k, ki) =>
                                        ki === j ? [k[0], k[1] + 1, k[2]] : k,
                                      ),
                                    }
                                  : item,
                              ),
                            )
                          }
                        >
                          +
                        </button>
                        <div className="bar">
                          <i style={{ width: `${Math.min(100, (cur / tgt) * 100)}%` }} />
                        </div>
                      </div>
                    ))}
                  </section>
                );
              })}
            </div>
          </>
        )}

        {tab === 'insights' && (
          <>
            <div className="ph">
              <div>
                <h1>Insights</h1>
              </div>
            </div>
            <div className="kpis">
              <div className="box">
                <small>Duty progress</small>
                <b>{meanProgress}%</b>
              </div>
              <div className="box">
                <small>Checked in</small>
                <b>
                  {people.filter((p) => p.checkedIn).length}/{people.length}
                </b>
              </div>
              <div className="box">
                <small>Open needs</small>
                <b>{openNeeds.length}</b>
              </div>
              <div className="box">
                <small>Open requests</small>
                <b>{waitingReqs.length}</b>
              </div>
            </div>
          </>
        )}

        {tab === 'docs' && (
          <>
            <div className="ph">
              <div>
                <h1>Docs</h1>
              </div>
              <button
                type="button"
                className="hot"
                onClick={() => {
                  setDocs((prev) => [
                    ...prev,
                    { t: 'Untitled', b: 'Start writing here.' },
                  ]);
                  setActiveDocIdx(docs.length);
                }}
              >
                New doc
              </button>
            </div>
            <div className="split">
              <div>
                {docs.map((d, idx) => (
                  <button
                    key={`${d.t}-${idx}`}
                    type="button"
                    className={activeDocIdx === idx ? 'on' : ''}
                    onClick={() => setActiveDocIdx(idx)}
                  >
                    {d.t}
                  </button>
                ))}
              </div>
              <article className="box doc">
                <h2 style={{ marginBottom: 14 }}>
                  {docs[activeDocIdx]?.t}
                </h2>
                <p style={{ whiteSpace: 'pre-wrap' }}>
                  {docs[activeDocIdx]?.b}
                </p>
              </article>
            </div>
          </>
        )}

        {tab === 'needs' && (
          <>
            <div className="ph">
              <div>
                <h1>Needs desk</h1>
                <p className="sub">
                  Every need has a code, a priority and a clock. Never a name.
                </p>
              </div>
              <button type="button" onClick={() => setTab('guide')}>
                Open Community guide
              </button>
            </div>

            <div className="ex-note">
              <b>Safe intake, not case notes</b>
              <p>
                Use a broad coded area and the minimum necessary description. Never
                enter names, contact details, identity numbers or exact shelter
                coordinates. Immediate danger or a safeguarding concern must go to
                authorized local emergency or safeguarding channels—not this form.
              </p>
            </div>

            <form className="box compose" onSubmit={createNeed} style={{ marginBottom: 18 }}>
              <select
                aria-label="Need category"
                value={nKind}
                onChange={(e) => {
                  const kind = e.target.value as (typeof NEED_TYPES)[number];
                  setNKind(kind);
                  setNDetail(NEED_DETAIL_OPTIONS[kind][0] ?? '');
                }}
              >
                {NEED_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <select
                aria-label="Need priority"
                value={nPriority}
                onChange={(e) =>
                  setNPriority(e.target.value as (typeof NEED_PRIORITIES)[number])
                }
              >
                {NEED_PRIORITIES.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
              <select
                value={nArea}
                onChange={(e) =>
                  setNArea(e.target.value as (typeof NEED_AREA_CODES)[number])
                }
                aria-label="Broad coded area"
              >
                {NEED_AREA_CODES.map((area) => (
                  <option key={area}>{area}</option>
                ))}
              </select>
              <select
                className="grow"
                value={nDetail}
                onChange={(e) => setNDetail(e.target.value)}
                aria-label="Coded need description"
                required
              >
                {(NEED_DETAIL_OPTIONS[nKind] ?? []).map((detail) => (
                  <option key={detail}>{detail}</option>
                ))}
              </select>
              <label className="need-consent">
                <input
                  type="checkbox"
                  checked={nConsent}
                  onChange={(e) => setNConsent(e.target.checked)}
                />
                <span>
                  Permission to share only this coded need for an authorized referral.
                </span>
              </label>
              <button className="hot" type="submit">
                Save need
              </button>
            </form>
            <p className="sub need-form-note">
              Leave consent unchecked until permission is clear. Referral remains
              disabled until consent is recorded.
            </p>

            <input
              className="wide need-search"
              type="search"
              value={needQuery}
              onChange={(e) => setNeedQuery(e.target.value)}
              placeholder="Search coded needs"
              aria-label="Search coded needs"
            />

            <div className="seg">
              {(['Open', 'Overdue', 'High priority', 'Closed'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={caseFilter === k ? 'on' : ''}
                  onClick={() => setCaseFilter(k)}
                >
                  {k}
                </button>
              ))}
            </div>

            {selectedNeed && (
              <div className="box" style={{ marginBottom: 18 }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <h2>
                      {selectedNeed.code.slice(0, 12)} · {selectedNeed.kind}
                    </h2>
                    <p className="sub">
                      {selectedNeed.area} — {selectedNeed.detail}
                    </p>
                    <p className="need-referral-note">
                      {selectedNeed.consent
                        ? 'Coded referral consent recorded. Verify the receiving service and share the minimum necessary information.'
                        : 'No referral sharing yet. Confirm permission before choosing a receiving service.'}
                    </p>
                  </div>
                  <button type="button" onClick={() => setSelectedNeedId(null)}>
                    Close
                  </button>
                </div>
                <div className="steps">
                  {STAGES.map((label, idx) => (
                    <span
                      key={label}
                      className={idx <= selectedNeed.stage ? 'on' : ''}
                    >
                      {label}
                    </span>
                  ))}
                </div>
                {(PLAYBOOK[selectedNeed.kind] ?? []).map((stepLabel, idx) => {
                  const doneSteps = selectedNeed.steps ?? [];
                  const checked = doneSteps.includes(idx);
                  return (
                    <label className="line" key={stepLabel}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const nextSteps = e.target.checked
                            ? [...new Set([...doneSteps, idx])]
                            : doneSteps.filter((x) => x !== idx);
                          updateNeed(selectedNeed.id, { steps: nextSteps });
                        }}
                      />
                      <span className="grow">{stepLabel}</span>
                    </label>
                  );
                })}
              </div>
            )}

            <div className="box scroll cases">
              <table>
                <thead>
                  <tr>
                    <th>Case</th>
                    <th>Need</th>
                    <th>Priority</th>
                    <th>Stage</th>
                    <th>Consent</th>
                    <th>With</th>
                    <th>Clock</th>
                    <th>Plan</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredNeeds.map((n) => {
                    const clk = formatClock(n);
                    return (
                      <tr key={n.id}>
                        <td>{n.code.slice(0, 10)}</td>
                        <td>
                          <b>{n.detail}</b>
                          <br />
                          <small>
                            {n.kind}, {n.area}
                          </small>
                        </td>
                        <td>{n.priority}</td>
                        <td>
                          <select
                            aria-label={`Stage for ${n.code}`}
                            value={n.stage}
                            onChange={(e) =>
                              updateNeed(n.id, { stage: Number(e.target.value) })
                            }
                          >
                            {STAGES.map((s, idx) => (
                              <option key={s} value={idx}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`Consent for ${n.code}`}
                            checked={n.consent}
                            onChange={(e) =>
                              updateNeed(n.id, { consent: e.target.checked })
                            }
                          />
                        </td>
                        <td>
                          <select
                            aria-label={`Send ${n.code} to`}
                            value={n.sent_to}
                            disabled={!n.consent}
                            onChange={(e) =>
                              updateNeed(n.id, {
                                sent_to: e.target.value,
                                stage: e.target.value ? Math.max(1, n.stage) : 0,
                              })
                            }
                          >
                            <option value="">Choose service…</option>
                            {REFERRAL_TARGETS.filter(Boolean).map((target) => (
                              <option key={target} value={target}>
                                {target}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <span
                            className={`chip ${clk.bad ? 'bad' : clk.warn ? 'warn' : ''}`}
                          >
                            {clk.text}
                          </span>
                        </td>
                        <td>
                          <button type="button" onClick={() => setSelectedNeedId(n.id)}>
                            Playbook
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredNeeds.length === 0 && (
                    <tr>
                      <td colSpan={8}>Nothing in this list.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === 'activity' && (
          <>
            <div className="ph">
              <div>
                <h1>Activity log</h1>
                <p className="sub">
                  Who did what, where, when and for whom. Counts only.
                </p>
              </div>
              {!props.demoMode && (
                <div className="row">
                  <a className="hot" href="/api/team/export?type=5w">
                    Export 5W CSV
                  </a>
                  <a href="/api/team/export?type=summary">Export summary CSV</a>
                </div>
              )}
            </div>

            <form className="box compose" onSubmit={createActivity} style={{ marginBottom: 18 }}>
              <select value={aSector} onChange={(e) => setASector(e.target.value)}>
                {SECTORS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <input
                className="grow"
                value={aWhat}
                onChange={(e) => setAWhat(e.target.value)}
                placeholder="Activity"
                required
              />
              <input
                value={aArea}
                onChange={(e) => setAArea(e.target.value)}
                placeholder="Block"
              />
              <input
                type="number"
                min={0}
                value={aGirls}
                onChange={(e) => setAGirls(Number(e.target.value))}
                placeholder="Girls"
              />
              <input
                type="number"
                min={0}
                value={aBoys}
                onChange={(e) => setABoys(Number(e.target.value))}
                placeholder="Boys"
              />
              <input
                type="number"
                min={0}
                value={aWomen}
                onChange={(e) => setAWomen(Number(e.target.value))}
                placeholder="Women"
              />
              <input
                type="number"
                min={0}
                value={aMen}
                onChange={(e) => setAMen(Number(e.target.value))}
                placeholder="Men"
              />
              <input
                type="number"
                min={0}
                value={aDisability}
                onChange={(e) => setADisability(Number(e.target.value))}
                placeholder="With disability"
              />
              <button className="hot" type="submit">
                Add activity
              </button>
            </form>

            <div className="box scroll cases">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Activity</th>
                    <th>Block</th>
                    <th>Girls</th>
                    <th>Boys</th>
                    <th>Women</th>
                    <th>Men</th>
                    <th>With disability</th>
                  </tr>
                </thead>
                <tbody>
                  {activities.map((a) => (
                    <tr key={a.id}>
                      <td>{a.day}</td>
                      <td>
                        {a.what}
                        <br />
                        <small>{a.sector}</small>
                      </td>
                      <td>{a.area}</td>
                      <td>{a.girls}</td>
                      <td>{a.boys}</td>
                      <td>{a.women}</td>
                      <td>{a.men}</td>
                      <td>{a.disability}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === 'feedback' && (
          <>
            <div className="ph">
              <div>
                <h1>Feedback</h1>
                <p className="sub">
                  Complaints and suggestions, without names. Safeguarding concerns
                  are isolated to focal persons only.
                </p>
              </div>
            </div>
            <div className="box">
              {feedback.map((f) => (
                <div className="line" key={f.id}>
                  <span className="grow">
                    <span className="chip">{f.kind}</span> {f.body}
                  </span>
                  {f.status === 'answered' ? (
                    <span className="chip ok">Answered</span>
                  ) : (
                    <button type="button" onClick={() => markFeedbackAnswered(f.id)}>
                      Mark answered
                    </button>
                  )}
                </div>
              ))}
              {feedback.length === 0 && <p className="sub">No feedback items yet.</p>}
            </div>
          </>
        )}

        {tab === 'safeguarding' && canSafeguarding && (
          <>
            <div className="ph">
              <div>
                <h1>Safeguarding &amp; PSEA register</h1>
                <p className="sub">
                  Restricted to Safeguarding Focal Person and Coordinator only.
                </p>
              </div>
            </div>
            <div className="box">
              {safeguarding.map((sg) => (
                <div className="line" key={sg.id}>
                  <span className="grow">
                    <span className="chip bad">{sg.category}</span>{' '}
                    <b>{sg.reference_code.slice(0, 10)}</b> — {sg.summary}
                  </span>
                  <select
                    aria-label={`Safeguarding status ${sg.reference_code}`}
                    value={sg.status}
                    onChange={(e) => updateSafeguarding(sg.id, e.target.value)}
                  >
                    <option value="open">Open</option>
                    <option value="triaged">Triaged</option>
                    <option value="referred">Referred</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
              ))}
              {safeguarding.length === 0 && (
                <p className="sub">No safeguarding reports recorded.</p>
              )}
            </div>
          </>
        )}

        {tab === 'guide' && (
          <CommunityGuide
            onNavigate={(destination) => setTab(destination)}
          />
        )}

        {tab === 'community' && (
          <>
            <div className="ph">
              <div>
                <p className="eyebrow">Listening & accountability</p>
                <h1>Community pulse</h1>
                <p className="sub">
                  A listening and decision loop: hear priorities, include voices
                  that are often missed, show what changed.
                </p>
              </div>
              <button type="button" onClick={() => setTab('guide')}>
                Open Community guide
              </button>
            </div>

            <div className="ex-note">
              <b>Privacy by design</b>
              <p>
                Use coded areas and minimum necessary information. Do not record
                names, phone numbers, identity numbers, exact shelter
                coordinates, survivor narratives or sensitive protection case
                details in this workspace.
              </p>
            </div>

            <div className="kpis">
              <div className="box">
                <b>{consultations.length}</b>
                <small>Listening sessions</small>
              </div>
              <div className="box">
                <b>
                  {consultations.filter((c) => c.status !== 'Completed').length}
                </b>
                <small>Actions still moving</small>
              </div>
              <div className="box">
                <b>{consultations.filter((c) => c.status === 'Completed').length}</b>
                <small>Follow-ups completed</small>
              </div>
            </div>

            <div className="cols" style={{ marginBottom: 18 }}>
              <form className="box" onSubmit={createConsultation}>
                <h2>Record a listening session</h2>
                <div className="row" style={{ marginTop: 10 }}>
                  <select
                    className="grow"
                    aria-label="Consultation topic"
                    value={cTopic}
                    onChange={(e) => setCTopic(e.target.value)}
                    required
                  >
                    {COMMUNITY_NEEDS.map((need) => (
                      <option key={need.id}>{need.title}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Consultation method"
                    value={cMethod}
                    onChange={(e) =>
                      setCMethod(e.target.value as (typeof CONSULTATION_METHODS)[number])
                    }
                  >
                    {CONSULTATION_METHODS.map((method) => (
                      <option key={method}>{method}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Participant group"
                    value={cGroup}
                    onChange={(e) =>
                      setCGroup(e.target.value as (typeof CONSULTATION_GROUPS)[number])
                    }
                  >
                    {CONSULTATION_GROUPS.map((group) => (
                      <option key={group}>{group}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    value={cCount}
                    onChange={(e) => setCCount(Number(e.target.value))}
                    placeholder="0 = undisclosed"
                    aria-label="Participant count; use 0 if undisclosed"
                  />
                </div>
                <div className="row" style={{ marginTop: 10 }}>
                  <select
                    className="grow"
                    aria-label="Coded signal heard"
                    value={cSignal}
                    onChange={(e) =>
                      setCSignal(e.target.value as (typeof CONSULTATION_SIGNALS)[number])
                    }
                    required
                  >
                    {CONSULTATION_SIGNALS.map((signal) => (
                      <option key={signal}>{signal}</option>
                    ))}
                  </select>
                  <select
                    className="grow"
                    aria-label="Coded agreed action"
                    value={cDecision}
                    onChange={(e) =>
                      setCDecision(e.target.value as (typeof CONSULTATION_DECISIONS)[number])
                    }
                    required
                  >
                    {CONSULTATION_DECISIONS.map((decision) => (
                      <option key={decision}>{decision}</option>
                    ))}
                  </select>
                  <button
                    className="hot"
                    type="submit"
                    disabled={consultationCountInvalid}
                  >
                    Save listening record
                  </button>
                </div>
                {consultationCountInvalid && (
                  <p className="small-cell-warning" role="alert">
                    Groups of 1–4 must be suppressed. Use 0 for an undisclosed count
                    or record at least 5 participants.
                  </p>
                )}
                <p className="sub consultation-privacy-note">
                  Counts are aggregate only. Do not use this form for names, contact
                  details, exact locations or survivor narratives.
                </p>
              </form>

              <div className="box">
                <h2>Participation coverage</h2>
                {[
                  ['Women and girls', 'Separate, accessible ways to influence programme decisions.'],
                  ['Young people', 'Age-appropriate feedback and meaningful roles.'],
                  ['People with disabilities and older people', 'Accessible formats and venues.'],
                  ['Rohingya and host-community voices', 'Include both perspectives in decisions and benefits.'],
                  ['Language and communication', 'Ask preferred language, interpreter and format needs; do not assume one language fits all.'],
                ].map(([t, d]) => (
                  <div className="line" key={t}>
                    <span className="grow">
                      <b>{t}</b>
                      <br />
                      <small>{d}</small>
                    </span>
                    <span className="chip">Prompt</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="cols">
              {consultations.map((c) => (
                <article className="box consultation-card" key={c.id}>
                  <div className="row consultation-card-top">
                    <span className="chip">{c.status}</span>
                    <small>{c.session_date} · {c.method}</small>
                  </div>
                  <h2>{c.topic}</h2>
                  <dl className="consultation-meta">
                    <div>
                      <dt>Group</dt>
                      <dd>{c.participant_group}</dd>
                    </div>
                    <div>
                      <dt>Participants</dt>
                      <dd>{formatParticipantCount(c.participant_count)}</dd>
                    </div>
                  </dl>
                  <p className="consultation-signal">
                    <b>You said:</b> {c.signal}
                  </p>
                  <p className="consultation-decision">
                    <b>We will do / did:</b> {c.decision}
                  </p>
                  <label className="consultation-status">
                    <span>Follow-up status</span>
                    <select
                      aria-label={`Follow-up status for ${c.topic}`}
                      value={c.status}
                      disabled={props.demoMode}
                      onChange={(e) => updateConsultationStatus(c.id, e.target.value)}
                    >
                      {CONSULTATION_STATUSES.map((status) => (
                        <option key={status}>{status}</option>
                      ))}
                    </select>
                  </label>
                </article>
              ))}
              {consultations.length === 0 && (
                <p className="sub">No listening records yet. Start with a broad topic.</p>
              )}
            </div>
          </>
        )}

        {tab === 'programmes' && (
          <>
            <div className="ph">
              <div>
                <h1>Programmes</h1>
              </div>
            </div>
            <form className="box" onSubmit={createProgramme} style={{ marginBottom: 18 }}>
              <div className="row">
                <input
                  className="grow"
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="Programme title"
                  required
                />
                <select value={pSector} onChange={(e) => setPSector(e.target.value)}>
                  {SECTORS.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="row" style={{ marginTop: 10 }}>
                <input
                  className="grow"
                  value={pObjective}
                  onChange={(e) => setPObjective(e.target.value)}
                  placeholder="Objective"
                  required
                />
                <input
                  className="grow"
                  value={pOutput}
                  onChange={(e) => setPOutput(e.target.value)}
                  placeholder="Output indicator"
                  required
                />
                <button className="hot" type="submit">
                  Create programme
                </button>
              </div>
            </form>
            <div className="cols">
              {programmes.map((p) => (
                <div className="box" key={p.id}>
                  <span className="chip">{p.sector}</span>
                  <h2 style={{ marginTop: 10 }}>{p.name}</h2>
                  <p className="sub">{p.objective}</p>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === 'quality' && (
          <>
            <div className="ph">
              <div>
                <h1>UN readiness &amp; Quality</h1>
              </div>
            </div>
            <div className="cols">
              <div className="box">
                <h2>Prepare these</h2>
                {UN_CHECKS.map(([title, desc], idx) => (
                  <label className="line" key={title}>
                    <input
                      type="checkbox"
                      checked={Boolean(orgSettings.readiness?.[String(idx)])}
                      disabled={!isCoordinator}
                      onChange={(e) => toggleReadiness(idx, e.target.checked)}
                    />
                    <span className="grow">
                      <b>{title}</b>
                      <br />
                      <small>{desc}</small>
                    </span>
                  </label>
                ))}
              </div>
              <div className="box">
                <h2>CHS nine commitments</h2>
                {CHS_COMMITMENTS.map((text, idx) => (
                  <div className="line" key={text}>
                    <span className="chip">0{idx + 1}</span>
                    <span className="grow">{text}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === 'resources' && (
          <>
            <div className="ph">
              <div>
                <h1>Resources</h1>
              </div>
            </div>
            <div className="cols">
              <div className="box">
                <h2>Programme budgets</h2>
                {budgets.map((b) => (
                  <div className="line" key={b.id}>
                    <span className="grow">
                      <b>{b.programme}</b>
                      <br />
                      <small>
                        Spent {b.spent} / Approved {b.approved} {b.currency}
                      </small>
                    </span>
                  </div>
                ))}
                {budgets.length === 0 && (
                  <p className="sub">No budgets configured yet.</p>
                )}
              </div>
              <form className="box" onSubmit={submitStockMovement}>
                <h2>Log stock movement</h2>
                <div className="row" style={{ marginTop: 10 }}>
                  <select
                    value={moveItemId}
                    onChange={(e) => setMoveItemId(Number(e.target.value))}
                  >
                    {stockItems.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.item} ({s.available} {s.unit})
                      </option>
                    ))}
                    {stockItems.length === 0 && (
                      <option value={0}>No stock items</option>
                    )}
                  </select>
                  <select
                    value={moveType}
                    onChange={(e) =>
                      setMoveType(
                        e.target.value as 'Receive' | 'Issue' | 'Adjustment',
                      )
                    }
                  >
                    <option value="Receive">Receive</option>
                    <option value="Issue">Issue</option>
                    <option value="Adjustment">Adjustment</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={moveQty}
                    onChange={(e) => setMoveQty(Number(e.target.value))}
                  />
                </div>
                <div className="row" style={{ marginTop: 10 }}>
                  <input
                    className="grow"
                    value={moveReason}
                    onChange={(e) => setMoveReason(e.target.value)}
                    placeholder="Reason / reference"
                    required
                  />
                  <button className="hot" type="submit" disabled={moveItemId === 0}>
                    Record
                  </button>
                </div>
              </form>
            </div>
          </>
        )}

        {tab === 'governance' && isCoordinator && (
          <>
            <div className="ph">
              <div>
                <h1>Governance, RBAC &amp; Audit Log</h1>
              </div>
            </div>
            <div className="box scroll" style={{ marginBottom: 18 }}>
              <h2>Workspace members</h2>
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Position</th>
                    <th>Role</th>
                    <th>Active</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.user_id}>
                      <td>{m.display_name || m.user_id}</td>
                      <td>{m.position_title}</td>
                      <td>
                        <select
                          value={m.role}
                          onChange={(e) => updateMember(m, e.target.value, m.active)}
                        >
                          {MEMBER_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          checked={m.active}
                          onChange={(e) => updateMember(m, m.role, e.target.checked)}
                        />
                      </td>
                    </tr>
                  ))}
                  {members.length === 0 && (
                    <tr>
                      <td colSpan={4}>No members loaded.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="box scroll" style={{ marginBottom: 18 }}>
              <h2>Policy register</h2>
              <table>
                <thead>
                  <tr>
                    <th>Policy</th>
                    <th>Owner</th>
                    <th>Status</th>
                    <th>Review</th>
                  </tr>
                </thead>
                <tbody>
                  {policies.map((pol) => (
                    <tr key={pol.id}>
                      <td>{pol.name}</td>
                      <td>{pol.owner_role}</td>
                      <td>{pol.status}</td>
                      <td>{pol.next_review}</td>
                    </tr>
                  ))}
                  {policies.length === 0 && (
                    <tr>
                      <td colSpan={4}>No policies recorded yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="box scroll">
              <h2>Immutable audit log</h2>
              <table>
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Role</th>
                    <th>Action</th>
                    <th>Resource</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td>{new Date(log.created_at).toLocaleString()}</td>
                      <td>{log.actor_role}</td>
                      <td>{log.action}</td>
                      <td>
                        {log.resource_type} {log.resource_id}
                      </td>
                    </tr>
                  ))}
                  {auditLogs.length === 0 && (
                    <tr>
                      <td colSpan={4}>No audit entries yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === 'sharing' && (
          <>
            <div className="ph">
              <div>
                <h1>Sharing</h1>
                <p className="sub">You decide what a partner sees.</p>
              </div>
            </div>
            <div className="cols">
              <div className="box">
                <h2>Partner can see ({orgSettings.org_code})</h2>
                {(
                  [
                    ['share_profile', 'Group profile'],
                    ['share_activity', 'K-anonymized attendance counts'],
                    ['share_needs', 'K-anonymized open need counts'],
                    ['share_safe', 'Self-reported safeguards'],
                  ] as const
                ).map(([key, label]) => (
                  <label className="line" key={key}>
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={orgSettings[key]}
                      disabled={!isCoordinator}
                      onChange={(e) => updateShareSetting(key, e.target.checked)}
                    />
                  </label>
                ))}
              </div>

              <form className="box" onSubmit={publishNotice}>
                <h2>Notice to the community</h2>
                <div className="row" style={{ marginTop: 12 }}>
                  <input
                    className="grow"
                    value={noticeText}
                    onChange={(e) => setNoticeText(e.target.value)}
                    placeholder="Short, plain message"
                    maxLength={300}
                    required
                  />
                  <button className="hot" type="submit">
                    Post
                  </button>
                </div>
                <div style={{ marginTop: 14 }}>
                  {notices.slice(0, 4).map((n) => (
                    <div className="line" key={n.id}>
                      <span>{n.body}</span>
                    </div>
                  ))}
                </div>
              </form>
            </div>
          </>
        )}

        {tab === 'safety' && (
          <>
            <div className="ph">
              <div>
                <h1>Safety</h1>
                <p className="sub">
                  Double-tap Escape at any time to hide this workspace behind a
                  plain clock and clear in-memory sensitive state.
                </p>
              </div>
            </div>
            <div className="box">
              <h2>Protect this device</h2>
              <div className="row" style={{ marginTop: 14 }}>
                <button type="button" className="hot" onClick={props.onHide}>
                  Hide screen now
                </button>
                <button type="button" onClick={props.onSignOut}>
                  Sign out &amp; erase session
                </button>
              </div>
            </div>
          </>
        )}
      </main>

      {searchOpen && (
        <div
          className="cmd-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          onClick={() => setSearchOpen(false)}
        >
          <div className="cmd-modal" onClick={(e) => e.stopPropagation()}>
            <input
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  e.stopPropagation();
                  setSearchOpen(false);
                }
              }}
              placeholder="Jump to a page or position"
              aria-label="Search"
            />
            <div className="cmd-list">
              {searchItems.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setTab(id);
                    setSearchOpen(false);
                    setSearchQuery('');
                  }}
                >
                  <span>{TAB_TITLES[id]}</span>
                  <em>Page</em>
                </button>
              ))}
              {searchItems.length === 0 && (
                <p className="sub">No match.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function OrgNodeCard({
  person,
  cls = '',
  dim = false,
}: {
  person: OrgPerson;
  cls?: string;
  dim?: boolean;
}) {
  const m = avgDuty(person);
  const behind = m < 60;
  return (
    <article
      className={`box node ${cls} ${behind ? 'behind' : ''} ${dim ? 'dim' : ''}`}
      style={
        {
          '--c': behind ? 'var(--hot)' : 'var(--ok)',
          '--hue': person.hue,
        } as React.CSSProperties
      }
    >
      <header>
        <span className="av">
          {initials(person.name)}
          <i className={person.checkedIn ? 'on' : ''} />
        </span>
        <div className="grow">
          <h2>{person.name}</h2>
          <small className={behind ? 'late' : ''}>
            {behind ? 'Behind' : 'On track'}
          </small>
        </div>
        <div className="ring" style={{ '--p': m } as React.CSSProperties}>
          <b>{m}</b>
        </div>
      </header>
      {person.duties.map(([label, val]) => (
        <div
          className="duty"
          key={label}
          style={{ '--c': val < 60 ? 'var(--hot)' : 'var(--ok)' } as React.CSSProperties}
        >
          <span>{label}</span>
          <em>{val}%</em>
          <div className="bar">
            <i style={{ width: `${val}%` }} />
          </div>
        </div>
      ))}
    </article>
  );
}
