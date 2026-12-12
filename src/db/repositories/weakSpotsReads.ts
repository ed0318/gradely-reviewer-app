import type { SQLiteDatabase } from 'expo-sqlite';
import type { AttemptChoice, QuestionType } from '../records';
import type { WeakSpotsJudgedItem, WeakSpotsTopicGroup, WeakSpotsTopicMenu, WeakSpotsWindowAttempt } from './narrowReadRecords';
import { buildPlaceholders } from './sqlPlaceholders';

/**
 * The narrow reads behind Progress › Weak spots: the topic menu as one grouped count, the window as one
 * `LIMIT` read, and the window's items as one batched read (no query per attempt). Only finished attempts count.
 */

/** How many attempt ids go into one `IN (...)` list. A window is 30, so this is one query; the cap keeps any caller under SQLite's bind limit. */
const ATTEMPT_IDS_PER_QUERY = 500;

/**
 * Every character JavaScript's `String.prototype.trim` removes (WhiteSpace and LineTerminator), so SQLite's
 * `trim(x, ?)` calls a text blank exactly when `checkAnswer` does.
 */
const JS_TRIM_WHITESPACE = '\t\n\v\f\r                  　﻿';

/**
 * The menu: one row per topic with finished attempts (grouped in SQL, not read attempt by attempt), the newest
 * worked on first, and the count of every finished attempt for All topics, deleted topics included.
 */
export async function listWeakSpotsTopicMenu(database: SQLiteDatabase): Promise<WeakSpotsTopicMenu> {
  const rows = await database.getAllAsync<{ topic_id: string | null; title: string | null; attempt_count: number; newest_at: number }>(
    `SELECT e.topic_id, t.title, COUNT(*) AS attempt_count, MAX(IFNULL(a.finished_at, 0)) AS newest_at
       FROM exam_attempts a
       JOIN exams e ON e.id = a.exam_id
       LEFT JOIN topics t ON t.id = e.topic_id
      WHERE a.status = 'finished'
      GROUP BY e.topic_id
      ORDER BY newest_at DESC, t.title COLLATE NOCASE, e.topic_id`,
  );
  let allCount = 0;
  const topics: WeakSpotsTopicGroup[] = [];
  for (const row of rows) {
    allCount += row.attempt_count;
    if (row.topic_id === null || row.title === null) continue;
    topics.push({ topicId: row.topic_id, title: row.title, attemptCount: row.attempt_count, newestFinishedAt: row.newest_at });
  }
  return { allCount, topics };
}

type WindowRow = {
  id: string;
  exam_id: string;
  exam_name: string;
  topic_id: string | null;
  topic_title: string | null;
  attempt_number: number;
  finished_at: number | null;
  score: number | null;
  total_points: number | null;
};

/**
 * The newest `limit` finished attempts, of one topic (`topicId`) or of everything (null), newest first, with the
 * topic's title now. A topic choice only takes attempts whose topic still exists.
 */
export async function listWeakSpotsWindow(database: SQLiteDatabase, topicId: string | null, limit: number): Promise<WeakSpotsWindowAttempt[]> {
  const topicClause = topicId === null ? '' : 'AND e.topic_id = ? AND t.id IS NOT NULL';
  const rows = await database.getAllAsync<WindowRow>(
    `SELECT a.id, a.exam_id, e.name AS exam_name, e.topic_id, t.title AS topic_title,
            a.attempt_number, a.finished_at, a.score, a.total_points
       FROM exam_attempts a
       JOIN exams e ON e.id = a.exam_id
       LEFT JOIN topics t ON t.id = e.topic_id
      WHERE a.status = 'finished' ${topicClause}
      ORDER BY a.finished_at DESC, a.id
      LIMIT ?`,
    ...(topicId === null ? [] : [topicId]),
    limit,
  );
  return rows.map((row) => ({
    id: row.id,
    examId: row.exam_id,
    examName: row.exam_name,
    topicId: row.topic_id,
    topicTitle: row.topic_title,
    attemptNumber: row.attempt_number,
    finishedAt: row.finished_at,
    score: row.score,
    totalPoints: row.total_points,
  }));
}

type JudgedItemRow = {
  id: string;
  attempt_id: string;
  type: QuestionType;
  question: string;
  answer: string | null;
  choices: string | null;
  given_answer: string | null;
  is_correct: number | null;
};

/**
 * The items of the given attempts that are right or wrong, in each attempt's asked order, in one query per 500
 * attempts. A pending essay (marked by nobody yet, with writing in it) is left out in SQL. The verdict itself
 * stays with `judgeQuestion`: identification answers match after Unicode normalizing and lower-casing, which
 * SQLite cannot do, and the stored `is_correct` is not trusted in place of the rules.
 */
export async function listWeakSpotsJudgedItems(database: SQLiteDatabase, attemptIds: readonly string[]): Promise<WeakSpotsJudgedItem[]> {
  const items: WeakSpotsJudgedItem[] = [];
  for (let start = 0; start < attemptIds.length; start += ATTEMPT_IDS_PER_QUERY) {
    const chunk = attemptIds.slice(start, start + ATTEMPT_IDS_PER_QUERY);
    const rows = await database.getAllAsync<JudgedItemRow>(
      `SELECT q.id, q.attempt_id, q.type, q.question, q.answer, q.choices, g.given_answer, g.is_correct
         FROM attempt_questions q
         LEFT JOIN attempt_answers g ON g.attempt_question_id = q.id
        WHERE q.attempt_id IN (${buildPlaceholders(chunk.length)})
          AND NOT (q.type = 'essay' AND g.is_correct IS NULL AND g.given_answer IS NOT NULL AND trim(g.given_answer, ?) <> '')
        ORDER BY q.attempt_id, q.position`,
      ...chunk,
      JS_TRIM_WHITESPACE,
    );
    for (const row of rows) {
      items.push({
        attemptQuestionId: row.id,
        attemptId: row.attempt_id,
        type: row.type,
        question: row.question,
        answer: row.answer,
        choices: row.choices === null ? null : (JSON.parse(row.choices) as AttemptChoice[]),
        givenAnswer: row.given_answer,
        isCorrect: row.is_correct === null ? null : row.is_correct === 1,
      });
    }
  }
  return items;
}
