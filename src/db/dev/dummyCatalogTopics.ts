import type { RandomSource } from '@/features/exams/pickExamQuestions';
import { CATALOG_TITLES } from './dummyCatalogTitles';
import { createSeededRandom } from './dummyExamData';
import type { Fact, FactBank } from './dummyFactBank';
import { GENERAL_FACT_BANKS } from './dummyFactsGeneral';
import { PROFESSIONAL_FACT_BANKS } from './dummyFactsProfessional';
import { buildQuestions, essay, identification, multiple, trueFalse, type Draft } from './dummyQuestionDrafts';
import type { DummyTopic } from './dummyTopicData';

/**
 * DEV ONLY. 196 more topics for Philippine students and board-exam reviewees
 * (Civil Service, LET, NLE, Criminology, CPA, Engineering, Psychometrician,
 * Senior High and more), so the topic lists and Home have something to scroll.
 * Each topic draws 5 to 40 questions from a fact bank with the seeded random, so
 * the same phone always gets the same topics. Written by `seedDummyTopics.ts`.
 */

type Form = 'multiple' | 'truefalse' | 'identification';

const FORM_WEIGHTS: ReadonlyArray<readonly [Form, number]> = [
  ['multiple', 0.55],
  ['truefalse', 0.25],
  ['identification', 0.2],
];
const MIN_QUESTIONS = 5;
const MAX_QUESTIONS = 40;
/** A longer answer reads badly as a typed answer, so that fact is only asked in the other two forms. */
const MAX_IDENTIFICATION_ANSWER_LENGTH = 34;
const DIRECTIONS = ['', '', 'Read each item carefully.', 'Choose the best answer.', 'Write your answer on the line provided.'];

const FACT_BANKS: readonly FactBank[] = [...GENERAL_FACT_BANKS, ...PROFESSIONAL_FACT_BANKS];

function hashText(text: string): number {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
  return hash >>> 0;
}

function shuffled<Item>(items: readonly Item[], random: RandomSource): Item[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapWith = Math.floor(random() * (index + 1));
    [copy[index], copy[swapWith]] = [copy[swapWith], copy[index]];
  }
  return copy;
}

/** The forms one fact may take, the likeliest first, so each fact is asked in a different form each round. */
function chooseFormOrder(fact: Fact, random: RandomSource): Form[] {
  const allowed = FORM_WEIGHTS.filter(([form]) => form !== 'identification' || fact[1].length <= MAX_IDENTIFICATION_ANSWER_LENGTH);
  let roll = random() * allowed.reduce((sum, [, weight]) => sum + weight, 0);
  const first = allowed.find(([, weight]) => (roll -= weight) < 0)?.[0] ?? allowed[0][0];
  return [first, ...shuffled(allowed.map(([form]) => form).filter((form) => form !== first), random)];
}

function draftFromFact(fact: Fact, form: Form, bank: FactBank, random: RandomSource): Draft {
  const [prompt, answer, ...wrong] = fact;
  const point = random() < 0.12 ? 2 : 1;
  switch (form) {
    case 'multiple': {
      const choices = shuffled([answer, ...wrong], random);
      return multiple(prompt, choices, choices.indexOf(answer), point);
    }
    case 'truefalse': {
      const isTrue = random() < 0.5;
      const shown = isTrue ? answer : wrong[Math.floor(random() * wrong.length)];
      const statement = bank.language === 'fil' ? `Tama o mali: ang sagot sa "${prompt}" ay ${shown}.` : `True or false: the answer to "${prompt}" is ${shown}.`;
      return trueFalse(statement, isTrue, point);
    }
    case 'identification':
      return identification(prompt, answer, point);
  }
}

function countEssays(questionCount: number): number {
  if (questionCount < 10) return 0;
  if (questionCount < 20) return 1;
  return questionCount < 30 ? 2 : 3;
}

function buildDrafts(bank: FactBank, random: RandomSource): Draft[] {
  const wanted = MIN_QUESTIONS + Math.floor(random() * (MAX_QUESTIONS - MIN_QUESTIONS + 1));
  const essayCount = Math.min(countEssays(wanted), bank.essays.length);
  const facts = shuffled(bank.facts, random).map((fact) => ({ fact, forms: chooseFormOrder(fact, random) }));
  const drafts: Draft[] = [];
  // Round by round, so a short topic gets one form per fact and a long one asks the same facts in other forms.
  for (let round = 0; round < FORM_WEIGHTS.length && drafts.length < wanted - essayCount; round += 1) {
    for (const { fact, forms } of facts) {
      if (drafts.length >= wanted - essayCount) break;
      if (forms[round]) drafts.push(draftFromFact(fact, forms[round], bank, random));
    }
  }
  for (const [prompt, guide] of shuffled(bank.essays, random).slice(0, essayCount)) {
    drafts.push(essay(prompt, guide, 4 + Math.floor(random() * 5), 5));
  }
  return drafts;
}

/** Position 0 of every subject first, then position 1, so the newest topics are a mix of subjects. */
export function buildCatalogTopics(): DummyTopic[] {
  const topics: DummyTopic[] = [];
  const perBank = Math.max(...FACT_BANKS.map((bank) => CATALOG_TITLES[bank.key].length));
  for (let position = 0; position < perBank; position += 1) {
    for (const bank of FACT_BANKS) {
      const entry = CATALOG_TITLES[bank.key][position];
      if (!entry) continue;
      const id = `dev-seed-${bank.key}-${position + 1}`;
      const random = createSeededRandom(hashText(id));
      const generalDirections = DIRECTIONS[Math.floor(random() * DIRECTIONS.length)];
      topics.push({ id, title: entry[0], subjectLabel: entry[1], generalDirections, questions: buildQuestions(id, buildDrafts(bank, random)) });
    }
  }
  return topics;
}
