export interface User {
  id: string
  email: string
  created_at: string
  is_blocked: boolean
  is_admin: boolean
  is_guest: boolean
}

export interface Lecture {
  id: string
  user_id: string
  title: string
  content: string
  expected_duration_minutes: number | null
  created_at: string
}

export interface Question {
  question: string
  options: string[]
  correct_answer: number
  explanation: string
}

export interface ProcessedLecture {
  id: string
  lecture_id: string
  user_id: string
  summary: string
  explanation_en: string
  explanation_ar: string
  questions: Question[]
  created_at: string
}

export interface LibraryItem {
  id: string
  user_id: string
  lecture_id: string
  title: string
  created_at: string
  lecture?: Lecture
  processed?: ProcessedLecture
}

export interface PomodoroSettings {
  work_duration: number
  break_duration: number
  long_break_duration: number
  sessions_before_long_break: number
}
