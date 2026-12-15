export type Subject = 'math' | 'physics';

export type SimMode = 'bug' | 'compare' | 'reality';

export interface ProofStep {
  id: string;
  stepNumber: number;
  title: string;
  tex: string;
  note: string;
  isBug: boolean;
  /** Shown when a student clicks a valid step by mistake */
  wrongClickHint?: string;
  /** Shown when a student catches the bug step */
  bugRevealTitle?: string;
  bugRevealBody?: string;
}

export interface PatchOption {
  id: string;
  label: string;
  tex: string;
  isCorrect: boolean;
  feedback: string;
}

export interface ParamControl {
  key: string;
  label: string;
  unit?: string;
  min: number;
  max: number;
  step: number;
  decimals?: number;
}

export interface SensorReading {
  label: string;
  bugValue: string;
  realityValue: string;
  status: 'ok' | 'danger' | 'warn';
}

export interface DebugCase {
  id: string;
  subject: Subject;
  title: string;
  shortTag: string;
  trapLabel: string;
  difficulty: 1 | 2 | 3;
  rkTopic: string;
  problemText: string;
  problemTex: string;
  bugSummary: string;
  steps: ProofStep[];
  patches: PatchOption[];
  rkRule: string;
  crossLinkCaseId?: string;
  crossLinkReason?: string;
  defaultParams: Record<string, number>;
  paramControls: ParamControl[];
  computeSensors: (params: Record<string, number>) => SensorReading[];
}

export interface MathCurveSpec {
  evaluateReality: (x: number, params: Record<string, number>) => number | null;
  evaluateBug: (x: number, params: Record<string, number>) => number | null;
  getDomain: (params: Record<string, number>) => {
    xMin: number;
    xMax: number;
    yMin: number;
    yMax: number;
    probeX: number;
    targetLimitX?: number;
    targetRealityY?: number;
    targetBugY?: number;
    asymptoteX?: number;
    shadeArea?: boolean;
    envelope?: (x: number) => [number, number] | null;
  };
}

export interface TheoryFormulaBlock {
  label: string;
  tex: string;
  note: string;
}

export interface TheoryCheatRow {
  left: string;
  right: string;
  warning?: string;
}

export interface TheoryQuickCheck {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface TheoryTopic {
  id: string;
  subject: Subject;
  title: string;
  rkTag: string;
  readMinutes: number;
  summary: string;
  formulas: TheoryFormulaBlock[];
  cheatTableTitle: string;
  cheatRows: TheoryCheatRow[];
  rkTrapWarning: string;
  quickCheck: TheoryQuickCheck;
  linkedDebugCaseIds: string[];
  linkedProblemIds: string[];
}

export interface PracticeOption {
  id: string;
  label: string;
  tex?: string;
  isCorrect: boolean;
  feedback: string;
}

export interface PracticeProblem {
  id: string;
  subject: Subject;
  title: string;
  topicTag: string;
  difficulty: 1 | 2 | 3;
  problemText: string;
  problemTex: string;
  hints: string[];
  options: PracticeOption[];
  solutionSteps: Array<{ label: string; tex: string }>;
  linkedTheoryId: string;
  linkedDebugCaseId?: string;
}

export interface ExamQuestion {
  id: string;
  partLabel: string;
  kind: 'theory' | 'debug' | 'problem';
  points: number;
  prompt: string;
  promptTex?: string;
  options: PracticeOption[];
  explanation: string;
  linkedTheoryId?: string;
  linkedDebugCaseId?: string;
}

export interface ExamTicket {
  id: string;
  title: string;
  subtitle: string;
  subject: Subject | 'mix';
  rkLabel: string;
  durationMin: number;
  questions: ExamQuestion[];
}
