export interface ResearchSource {
  label: string;
  date: string;
  url: string;
}

export const RESEARCH_SOURCES = {
  unhcrCountry: {
    label: 'UNHCR — Bangladesh country strategy',
    date: 'Accessed 31 Dec 2026',
    url: 'https://www.unhcr.org/where-we-work/countries/bangladesh',
  },
  unhcrRemarks: {
    label: 'UNHCR — High Commissioner remarks on the Rohingya crisis',
    date: '23 Sep 2026',
    url: 'https://www.unhcr.org/news/speeches-and-statements/remarks-high-commissioner-high-level-event-rohingya-crisis',
  },
  unicef: {
    label: 'UNICEF — 2026 Humanitarian Action for Children: Bangladesh',
    date: '2026',
    url: 'https://www.unicef.org/media/176901/file/2026-HAC-Bangladesh.pdf',
  },
  unfpa: {
    label: 'UNFPA — Cox’s Bazar, Bangladesh',
    date: '2026 operational coverage; accessed 31 Dec 2026',
    url: 'https://www.unfpa.org/coxs-bazar-bangladesh',
  },
  wfp: {
    label: 'WFP — Bangladesh country page',
    date: 'Accessed 31 Dec 2026',
    url: 'https://www.wfp.org/countries/bangladesh',
  },
  iom: {
    label: 'IOM — 2025–26 Joint Response Plan launch',
    date: '24 Mar 2025',
    url: 'https://www.iom.int/news/un-and-partners-seek-usd-9345m-life-saving-aid-15-million-rohingya-refugees-and-their-hosts-bangladesh',
  },
  localization: {
    label: 'UNHCR — Guidelines on Localization',
    date: 'Oct 2025',
    url: 'https://data.unhcr.org/en/documents/details/119014',
  },
  language: {
    label: 'Translators without Borders — Languages in the Rohingya response',
    date: '2018; historical guidance — revalidate locally',
    url: 'https://translatorswithoutborders.org/wp-content/uploads/2019/09/Languages-in-the-Rohingya-response_Cross-Border.pdf',
  },
  refugeesInternational: {
    label: 'Refugees International — Hope amid Despair',
    date: '2022; historical context',
    url: 'https://www.refugeesinternational.org/reports-briefs/hope-amid-despair-finding-solutions-for-rohingya-in-bangladesh/',
  },
  malaysia: {
    label: 'UNHCR Malaysia — Figures at a glance',
    date: 'August 2026 snapshot',
    url: 'https://www.unhcr.org/my/what-we-do/figures-glance-malaysia',
  },
  indonesia: {
    label: 'UNHCR — Annual Results Report 2025: Indonesia',
    date: '2025 results; published 2026',
    url: 'https://www.unhcr.org/us/sites/en-us/files/2026-06/unhcr-annual-results-report-2025-indonesia_61.pdf',
  },
  repatriation: {
    label: 'UNHCR — Statement on voluntary repatriation to Myanmar',
    date: '2018; principles require current local verification',
    url: 'https://www.unhcr.org/news/press-releases/statement-un-high-commissioner-refugees-repatriation-rohingya-refugees-myanmar',
  },
  memoryCentre: {
    label: 'IOM — Rohingya Cultural Memory Centre',
    date: 'Community-led heritage and psychosocial initiative',
    url: 'https://rohingyaculturalmemorycentre.iom.int/',
  },
  communityProtection: {
    label: 'UNHCR — Community-based protection',
    date: 'Accessed 31 Dec 2026',
    url: 'https://www.unhcr.org/what-we-do/protect-human-rights/protection/community-based-protection',
  },
} satisfies Record<string, ResearchSource>;

export interface CommunityNeed {
  id: string;
  title: string;
  summary: string;
  listenFor: string[];
  response: string;
  source: ResearchSource;
}

