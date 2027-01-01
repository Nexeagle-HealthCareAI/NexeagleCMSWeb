// The topics and kinds an article can have. Keep both lists the same as Doctor Dekho's
// (DoctorDekhoWeb/src/lib/health-wiki/topics.ts and kinds.ts): a value that is not in Doctor Dekho's list is not shown to readers.

export const MAX_TOPICS = 3;

export const TOPICS: { slug: string; label: string; group: 'sector' | 'health' }[] = [
  { slug: 'digital-health', label: 'Digital health', group: 'sector' },
  { slug: 'ai-in-healthcare', label: 'AI in healthcare', group: 'sector' },
  { slug: 'abdm', label: 'ABDM and health records', group: 'sector' },
  { slug: 'hospital-operations', label: 'Hospital operations', group: 'sector' },
  { slug: 'health-policy', label: 'Health policy', group: 'sector' },
  { slug: 'health-insurance', label: 'Health insurance', group: 'sector' },
  { slug: 'medical-research', label: 'Medical research', group: 'sector' },
  { slug: 'medical-devices', label: 'Medical devices and diagnostics', group: 'sector' },
  { slug: 'public-health', label: 'Public health', group: 'sector' },
  { slug: 'careers-in-healthcare', label: 'Careers in healthcare', group: 'sector' },
  { slug: 'heart-health', label: 'Heart health', group: 'health' },
  { slug: 'diabetes', label: 'Diabetes', group: 'health' },
  { slug: 'womens-health', label: "Women's health", group: 'health' },
  { slug: 'child-health', label: 'Child health', group: 'health' },
  { slug: 'mental-health', label: 'Mental health', group: 'health' },
  { slug: 'bones-and-joints', label: 'Bones and joints', group: 'health' },
  { slug: 'cancer', label: 'Cancer', group: 'health' },
  { slug: 'digestive-health', label: 'Digestive health', group: 'health' },
  { slug: 'kidney-and-urology', label: 'Kidney and urology', group: 'health' },
  { slug: 'nutrition-and-fitness', label: 'Nutrition and fitness', group: 'health' },
  { slug: 'healthy-ageing', label: 'Healthy ageing', group: 'health' },
  { slug: 'first-aid-and-emergencies', label: 'First aid and emergencies', group: 'health' },
];

/** The topics to offer for an article of this type: its own group first. */
export const topicsFor = (type: 'MEDICAL' | 'SECTOR_UPDATE') => {
  const own = type === 'SECTOR_UPDATE' ? 'sector' : 'health';
  return [...TOPICS.filter((t) => t.group === own), ...TOPICS.filter((t) => t.group !== own)];
};

export const ARTICLE_KINDS: { value: string; label: string }[] = [
  { value: 'ANALYSIS', label: 'Analysis' },
  { value: 'RESEARCH', label: 'Research explained' },
  { value: 'CASE_STUDY', label: 'Case study' },
  { value: 'ENGINEERING', label: 'Engineering' },
  { value: 'OPINION', label: 'Opinion' },
];
