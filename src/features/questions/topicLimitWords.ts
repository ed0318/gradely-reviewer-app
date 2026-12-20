import { MAX_TOPIC_QUESTIONS } from '@/lib/pointUnits';

/** The words of "a topic holds at most 100 questions", in every place a question comes in: Add, Next, templates and Excel. */

/** Add question and Next question at the limit: the title and the body (a dialog), and both together (a line). */
export const TOPIC_FULL_TITLE = 'This topic is full';
export const TOPIC_FULL_BODY = `A topic holds up to ${MAX_TOPIC_QUESTIONS} questions. Delete some, or make another topic.`;
export const TOPIC_FULL_MESSAGE = `${TOPIC_FULL_TITLE}. ${TOPIC_FULL_BODY}`;

/** The template and Excel screens, with no room left. */
export const TOPIC_FULL_LINE = `This topic is full. It holds up to ${MAX_TOPIC_QUESTIONS} questions.`;

/** Template screen: more ticked than the topic has room for. */
export const describeTooManyPicked = (picked: number, room: number): string =>
  `You picked ${picked}, but this topic has room for ${room}. Untick ${picked - room} to continue.`;

/** Excel preview: more new questions than the topic has room for. */
export const describeExcelRoomNote = (room: number): string =>
  `This topic has room for ${room === 1 ? '1 more question' : `${room} more questions`}, so ${room === 1 ? 'the first one' : `the first ${room}`} will be added. Make another topic for the rest.`;