export const COMMUNITY_NEEDS: CommunityNeed[] = [
  {
    id: 'protection',
    title: 'Protection & safe referral',
    summary:
      'Safety, dignity, documentation and access to protection services remain connected needs. Risks can differ by person, household and location.',
    listenFor: [
      'Insecurity, threats, trafficking or exploitation',
      'Gender-based violence or child-protection concerns',
      'Documentation and legal-assistance barriers',
    ],
    response:
      'Use coded referral only. Route urgent safety concerns through authorized safeguarding channels; never place a survivor narrative in the general workspace.',
    source: RESEARCH_SOURCES.unhcrCountry,
  },
  {
    id: 'shelter-wash',
    title: 'Shelter, WASH & disaster readiness',
    summary:
      'Overcrowding, extreme weather and crowded settlements make safe shelter, water, sanitation, hygiene and accessible routes essential.',
    listenFor: [
      'Flood, cyclone, fire or landslide exposure',
      'Water, sanitation, hygiene or cooking-fuel gaps',
      'Safe routes and accessible shelter',
    ],
    response:
      'Record a coded area and broad hazard only. Never store exact shelter coordinates or identify a household.',
    source: RESEARCH_SOURCES.unhcrCountry,
  },
  {
    id: 'health',
    title: 'Health, nutrition & wellbeing',
    summary:
      'Primary care, maternal and newborn care, disease prevention, nutrition and mental-health support need accessible, confidential pathways.',
    listenFor: [
      'Primary care, maternal/newborn care or disease prevention',
      'Malnutrition or mental-health support',
      'Accessibility and confidentiality barriers',
    ],
    response:
      'Refer to qualified services and current local guidance. This workspace does not provide medical advice.',
    source: RESEARCH_SOURCES.unicef,
  },
  {
    id: 'education',
    title: 'Education & youth pathways',
    summary:
      'Learning continuity, recognized pathways, safe learning spaces and skills development are protection and future opportunities.',
    listenFor: [
      'Learning continuity and recognized pathways',
      'Adolescent skills and safe learning spaces',
      'Language and disability barriers',
    ],
    response:
      'Support community-led learning and referral. Verify current curriculum, certification and safeguarding requirements.',
    source: RESEARCH_SOURCES.unicef,
  },
  {
    id: 'livelihoods',
    title: 'Livelihoods & self-reliance',
    summary:
      'Skills, income and safe work matter alongside immediate assistance, while host communities face their own economic pressures.',
    listenFor: [
      'Skills, income and safe work',
      'Host-community economic pressure',
      'Avoid exploitative or unsafe work',
    ],
    response:
      'Facilitate voluntary skills and market referrals. Do not use community records for recruitment or unpaid labour.',
    source: RESEARCH_SOURCES.wfp,
  },
  {
    id: 'inclusion',
    title: 'Participation, language & inclusion',
    summary:
      'Community leadership and accessible communication shape whether people can participate safely and be heard.',
    listenFor: [
      'Rohingya-led leadership and women, youth and disability representation',
      'Preferred language and accessible formats',
      'Host-community voices',
    ],
    response:
      'Use community-reviewed multilingual channels and multiple formats. Offer feedback without identifiers.',
    source: RESEARCH_SOURCES.language,
  },
  {
    id: 'documentation',
    title: 'Documentation & durable solutions',
    summary:
      'Civil documentation, legal assistance, family unity and durable solutions require authorized, rights-based support.',
    listenFor: [
      'Registration or civil documentation',
      'Legal assistance and family unity',
      'Safe, voluntary, dignified return or third-country pathways',
    ],
    response:
      'Refer to authorized legal and protection services. Never promise return, resettlement, status or a legal outcome.',
    source: RESEARCH_SOURCES.unhcrRemarks,
  },
  {
    id: 'host-communities',
    title: 'Host communities & social cohesion',
    summary:
      'Refugee and host-community needs overlap around services, livelihoods, the environment and peaceful coexistence.',
    listenFor: [
      'Pressure on services, livelihoods and the environment',
      'Shared needs and peaceful coexistence',
      'Inclusive planning',
    ],
    response:
      'Include host communities in coded listening and partner planning so support is shared and accountable.',
    source: RESEARCH_SOURCES.unhcrCountry,
  },
];

export interface InternationalContext {
  id: string;
  title: string;
  context: string;
  questions: string[];
  source: ResearchSource;
  limitation: string;
}

/**
 * A starting lens, not a complete regional needs assessment. Conditions and
 * legal frameworks differ between countries and between diaspora communities.
 */
