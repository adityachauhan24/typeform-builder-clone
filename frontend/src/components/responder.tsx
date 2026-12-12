"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import { Icon } from "./icon";
import { api } from "@/lib/api";
import type { Answer, Question } from "@/lib/types";

export type PublicForm = {
  id: string;
  name: string;
  slug: string;
  questions: Question[];
};

export function Responder({
  slug,
  previewForm,
  onExit,
}: {
  slug?: string;
  previewForm?: PublicForm;
  onExit?: () => void;
}) {
  const [form, setForm] = useState<PublicForm | null>(null);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [index, setIndex] = useState(-1);
  const [direction, setDirection] = useState<"next" | "back">("next");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [showError, setShowError] = useState(false);
  const [focusedOption, setFocusedOption] = useState(0);
  const inputRef = useRef<
    HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null
  >(null);

  useEffect(() => {
    if (previewForm) {
      setForm(previewForm);
      setLoading(false);
      setError("");
      return;
    }
    if (!slug) {
      setError("This form is unavailable.");
      setLoading(false);
      return;
    }
    api
      .publicForm(slug)
      .then((data) => setForm(data))
      .catch((e) =>
        setError(e instanceof Error ? e.message : "This form is unavailable."),
      )
      .finally(() => setLoading(false));
  }, [slug, previewForm]);

  const current = form && index >= 0 ? form.questions[index] : null;
  const currentAnswer: Answer = current ? (answers[current.id] ?? "") : "";

  const advance = useCallback(async () => {
    if (!form || index < 0 || index >= form.questions.length || submitting)
      return;
    const question = form.questions[index];
    const value = answers[question.id] ?? "";
    const validation = validate(question, value);
    if (validation) {
      setShowError(true);
      setError(validation);
      return;
    }
    setShowError(false);
    setError("");
    setDirection("next");
    if (index < form.questions.length - 1) {
      setIndex((valueIndex) => valueIndex + 1);
      setFocusedOption(0);
      return;
    }
    if (previewForm) {
      setSubmitted(true);
      return;
    }
    setSubmitting(true);
    try {
      await api.submitResponse(form.slug, answers);
      setSubmitted(true);
    } catch (e) {
      setShowError(true);
      setError(
        e instanceof Error
          ? e.message
          : "We couldn’t send your response. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }, [answers, form, index, previewForm, submitting]);

  const goBack = useCallback(() => {
    if (index < 0) return;
    setDirection("back");
    setShowError(false);
    setIndex((value) => Math.max(0, value - 1));
  }, [index]);

  useEffect(() => {
    function keyHandler(event: KeyboardEvent) {
      if (submitted || loading || !form) return;
      if (index < 0) {
        if (event.key === "Enter") {
          event.preventDefault();
          setIndex(0);
        }
        return;
      }
      if (!current || submitting) return;
      const target = event.target as HTMLElement | null;
      const onTextarea = target?.tagName === "TEXTAREA";
      const onTextInput = target?.tagName === "INPUT";
      const onSelect = target?.tagName === "SELECT";
      if (event.key === "ArrowLeft" && !onTextInput && !onTextarea) {
        event.preventDefault();
        goBack();
        return;
      }
      if (
        event.key === "ArrowDown" &&
        ["multiple_choice", "dropdown", "yes_no", "rating"].includes(
          current.type,
        )
      ) {
        event.preventDefault();
        const max = current.options.length;
        const next = (focusedOption + 1) % Math.max(1, max);
        setFocusedOption(next);
        const choice = current.options[next];
        setAnswers((value) => ({
          ...value,
          [current.id]:
            current.type === "multiple_choice" && current.allowMultiple
              ? toggleSelection(value[current.id], choice)
              : choice,
        }));
        return;
      }
      if (
        event.key === "ArrowUp" &&
        ["multiple_choice", "dropdown", "yes_no", "rating"].includes(
          current.type,
        )
      ) {
        event.preventDefault();
        const max = current.options.length;
        const next = (focusedOption - 1 + Math.max(1, max)) % Math.max(1, max);
        setFocusedOption(next);
        const choice = current.options[next];
        setAnswers((value) => ({
          ...value,
          [current.id]:
            current.type === "multiple_choice" && current.allowMultiple
              ? toggleSelection(value[current.id], choice)
              : choice,
        }));
        return;
      }
      if (
        event.key === "ArrowRight" &&
        !onTextInput &&
        !onTextarea &&
        !onSelect
      ) {
        event.preventDefault();
        void advance();
        return;
      }
      if (
        event.key === "Enter" &&
        (!onTextarea || event.ctrlKey || event.metaKey)
      ) {
        event.preventDefault();
        void advance();
      }
    }
    window.addEventListener("keydown", keyHandler);
    return () => window.removeEventListener("keydown", keyHandler);
  }, [
    advance,
    current,
    focusedOption,
    form,
    goBack,
    index,
    loading,
    submitting,
    submitted,
  ]);

  useEffect(() => {
    if (!current) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 260);
    return () => window.clearTimeout(timer);
  }, [index, current?.id]);

  if (loading)
    return (
      <main className="respondent-page respondent-loading">
        <span className="loader-orb" />
        <span>Getting your form ready…</span>
      </main>
    );
  if (!form)
    return (
      <main className="respondent-page respondent-error">
        <div className="respondent-error-icon">!</div>
        <h1>This form isn&apos;t available</h1>
        <p>
          {error || "The link may have expired, or the form is still a draft."}
        </p>
        <Link href="/" className="respondent-made">
          Go to Typeform <Icon name="arrow" size={14} />
        </Link>
      </main>
    );

  const progress = submitted
    ? 100
    : index < 0
      ? 0
      : ((index + 1) / Math.max(1, form.questions.length)) * 100;
  return (
    <main
      className={`respondent-page ${previewForm ? "preview-fullscreen" : ""}`}
    >
      <div className="respondent-progress">
        <span style={{ width: `${progress}%` }} />
      </div>
      <header className="respondent-header">
        {previewForm ? (
          <button className="respondent-brand" onClick={onExit}>
            <span className="respondent-brand-mark">t</span>
            <span>typeform</span>
          </button>
        ) : (
          <Link className="respondent-brand" href="/">
            <span className="respondent-brand-mark">t</span>
            <span>typeform</span>
          </Link>
        )}
        <div className="respondent-header-form">{form.name}</div>
        <div className="respondent-header-right">
          {previewForm ? (
            <button className="preview-exit" onClick={onExit}>
              <Icon name="close" size={15} /> Exit preview
            </button>
          ) : (
            <>
              <span className="secure-label">
                <i /> Secure form
              </span>
              <button
                className="respondent-menu"
                onClick={() =>
                  setError("This form is hosted with care by Typeform.")
                }
                aria-label="More information"
              >
                <Icon name="more" />
              </button>
            </>
          )}
        </div>
      </header>
      {!submitted && index < 0 && (
        <section className="respondent-intro">
          <div className="respondent-intro-card">
            <span className="intro-eyebrow">
              <i /> A FEW QUESTIONS FOR YOU
            </span>
            <h1>{form.name}</h1>
            <p>
              We&apos;d love to hear from you. This will only take a moment.
            </p>
            <button
              className="respondent-primary"
              onClick={() => {
                setIndex(0);
                setError("");
              }}
            >
              Start <span>↵</span>
            </button>
            <div className="intro-key-hint">
              press <kbd>Enter ↵</kbd>
            </div>
          </div>
          <div className="respondent-footer">
            Powered by <b>typeform</b>
          </div>
        </section>
      )}
      {!submitted && index >= 0 && current && (
        <section className="respondent-stage">
          <div
            className={`respondent-question-panel slide-${direction}`}
            key={current.id}
          >
            <div className="respondent-question-meta">
              <span className="response-question-number">
                {index + 1}
                <b> →</b>
              </span>
              <span className="response-total">{form.questions.length}</span>
              {current.required && (
                <span className="response-required">* Required</span>
              )}
            </div>
            <h1 className="respondent-question-title">
              {current.title}
              {current.required && <span>*</span>}
            </h1>
            {current.description && (
              <p className="respondent-description">{current.description}</p>
            )}
            {current.type === "multiple_choice" && current.allowMultiple && (
              <p className="respondent-selection-hint">
                Select all that apply.
              </p>
            )}
            <div className="respondent-answer-area">
              {renderResponseInput(
                current,
                currentAnswer,
                (value) =>
                  setAnswers((items) => ({
                    ...items,
                    [current.id]:
                      current.type === "multiple_choice" &&
                      current.allowMultiple
                        ? toggleSelection(items[current.id], String(value))
                        : value,
                  })),
                inputRef,
                focusedOption,
                setFocusedOption,
              )}
            </div>
            {showError && (
              <div className="response-validation">
                <span>!</span>
                {error}
              </div>
            )}
            <div className="respondent-next-row">
              <button
                className="respondent-primary"
                onClick={() => void advance()}
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <span className="tiny-spinner" /> Sending…
                  </>
                ) : (
                  <>
                    {index === form.questions.length - 1 ? "Submit" : "OK"}
                    <span>↵</span>
                  </>
                )}
              </button>
              <span className="respondent-key-hint">
                press <kbd>Enter ↵</kbd>
              </span>
            </div>
            <button
              className="respondent-back"
              onClick={goBack}
              disabled={index === 0}
            >
              <Icon name="back" size={15} /> Previous
            </button>
          </div>
          <div className="respondent-stage-mark">
            {String(index + 1).padStart(2, "0")} <span>/</span>{" "}
            {String(form.questions.length).padStart(2, "0")}
          </div>
        </section>
      )}
      {submitted && (
        <section className="respondent-thanks">
          <div className="thanks-confetti confetti-one">✳</div>
          <div className="thanks-confetti confetti-two">✦</div>
          <div className="thanks-circle">
            <Icon name="check" size={30} />
          </div>
          <span className="intro-eyebrow">
            <i /> RESPONSE RECEIVED
          </span>
          <h1>Thank you!</h1>
          <p>
            Your answers have been sent.
            <br />
            We really appreciate you taking the time.
          </p>
          <button
            className="respondent-again"
            onClick={() => {
              setAnswers({});
              setIndex(-1);
              setSubmitted(false);
              setShowError(false);
            }}
          >
            Send another response
          </button>
          <div className="respondent-footer">
            Powered by <b>typeform</b>
          </div>
        </section>
      )}
      <div className="respondent-corner">
        <span>✦</span> A more human way to ask.
      </div>
    </main>
  );
}

function validate(question: Question, value: Answer) {
  const empty =
    value === null ||
    value === "" ||
    (typeof value === "string" && !value.trim()) ||
    (Array.isArray(value) && value.length === 0);
  if (question.required && empty) return "This question is required";
  if (empty) return "";
  if (question.type === "multiple_choice" && question.allowMultiple) {
    if (
      !Array.isArray(value) ||
      value.some((option) => !question.options.includes(option)) ||
      new Set(value).size !== value.length
    )
      return "Please choose valid options";
    return "";
  }
  if (Array.isArray(value)) return "Please enter one answer";
  const answer = String(value);
  if (question.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(answer))
    return "That doesn't look like a valid email address";
  if (question.type === "number" && !Number.isFinite(Number(answer)))
    return "Please enter a valid number";
  if (
    ["multiple_choice", "dropdown", "yes_no", "rating"].includes(
      question.type,
    ) &&
    !question.options.includes(answer)
  )
    return "Please choose one of the options";
  return "";
}

function toggleSelection(value: Answer, option: string): string[] {
  const selected = Array.isArray(value)
    ? value
    : typeof value === "string" && value
      ? [value]
      : [];
  return selected.includes(option)
    ? selected.filter((item) => item !== option)
    : [...selected, option];
}

function renderResponseInput(
  question: Question,
  value: Answer,
  onChange: (value: Answer) => void,
  inputRef: MutableRefObject<
    HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null
  >,
  focusedOption: number,
  setFocusedOption: (index: number) => void,
) {
  const selectedOptions = Array.isArray(value)
    ? value
    : typeof value === "string" && value
      ? [value]
      : [];
  if (question.type === "multiple_choice" || question.type === "yes_no")
    return (
      <div
        className="respondent-options"
        role="group"
        aria-label={
          question.allowMultiple ? "Choose all that apply" : "Choose one option"
        }
      >
        {question.options.map((option, index) => (
          <button
            type="button"
            key={option + index}
            aria-pressed={selectedOptions.includes(option)}
            className={`respondent-option ${selectedOptions.includes(option) ? "chosen" : ""} ${focusedOption === index ? "key-focused" : ""}`}
            onMouseEnter={() => setFocusedOption(index)}
            onClick={() => onChange(option)}
          >
            <span className="respondent-option-key">
              {String.fromCharCode(65 + index)}
            </span>
            <span>{option}</span>
            <span className="respondent-option-check">
              <Icon name="check" size={15} />
            </span>
          </button>
        ))}
      </div>
    );
  if (question.type === "rating")
    return (
      <div className="respondent-rating">
        <div className="rating-scale">
          {question.options.map((option, index) => (
            <button
              type="button"
              key={option + index}
              aria-pressed={value === option}
              className={`${value === option ? "chosen" : ""} ${focusedOption === index ? "key-focused" : ""}`}
              onMouseEnter={() => setFocusedOption(index)}
              onClick={() => onChange(option)}
            >
              {option}
            </button>
          ))}
        </div>
        <div className="rating-ends">
          <span>Not at all</span>
          <span>Very much</span>
        </div>
      </div>
    );
  if (question.type === "dropdown")
    return (
      <select
        className="respondent-select"
        value={typeof value === "string" ? value : ""}
        onChange={(event) => onChange(event.target.value)}
        ref={(node) => {
          inputRef.current = node;
        }}
      >
        <option value="" disabled>
          Choose an option…
        </option>
        {question.options.map((option, index) => (
          <option key={option + index} value={option}>
            {option}
          </option>
        ))}
      </select>
    );
  if (question.type === "long_text")
    return (
      <textarea
        ref={(node) => {
          inputRef.current = node;
        }}
        className="respondent-textarea"
        value={typeof value === "string" ? value : ""}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Type your answer here…"
        rows={4}
      />
    );
  const type =
    question.type === "email"
      ? "email"
      : question.type === "number"
        ? "number"
        : "text";
  return (
    <div className="respondent-text-wrap">
      <input
        ref={(node) => {
          inputRef.current = node;
        }}
        className="respondent-text-input"
        type={type}
        value={
          typeof value === "string" || typeof value === "number"
            ? String(value)
            : ""
        }
        onChange={(event) => onChange(event.target.value)}
        placeholder={
          question.type === "email"
            ? "name@example.com"
            : question.type === "number"
              ? "Type a number…"
              : "Type your answer here…"
        }
      />
      <span className="input-underline" />
    </div>
  );
}
