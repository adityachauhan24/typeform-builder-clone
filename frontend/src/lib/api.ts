import type { Answer, Form, Question, ResponseRecord } from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
      credentials: "include",
      cache: "no-store",
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error(
        "The API took too long to respond. Check that FastAPI is running and try again.",
      );
    }
    throw new Error(
      "Can't reach the API. Make sure the FastAPI server is running.",
    );
  } finally {
    clearTimeout(timeout);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data.detail;
    const message =
      typeof detail === "string"
        ? detail
        : Array.isArray(detail)
          ? detail
              .map((item: { msg?: string }) => item.msg)
              .filter(Boolean)
              .join(". ")
          : "Something went wrong. Please try again.";
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ id: string; name: string; email: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  signup: (name: string, email: string, password: string) =>
    request<{ id: string; name: string; email: string }>("/auth/signup", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    }),
  currentUser: () =>
    request<{ id: string; name: string; email: string }>("/auth/me"),
  logout: () =>
    request<{ loggedOut: boolean }>("/auth/logout", { method: "POST" }),
  listForms: () => request<Form[]>("/forms"),
  getForm: (id: string) => request<Form>(`/forms/${id}`),
  createForm: (name = "Untitled form") =>
    request<Form>("/forms", { method: "POST", body: JSON.stringify({ name }) }),
  generateForm: (prompt: string, questionCount: number) =>
    request<{
      name: string;
      questions: Omit<Question, "id" | "position">[];
      source?: "gemini" | "offline";
    }>("/ai/generate", {
      method: "POST",
      body: JSON.stringify({ prompt, question_count: questionCount }),
    }),
  renameForm: (id: string, name: string) =>
    request<Form>(`/forms/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ name }),
    }),
  saveQuestions: (id: string, questions: Form["questions"]) =>
    request<Form>(`/forms/${id}/questions`, {
      method: "PUT",
      body: JSON.stringify({ questions }),
    }),
  duplicateForm: (id: string) =>
    request<Form>(`/forms/${id}/duplicate`, { method: "POST" }),
  deleteForm: (id: string) =>
    request<{ deleted: boolean }>(`/forms/${id}`, { method: "DELETE" }),
  publishForm: (id: string) =>
    request<Form>(`/forms/${id}/publish`, { method: "POST" }),
  unpublishForm: (id: string) =>
    request<Form>(`/forms/${id}/unpublish`, { method: "POST" }),
  publicForm: (slug: string) =>
    request<{ id: string; name: string; slug: string; questions: Question[] }>(
      `/public/${slug}`,
    ),
  submitResponse: (slug: string, answers: Record<string, unknown>) =>
    request<{ id: string; submittedAt: string }>(`/public/${slug}/responses`, {
      method: "POST",
      body: JSON.stringify({ answers }),
    }),
  responses: (id: string) =>
    request<ResponseRecord[]>(`/forms/${id}/responses`),
  stats: (id: string) =>
    request<{
      responseCount: number;
      questions: {
        questionId: string;
        title: string;
        type: string;
        count: number;
        counts: Record<string, number>;
        values: unknown[];
      }[];
    }>(`/forms/${id}/stats`),
  response: (id: string) =>
    request<{
      id: string;
      formId: string;
      submittedAt: string;
      answers: { questionId: string; question: string; value: Answer }[];
    }>(`/responses/${id}`),
};