export const INTERNATIONAL_CONTEXT: InternationalContext[] = [
  {
    id: 'malaysia',
    title: 'Malaysia — urban displacement and legal pathways',
    context:
      'UNHCR reports a large registered refugee population in Malaysia, including Rohingya and other people from Myanmar. Urban location, documentation, education, health and livelihood access require different questions from camp-based response.',
    questions: [
      'Which documentation and protection services are available locally?',
      'Are children able to access learning and caregivers able to find safe work?',
      'What family reunification or other authorized pathways exist?',
    ],
    source: RESEARCH_SOURCES.malaysia,
    limitation:
      'The August 2026 figures describe registered people, not every Rohingya person in the country. Do not reuse them as a current total or as a Bangladesh figure.',
  },
  {
    id: 'indonesia',
    title: 'Indonesia — arrival, temporary hosting and onward solutions',
    context:
      'UNHCR’s 2025 Indonesia results describe registration, protection, health and assistance alongside constrained resources and limited onward solutions. Arrival and temporary hosting should be assessed separately from long-term settlement.',
    questions: [
      'Are arrival, disembarkation and referral routes safe and accessible?',
      'Which health, education and livelihood barriers remain?',
      'What voluntary, safe and durable options are actually available?',
    ],
    source: RESEARCH_SOURCES.indonesia,
    limitation:
      'This is a 2025 operational report, not a real-time assessment. Verify current local rules and community priorities before using it for planning.',
  },
  {
    id: 'diaspora',
    title: 'Diaspora — identity, wellbeing and responsibility',
    context:
      'IOM’s Rohingya Cultural Memory Centre describes community-led documentation of heritage for psychosocial wellbeing. Diaspora engagement can support memory, skills and connection, but must follow community choices and safeguarding boundaries.',
    questions: [
      'How do Rohingya-led organizations want their stories and knowledge used?',
      'What consent is needed for cultural material or personal testimony?',
      'How can diaspora support complement rather than replace local leadership?',
    ],
    source: RESEARCH_SOURCES.memoryCentre,
    limitation:
      'One initiative is not representative of every diaspora community. Contact and collaboration require independent verification and do not imply endorsement.',
  },
  {
    id: 'return',
    title: 'Return and third-country pathways — choice and rights',
    context:
      'UNHCR’s public principles emphasize free, informed and individual choice, safety, dignity and rights. Current conditions and available pathways must be assessed rather than assumed.',
    questions: [
      'Are return or third-country options voluntary and informed?',
      'Are citizenship, movement, education and safety addressed?',
      'Who can provide authorized legal information without promising an outcome?',
    ],
    source: RESEARCH_SOURCES.repatriation,
    limitation:
      'The repatriation statement is historical. Pair it with current UNHCR guidance and local legal advice; never use this guide to pressure a decision.',
  },
];

export interface PartnerContact {
  id: string;
  name: string;
  kind: string;
  focus: string;
  url: string;
  contactUrl: string;
}

/** Prospective institutional contact points only. None implies an affiliation. */
export const PARTNER_CONTACTS: PartnerContact[] = [
  {
    id: 'unhcr',
    name: 'UNHCR Bangladesh',
    kind: 'UN refugee agency',
    focus: 'Protection, documentation, essential services and durable solutions',
    url: 'https://www.unhcr.org/where-we-work/countries/bangladesh',
    contactUrl: 'https://help.unhcr.org/bangladesh/contact-unhcr/',
  },
  {
    id: 'iom',
    name: 'IOM Bangladesh',
    kind: 'UN migration agency',
    focus: 'Shelter, protection, health, livelihoods and disaster response',
    url: 'https://bangladesh.iom.int/',
    contactUrl: 'https://bangladesh.iom.int/',
  },
  {
    id: 'unicef',
    name: 'UNICEF Bangladesh',
    kind: 'UN children’s agency',
    focus: 'Child health, nutrition, WASH, education and child protection',
    url: 'https://www.unicef.org/bangladesh/',
    contactUrl: 'https://www.unicef.org/bangladesh/',
  },
  {
    id: 'wfp',
    name: 'WFP Bangladesh',
    kind: 'UN food agency',
    focus: 'Food assistance, nutrition, school feeding and resilience',
    url: 'https://www.wfp.org/countries/bangladesh',
    contactUrl: 'https://www.wfp.org/countries/bangladesh',
  },
  {
    id: 'unfpa',
    name: 'UNFPA Bangladesh',
    kind: 'UN population agency',
    focus: 'Maternal and newborn care, GBV response and youth programmes',
    url: 'https://bangladesh.unfpa.org/en',
    contactUrl: 'https://bangladesh.unfpa.org/en',
  },
  {
    id: 'refugees-international',
    name: 'Refugees International',
    kind: 'International advocacy organization',
    focus: 'Protection research, civil society and durable-solutions advocacy',
    url: 'https://www.refugeesinternational.org/reports-briefs/hope-amid-despair-finding-solutions-for-rohingya-in-bangladesh/',
    contactUrl: 'https://www.refugeesinternational.org/',
  },
];

export const PARTNERSHIP_PRINCIPLES = [
  'Start with consultation with Rohingya-led and community-based organizations, including women, youth, older people and persons with disabilities.',
  'Verify registration, safeguarding, consent, referral capacity and current contacts before engagement.',
  'Use transparent, equitable agreements and include host communities in benefits and decision-making—not only in data collection.',
  'No entry in this directory is a confirmed partnership or endorsement. Confirm authorization through official channels.',
] as const;

export const PARTNERSHIP_SOURCE = {
  label: 'UNHCR — Guidelines on Localization (OG/2025/04)',
  date: 'Oct 2025; consult current local guidance',
  url: RESEARCH_SOURCES.localization.url,
} satisfies ResearchSource;
