import type { SchoolLevel } from './levelSubjects';
import type { SchoolGrade } from './templateTypes';

/** The levels with grades, the two the grade picker is for. */
export type GradedLevel = 'elementary' | 'high_school';

/** The grades of each school level. College has none. */
export const LEVEL_GRADES: Record<SchoolLevel, readonly SchoolGrade[]> = {
  elementary: [1, 2, 3, 4, 5, 6],
  high_school: [7, 8, 9, 10, 11, 12],
  college: [],
};

/**
 * The subjects of each grade, in DepEd's order (DO 010 s.2024 for Grades 1–10, the Strengthened SHS key features for Grade 11,
 * the 2016 SHS core subjects for Grade 12).
 * Every name is in `LEVEL_SUBJECTS` for the grade's level. MATATAG's GMRC and Values Education are filed under
 * Edukasyon sa Pagpapakatao. Grade 12 lists the 2016 SHS core subjects and also shows the 11–12 span sets.
 * `scripts/lint-template-content.mjs` reads this block by its shape (one `  <grade>: [...],` line per grade), so keep that shape.
 */
export const GRADE_SUBJECTS: Record<SchoolGrade, readonly string[]> = {
  1: ['Language', 'Reading and Literacy', 'Mathematics', 'Edukasyon sa Pagpapakatao', 'Makabansa'],
  2: ['Filipino', 'English', 'Mathematics', 'Edukasyon sa Pagpapakatao', 'Makabansa'],
  3: ['Filipino', 'English', 'Mathematics', 'Science', 'Edukasyon sa Pagpapakatao', 'Makabansa'],
  4: ['Filipino', 'English', 'Mathematics', 'Araling Panlipunan', 'MAPEH', 'Edukasyon sa Pagpapakatao', 'Science', 'Edukasyong Pantahanan at Pangkabuhayan'],
  5: ['Filipino', 'English', 'Mathematics', 'Araling Panlipunan', 'MAPEH', 'Edukasyon sa Pagpapakatao', 'Science', 'Edukasyong Pantahanan at Pangkabuhayan'],
  6: ['Filipino', 'English', 'Mathematics', 'Araling Panlipunan', 'MAPEH', 'Edukasyon sa Pagpapakatao', 'Science', 'Edukasyong Pantahanan at Pangkabuhayan'],
  7: ['Filipino', 'English', 'Mathematics', 'Araling Panlipunan', 'MAPEH', 'Edukasyon sa Pagpapakatao', 'Science', 'Technology and Livelihood Education'],
  8: ['Filipino', 'English', 'Mathematics', 'Araling Panlipunan', 'MAPEH', 'Edukasyon sa Pagpapakatao', 'Science', 'Technology and Livelihood Education'],
  9: ['Filipino', 'English', 'Mathematics', 'Araling Panlipunan', 'MAPEH', 'Edukasyon sa Pagpapakatao', 'Science', 'Technology and Livelihood Education'],
  10: ['Filipino', 'English', 'Mathematics', 'Araling Panlipunan', 'MAPEH', 'Edukasyon sa Pagpapakatao', 'Science', 'Technology and Livelihood Education'],
  11: ['Effective Communication/Mabisang Komunikasyon', 'Life and Career Skills', 'General Mathematics', 'General Science', 'Pag-aaral ng Kasaysayan at Lipunang Pilipino'],
  12: ['Media and Information Literacy', 'Introduction to the Philosophy of the Human Person', 'Contemporary Philippine Arts from the Regions', '21st Century Literature', 'Understanding Culture, Society and Politics', 'Physical Science'],
};
