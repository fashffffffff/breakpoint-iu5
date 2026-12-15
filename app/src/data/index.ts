import { EXAM_TICKETS } from './examTickets';
import { MATH_CASES } from './mathCases';
import { PHYSICS_CASES } from './physicsCases';
import { PRACTICE_PROBLEMS } from './practiceProblems';
import { SWIPE_CARDS, type SwipeCard } from './swipeCards';
import { THEORY_TOPICS } from './theoryTopics';
import type { DebugCase, ExamTicket, PracticeProblem, TheoryTopic } from './types';

export {
  MATH_CASES,
  PHYSICS_CASES,
  THEORY_TOPICS,
  PRACTICE_PROBLEMS,
  SWIPE_CARDS,
  EXAM_TICKETS,
};

export type { SwipeCard };

export const ALL_CASES: DebugCase[] = [...MATH_CASES, ...PHYSICS_CASES];

export const BLITZ_CASE_IDS: string[] = [
  'math-equiv-sum',
  'phys-static-friction',
  'phys-loop-the-loop',
];

export function getCaseById(id: string): DebugCase | undefined {
  return ALL_CASES.find((item) => item.id === id);
}

export function getTheoryById(id: string): TheoryTopic | undefined {
  return THEORY_TOPICS.find((item) => item.id === id);
}

export function getProblemById(id: string): PracticeProblem | undefined {
  return PRACTICE_PROBLEMS.find((item) => item.id === id);
}

export function getTicketById(id: string): ExamTicket | undefined {
  return EXAM_TICKETS.find((item) => item.id === id);
}
