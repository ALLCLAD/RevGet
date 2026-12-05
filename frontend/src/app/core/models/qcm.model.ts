export type DocumentStatus = 'PENDING' | 'PARSED' | 'ERROR';
export type DifficultyLevel = 'FACILE' | 'MOYEN' | 'DIFFICILE' | 'HARDCORE';
export type QuizMode = 'ENTRAINEMENT' | 'CHALLENGE_TEMPS' | 'RYTHME_LIBRE' | 'SPRINT' | 'EXAM';
export type QcmSourceType =
  | 'COURSE_MATERIAL'
  | 'EXISTING_MCQ_WITHOUT_ANSWERS'
  | 'EXISTING_MCQ_WITH_ANSWERS'
  | 'EXISTING_MCQ_WITH_ANSWERS_AND_EXPLANATIONS';

export type DocumentCategory = 'COURSE_MATERIAL' | 'MCQ_BANK';

export interface DocumentItem {
  publicId: string;
  title: string;
  fileName?: string;
  originalName: string;
  fileSize: number;
  mimeType: string;
  status: DocumentStatus;
  summary?: string;
  hasQuiz?: boolean;
  quizPublicId?: string;
  questionCount?: number;
  userCategory?: DocumentCategory;
  detectedType?: QcmSourceType;
  detectedQuestionCount?: number;
  createdAt: string;
}

export interface ChoiceItem {
  publicId: string;
  content: string;
  isCorrect?: boolean;
  feedback?: string;
  orderIndex: number;
}

export interface QuestionItem {
  publicId: string;
  prompt: string;
  explanation?: string;
  orderIndex: number;
  choices: ChoiceItem[];
}

export interface QuizItem {
  publicId: string;
  title: string;
  description?: string;
  subject: string;
  difficulty: DifficultyLevel;
  mode: QuizMode;
  sourceType?: QcmSourceType;
  sessionDurationMinutes?: number;
  documentPublicId?: string;
  questionsCount: number;
  questions: QuestionItem[];
  createdAt: string;
}

export interface GenerateQuizRequest {
  topic: string;
  courseContent?: string;
  documentPublicId?: string;
  difficulty: DifficultyLevel;
  mode: QuizMode;
  sourceType?: QcmSourceType;
  sessionDurationMinutes?: number;
  questionCount: number;
}

/**
 * Nettoie le nom d'un document pour un affichage étudiant impeccable :
 * Supprime tout préfixe UUID technique (ex: 02cda61e-0157-4301-a08c-5baeaec1e2d9_)
 * et retire l'extension de fichier si demandé.
 */
export function cleanDocumentTitle(title?: string, originalName?: string): string {
  const raw = title || originalName || 'Document de cours';
  const stripped = raw
    .replace(/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}[_-]*/, '')
    .replace(/^[0-9a-zA-Z]{16,}[_-]+/, '');
  const noExt = stripped.replace(/\.[^/.]+$/, '').trim();
  return noExt.length > 0 ? noExt : 'Document de cours';
}

export function cleanOriginalName(originalName?: string): string {
  if (!originalName) return 'document';
  return originalName
    .replace(/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}[_-]*/, '')
    .replace(/^[0-9a-zA-Z]{16,}[_-]+/, '')
    .trim();
}

export interface SubmitQuizAttemptRequest {
  score: number;
  totalQuestions: number;
  correctAnswersCount: number;
  accuracyPercentage: number;
  durationSeconds: number;
  xpEarned: number;
}

export interface QuizAttemptItem {
  publicId: string;
  quizPublicId: string;
  quizTitle: string;
  score: number;
  totalQuestions: number;
  correctAnswersCount: number;
  accuracyPercentage: number;
  durationSeconds: number;
  xpEarned: number;
  completedAt: string;
}
