export interface QuizOption {
  text: string;
  description?: string;
}

export interface Question {
  id: number;
  question: string | ((answers: QuizAnswer[]) => string);
  subtitle?: string | ((answers: QuizAnswer[]) => string | undefined);
  multiSelect?: boolean;
  isTextInput?: boolean;
  isSearchInput?: boolean;
  placeholder?: string;
  options?: QuizOption[];
}

export interface QuizAnswer {
  questionId: number;
  answer: string | string[];
}
