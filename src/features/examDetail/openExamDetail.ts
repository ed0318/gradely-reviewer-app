import { router } from 'expo-router';

/** Pushes the exam's detail over whatever is open, so Back returns to it. */
export function openExamDetail(examId: string): void {
  router.push({ pathname: '/exams/[id]', params: { id: examId } });
}
