export type QuestionType =
  | "short_text"
  | "long_text"
  | "multiple_choice"
  | "dropdown"
  | "email"
  | "number"
  | "yes_no"
  | "rating";

export type Question = {
  id: string;
  position: number;
  title: string;
  type: QuestionType;
  description: string;
  required: boolean;
  options: string[];
  allowMultiple: boolean;
};

export type Form = {
  id: string;
  name: string;
  slug: string | null;
  status: "draft" | "published";
  createdAt: string;
  updatedAt: string;
  responseCount: number;
  questions: Question[];
};

export type Answer = string | number | string[] | null;
export type ResponseRecord = {
  id: string;
  submittedAt: string;
  answers: Record<string, Answer>;
  answerList: { questionId: string; question: string; value: Answer }[];
};

export const QUESTION_LABELS: Record<QuestionType, string> = {
  short_text: "Short text",
  long_text: "Long text",
  multiple_choice: "Multiple choice",
  dropdown: "Dropdown",
  email: "Email",
  number: "Number",
  yes_no: "Yes / No",
  rating: "Opinion scale",
};

export const QUESTION_ICONS: Record<QuestionType, string> = {
  short_text: "T",
  long_text: "¶",
  multiple_choice: "☷",
  dropdown: "⌄",
  email: "@",
  number: "#",
  yes_no: "◉",
  rating: "☆",
};

export const newQuestion = (type: QuestionType = "short_text"): Question => ({
  id: crypto.randomUUID(),
  position: 0,
  title:
    type === "rating"
      ? "How would you rate your experience?"
      : "What would you like to ask?",
  type,
  description: "",
  required: true,
  allowMultiple: false,
  options:
    type === "yes_no"
      ? ["Yes", "No"]
      : type === "rating"
        ? ["1", "2", "3", "4", "5"]
        : type === "multiple_choice" || type === "dropdown"
          ? ["Option 1", "Option 2", "Option 3"]
          : [],
});
