import { SystemMode } from './routh';

export interface SystemPreset {
  id: string;
  label: string;
  shortTag: string;
  mode: SystemMode;
  numerator: string;
  denominator: string;
  expectedOutcome: 'stable' | 'marginal' | 'unstable';
  description: string;
}

export const SYSTEM_PRESETS: SystemPreset[] = [
  {
    id: 'stable-4th',
    label: 'Stable 4th-Order',
    shortTag: '4th Order',
    mode: 'closed-loop',
    numerator: '50',
    denominator: 's^4 + 5s^3 + 20s^2 + 40s + 50',
    expectedOutcome: 'stable',
    description: 'All four poles strictly in open LHP with zero sign changes.',
  },
  {
    id: 'neg-polarity',
    label: 'Negative Polarity (Auto-Normalize)',
    shortTag: 'Auto-Normalize',
    mode: 'closed-loop',
    numerator: '-6',
    denominator: '-s^3 - 4s^2 - 6s - 6',
    expectedOutcome: 'stable',
    description: 'Negative leading coefficient multiplied by -1 prior to tabulation.',
  },
  {
    id: 'unstable-2rhp',
    label: 'Unstable (2 RHP Poles)',
    shortTag: '2 RHP',
    mode: 'closed-loop',
    numerator: '24',
    denominator: 's^3 + s^2 + 2s + 24',
    expectedOutcome: 'unstable',
    description: 'Passes necessary conditions yet yields 2 first-column sign changes.',
  },
  {
    id: 'case-a-epsilon',
    label: 'Case A: Zero Pivot (ε-Method)',
    shortTag: 'ε-Method',
    mode: 'closed-loop',
    numerator: '10',
    denominator: 's^5 + 2s^4 + 2s^3 + 4s^2 + 11s + 10',
    expectedOutcome: 'unstable',
    description: 'Zero first entry in s³ row resolved via symbolic ε → 0⁺ propagation.',
  },
  {
    id: 'case-b-marginal',
    label: 'Case B: Vanishing Row (Marginally Stable ±j)',
    shortTag: 'Marginal ±j',
    mode: 'closed-loop',
    numerator: '4',
    denominator: 's^5 + 4s^4 + 8s^3 + 8s^2 + 7s + 4',
    expectedOutcome: 'marginal',
    description: 'All-zero s¹ row yields A(s) = 4s² + 4 with simple jω roots ±j.',
  },
  {
    id: 'case-b-unstable-6th',
    label: 'Case B: Vanishing Row (Unstable 6th-Order)',
    shortTag: '6th Order',
    mode: 'closed-loop',
    numerator: '72',
    denominator: 's^6 + 4s^5 + 12s^4 + 16s^3 + 41s^2 + 36s + 72',
    expectedOutcome: 'unstable',
    description: 'Auxiliary quartic A(s) = 8s⁴ + 32s² + 72 produces symmetric complex quadruplets.',
  },
  {
    id: 'repeated-jw',
    label: 'Repeated jω Poles (Unstable Boundary)',
    shortTag: 'Repeated jω',
    mode: 'closed-loop',
    numerator: '1',
    denominator: 's^5 + s^4 + 2s^3 + 2s^2 + s + 1',
    expectedOutcome: 'unstable',
    description: 'Consecutive vanishing rows detect double poles at s = ±j (multiplicity 2).',
  },
  {
    id: 'unity-feedback-k390',
    label: 'Unity Feedback Marginal Gain (K = 390)',
    shortTag: 'G(s) K=390',
    mode: 'unity-feedback',
    numerator: '390',
    denominator: 's^3 + 13s^2 + 30s',
    expectedOutcome: 'marginal',
    description: 'Unity feedback 1 + G(s) = 0 forms s³ + 13s² + 30s + 390 = 0 with ±j√30 poles.',
  },
];
