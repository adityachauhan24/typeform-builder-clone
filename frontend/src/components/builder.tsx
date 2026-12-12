"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "./app-shell";
import { Icon } from "./icon";
import { Toast } from "./toast";
import { Responder } from "./responder";
import { api } from "@/lib/api";
import { newQuestion, QUESTION_ICONS, QUESTION_LABELS } from "@/lib/types";
import type { Form, Question, QuestionType } from "@/lib/types";

const questionTypes: QuestionType[] = [
  "short_text",
  "long_text",
  "multiple_choice",
  "dropdown",
  "email",
  "number",
  "yes_no",
  "rating",
];

export function Builder({ formId }: { formId: string }) {
  const [form, setForm] = useState<Form | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">(
    "saved",
  );
  const [toast, setToast] = useState("");
  const [showTypes, setShowTypes] = useState(false);
  const [showPublish, setShowPublish] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [builderTab, setBuilderTab] = useState<
    "content" | "workflow" | "connect" | "share"
  >("content");
  const [settingsTab, setSettingsTab] = useState<"question" | "design">(
    "question",
  );
  const [draggedId, setDraggedId] = useState("");
  const [justCopied, setJustCopied] = useState(false);
  const firstSave = useRef(true);
  const saveTimer = useRef<number | null>(null);
  const latestQuestions = useRef<Question[]>(questions);
  const loadedForm = useRef(false);
  const pendingSave = useRef<Promise<Form> | null>(null);
  latestQuestions.current = questions;

  const notify = useCallback((message: string) => setToast(message), []);
  const selected = useMemo(
    () => questions.find((q) => q.id === selectedId) || questions[0] || null,
    [questions, selectedId],
  );
  const previewForm = useMemo(
    () =>
      form
        ? { id: form.id, name: form.name, slug: form.slug || "", questions }
        : undefined,
    [form, questions],
  );

  useEffect(() => {
    loadedForm.current = false;
    firstSave.current = true;
    setLoading(true);
    api
      .getForm(formId)
      .then((data) => {
        setForm(data);
        setQuestions(data.questions);
        latestQuestions.current = data.questions;
        loadedForm.current = true;
        setSelectedId(data.questions[0]?.id || "");
        setLoading(false);
        const aiDraftNote = sessionStorage.getItem("typeform:ai-draft-note");
        if (aiDraftNote) {
          sessionStorage.removeItem("typeform:ai-draft-note");
          notify(aiDraftNote);
        }
      })
      .catch((e) => {
        notify(e instanceof Error ? e.message : "Could not load this form");
        setLoading(false);
      });
  }, [formId, notify]);

  const saveQuestionsNow = useCallback(
    async (items: Question[]) => {
      if (pendingSave.current) await pendingSave.current.catch(() => undefined);
      const request = api.saveQuestions(formId, items);
      pendingSave.current = request;
      try {
        return await request;
      } finally {
        if (pendingSave.current === request) pendingSave.current = null;
      }
    },
    [formId],
  );

  useEffect(
    () => () => {
      const hasDebouncedChanges = saveTimer.current !== null;
      if (saveTimer.current !== null) {
        window.clearTimeout(saveTimer.current);
        saveTimer.current = null;
      }
      if (loadedForm.current && hasDebouncedChanges)
        void saveQuestionsNow(latestQuestions.current).catch(() => undefined);
    },
    [formId, saveQuestionsNow],
  );

  useEffect(() => {
    if (loading) return;
    if (firstSave.current) {
      firstSave.current = false;
      return;
    }
    setSaveState("saving");
    const timer = window.setTimeout(() => {
      saveTimer.current = null;
      saveQuestionsNow(questions)
        .then(() => setSaveState("saved"))
        .catch((e) => {
          setSaveState("error");
          notify(
            e instanceof Error ? e.message : "Could not save these questions",
          );
        });
    }, 650);
    saveTimer.current = timer;
    return () => window.clearTimeout(timer);
  }, [questions, formId, loading, notify, saveQuestionsNow]);

  function updateQuestion(id: string, patch: Partial<Question>) {
    setQuestions((items) =>
      items.map((question) =>
        question.id === id ? { ...question, ...patch } : question,
      ),
    );
  }

  function addQuestion(type: QuestionType) {
    const question = newQuestion(type);
    const next = [...questions, { ...question, position: questions.length }];
    setQuestions(next);
    setSelectedId(question.id);
    setShowTypes(false);
  }

  function deleteQuestion(id: string) {
    const next = questions
      .filter((question) => question.id !== id)
      .map((question, position) => ({ ...question, position }));
    setQuestions(next);
    setSelectedId(next[0]?.id || "");
    notify(
      next.length
        ? "Question deleted"
        : "Question deleted. Add one before publishing.",
    );
  }

  function reorderQuestion(questionId: string, to: number) {
    const from = questions.findIndex((question) => question.id === questionId);
    if (from < 0 || to < 0) return;
    const next = [...questions];
    const [moving] = next.splice(from, 1);
    next.splice(Math.min(to, next.length), 0, moving);
    setQuestions(next.map((question, position) => ({ ...question, position })));
  }

  function moveQuestion(targetId: string) {
    if (!draggedId || draggedId === targetId) return;
    const to = questions.findIndex((question) => question.id === targetId);
    reorderQuestion(draggedId, to);
    setDraggedId("");
  }

  async function rename(name: string) {
    if (!form || name.trim() === form.name || !name.trim()) return;
    try {
      const updated = await api.renameForm(form.id, name.trim());
      setForm(updated);
      notify("Form name saved");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not save the form name");
    }
  }

  async function publish() {
    try {
      if (form?.status === "published") {
        if (saveTimer.current !== null) {
          window.clearTimeout(saveTimer.current);
          saveTimer.current = null;
        }
        await saveQuestionsNow(questions);
        const draft = await api.unpublishForm(formId);
        setForm(draft);
        setShowPublish(false);
        notify("Form unpublished");
        return;
      }
      if (saveTimer.current !== null) {
        window.clearTimeout(saveTimer.current);
        saveTimer.current = null;
      }
      setSaveState("saving");
      await saveQuestionsNow(questions);
      setSaveState("saved");
      const published = await api.publishForm(formId);
      setForm(published);
      setShowPublish(true);
    } catch (e) {
      notify(
        e instanceof Error ? e.message : "Add a question before publishing",
      );
    }
  }

  async function copyLink() {
    if (!form?.slug) return;
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/share/${form.slug}`,
      );
      setJustCopied(true);
      window.setTimeout(() => setJustCopied(false), 1800);
    } catch {
      notify(
        "Clipboard access was blocked. You can select and copy the link above.",
      );
    }
  }

  if (loading)
    return (
      <AppShell>
        <div className="builder-loading">
          <span className="loader-orb" />
          <p>Opening your form…</p>
        </div>
      </AppShell>
    );
  if (!form)
    return (
      <AppShell>
        <div className="builder-loading">
          <Icon name="forms" size={30} />
          <p>Couldn&apos;t open this form.</p>
          <Link href="/workspace" className="button button-secondary">
            Back to forms
          </Link>
        </div>
      </AppShell>
    );

  return (
    <AppShell>
      <div
        className={`builder-page ${showPreview || showTypes || showPublish ? "" : "page-enter"}`}
      >
        <div className="builder-topbar">
          <Link className="back-link" href="/workspace">
            <Icon name="back" size={17} /> <span>My forms</span>
          </Link>
          <span className="topbar-slash">/</span>
          <input
            className="builder-name-input"
            defaultValue={form.name}
            key={form.name}
            aria-label="Form name"
            onBlur={(e) => rename(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
          />
          <span className="save-indicator">
            <i className={saveState} />
            {saveState === "saving"
              ? "Saving…"
              : saveState === "error"
                ? "Save failed"
                : "Saved"}
          </span>
          <div className="topbar-actions">
            <Link
              className="button button-quiet topbar-results"
              href={`/forms/${form.id}/results`}
            >
              <Icon name="chart" size={16} /> Results{" "}
              <span className="result-count">{form.responseCount}</span>
            </Link>
            <button
              className="button button-secondary"
              onClick={() => setShowPreview(true)}
            >
              <Icon name="eye" size={16} /> Preview
            </button>
            <button className="button button-primary" onClick={publish}>
              {form.status === "published" ? "Unpublish" : "Publish"}
              <Icon
                name={form.status === "published" ? "close" : "arrow"}
                size={15}
              />
            </button>
          </div>
        </div>
        <div className="builder-tabs">
          <button
            className={`builder-tab ${builderTab === "content" ? "active" : ""}`}
            onClick={() => setBuilderTab("content")}
          >
            <Icon name="forms" size={15} /> Content
          </button>
          <button
            className={`builder-tab ${builderTab === "workflow" ? "active" : ""}`}
            onClick={() => setBuilderTab("workflow")}
          >
            <Icon name="automation" size={15} /> Workflow
          </button>
          <button
            className={`builder-tab ${builderTab === "connect" ? "active" : ""}`}
            onClick={() => setBuilderTab("connect")}
          >
            <Icon name="template" size={15} /> Connect
          </button>
          <button
            className={`builder-tab ${builderTab === "share" ? "active" : ""}`}
            onClick={() => setBuilderTab("share")}
          >
            <Icon name="link" size={15} /> Share
          </button>
          <Link className="builder-tab" href={`/forms/${form.id}/results`}>
            <Icon name="chart" size={15} /> Results{" "}
            {form.responseCount > 0 && (
              <span className="tab-count">{form.responseCount}</span>
            )}
          </Link>
          <div className="builder-tabs-spacer" />
          <button
            className="tab-quiet"
            onClick={() => notify("Your form settings are ready to customize.")}
          >
            <Icon name="settings" size={16} /> Settings
          </button>
          <button
            className="icon-button"
            aria-label="More settings"
            onClick={() => notify("More form settings coming soon")}
          >
            <Icon name="more" />
          </button>
        </div>

        {builderTab === "content" && (
          <div className="builder-workspace">
            <aside className="builder-outline">
              <div className="outline-head">
                <div>
                  <small>YOUR FORM</small>
                  <b>{form.name}</b>
                </div>
                <button
                  className="icon-button small"
                  onClick={() => setShowTypes(!showTypes)}
                  aria-label="Add question"
                >
                  <Icon name="plus" size={17} />
                </button>
              </div>
              <div className="outline-label">
                QUESTIONS <span>{questions.length}</span>
              </div>
              <div className="question-list">
                {questions.map((question, index) => (
                  <div
                    key={question.id}
                    className={`outline-question ${selected?.id === question.id ? "selected" : ""} ${draggedId === question.id ? "dragging" : ""}`}
                    draggable
                    onDragStart={() => setDraggedId(question.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => moveQuestion(question.id)}
                    onClick={() => setSelectedId(question.id)}
                  >
                    <button
                      className="drag-handle"
                      title="Drag to reorder. Press Alt plus an arrow key to move."
                      aria-label="Reorder question"
                      onKeyDown={(event) => {
                        if (
                          !event.altKey ||
                          (event.key !== "ArrowUp" && event.key !== "ArrowDown")
                        )
                          return;
                        event.preventDefault();
                        event.stopPropagation();
                        reorderQuestion(
                          question.id,
                          index + (event.key === "ArrowUp" ? -1 : 1),
                        );
                      }}
                    >
                      <Icon name="drag" size={15} />
                    </button>
                    <span className="outline-number">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="outline-type-icon">
                      {QUESTION_ICONS[question.type]}
                    </span>
                    <span className="outline-question-title">
                      {question.title || "Untitled question"}
                    </span>
                    <span
                      className={`outline-required ${question.required ? "on" : ""}`}
                    >
                      *
                    </span>
                  </div>
                ))}
              </div>
              <button
                className="outline-add"
                onClick={() => setShowTypes(true)}
              >
                <Icon name="plus" size={16} /> Add question
              </button>
              <div className="outline-end">
                <span className="end-icon">✦</span>
                <div>
                  <b>End screen</b>
                  <small>Thank you message</small>
                </div>
                <button
                  className="icon-button small"
                  onClick={() =>
                    notify("Thank-you screen settings are coming soon")
                  }
                >
                  <Icon name="chevron" size={15} />
                </button>
              </div>
            </aside>

            <section className="builder-canvas">
              <div className="canvas-toolbar">
                <div>
                  <span className="canvas-mode-dot" />
                  Form editor
                </div>
                <div className="canvas-zoom">
                  <button onClick={() => notify("Zoom controls coming soon")}>
                    −
                  </button>
                  <span>100%</span>
                  <button onClick={() => notify("Zoom controls coming soon")}>
                    +
                  </button>
                </div>
              </div>
              <div className="canvas-scroll">
                <div className="form-canvas">
                  <div className="canvas-intro">
                    <span className="form-brand-pill">
                      <span className="mini-brand">f</span> FORM INTRO
                    </span>
                    <span className="canvas-intro-line" />
                  </div>
                  {selected ? (
                    <div className="question-editor-card" key={selected.id}>
                      <div className="editor-card-top">
                        <span className="question-number">
                          {String(
                            questions.findIndex((q) => q.id === selected.id) +
                              1,
                          ).padStart(2, "0")}
                        </span>
                        <span className="editor-type-pill">
                          {QUESTION_ICONS[selected.type]} &nbsp;
                          {QUESTION_LABELS[selected.type]}
                        </span>
                        <div className="editor-card-spacer" />
                        <button
                          className="icon-button small"
                          title="Duplicate question"
                          onClick={() => {
                            const copy = {
                              ...selected,
                              id: crypto.randomUUID(),
                              title: `${selected.title} (copy)`,
                              position: questions.length,
                            };
                            setQuestions((items) => [...items, copy]);
                            setSelectedId(copy.id);
                          }}
                        >
                          <Icon name="copy" size={15} />
                        </button>
                        <button
                          className="icon-button small danger-hover"
                          title="Delete question"
                          onClick={() => deleteQuestion(selected.id)}
                        >
                          <Icon name="trash" size={15} />
                        </button>
                      </div>
                      <label className="canvas-question-title">
                        <span className="required-asterisk">
                          {selected.required ? "*" : ""}
                        </span>
                        <textarea
                          value={selected.title}
                          rows={2}
                          onChange={(e) =>
                            updateQuestion(selected.id, {
                              title: e.target.value,
                            })
                          }
                          placeholder="Type your question here…"
                          aria-label="Question title"
                        />
                      </label>
                      {selected.description && (
                        <p className="canvas-question-description">
                          {selected.description}
                        </p>
                      )}
                      <div className="canvas-answer-preview">
                        {renderAnswerPreview(selected)}
                      </div>
                      <div className="canvas-bottom-hint">
                        <span>↵</span> Press <b>Enter</b> to continue
                      </div>
                    </div>
                  ) : (
                    <div className="canvas-empty">
                      <div className="empty-icon">
                        <Icon name="plus" />
                      </div>
                      <h3>Start with a question</h3>
                      <p>Add your first question and make it your own.</p>
                      <button
                        className="button button-primary"
                        onClick={() => setShowTypes(true)}
                      >
                        <Icon name="plus" size={16} /> Add question
                      </button>
                    </div>
                  )}
                  <button
                    className="canvas-add-more"
                    onClick={() => setShowTypes(true)}
                  >
                    <span>
                      <Icon name="plus" size={15} />
                    </span>{" "}
                    Add a question
                  </button>
                </div>
              </div>
            </section>

            <aside className="builder-settings">
              <div className="settings-tabs">
                <button
                  className={settingsTab === "question" ? "active" : ""}
                  onClick={() => setSettingsTab("question")}
                >
                  Question
                </button>
                <button
                  className={settingsTab === "design" ? "active" : ""}
                  onClick={() => setSettingsTab("design")}
                >
                  Design <span className="new-badge">NEW</span>
                </button>
              </div>
              {settingsTab === "question" ? (
                selected ? (
                  <div className="settings-content">
                    <div className="settings-section">
                      <label className="settings-label" htmlFor="question-type">
                        Question type
                      </label>
                      <div className="type-select-wrap">
                        <span className="type-select-icon">
                          {QUESTION_ICONS[selected.type]}
                        </span>
                        <select
                          id="question-type"
                          value={selected.type}
                          onChange={(e) => {
                            const type = e.target.value as QuestionType;
                            updateQuestion(selected.id, {
                              type,
                              options:
                                type === "yes_no"
                                  ? ["Yes", "No"]
                                  : type === "rating"
                                    ? ["1", "2", "3", "4", "5"]
                                    : type === "multiple_choice" ||
                                        type === "dropdown"
                                      ? ["Option 1", "Option 2", "Option 3"]
                                      : [],
                            });
                          }}
                        >
                          {questionTypes.map((type) => (
                            <option key={type} value={type}>
                              {QUESTION_LABELS[type]}
                            </option>
                          ))}
                        </select>
                        <Icon name="chevron" size={15} />
                      </div>
                    </div>
                    {(selected.type === "multiple_choice" ||
                      selected.type === "dropdown" ||
                      selected.type === "yes_no" ||
                      selected.type === "rating") && (
                      <div className="settings-section">
                        <div className="settings-section-title">
                          <label className="settings-label">
                            Answer options
                          </label>
                          {(selected.type === "multiple_choice" ||
                            selected.type === "dropdown") && (
                            <button
                              className="inline-add"
                              onClick={() =>
                                updateQuestion(selected.id, {
                                  options: [
                                    ...selected.options,
                                    `Option ${selected.options.length + 1}`,
                                  ],
                                })
                              }
                            >
                              + Add option
                            </button>
                          )}
                        </div>
                        <div className="settings-options">
                          {selected.options.map((option, index) => (
                            <div
                              className="settings-option"
                              key={`${index}-${option}`}
                            >
                              <span className="option-grip">⠿</span>
                              <span className="settings-option-num">
                                {index + 1}
                              </span>
                              <input
                                value={option}
                                onChange={(e) =>
                                  updateQuestion(selected.id, {
                                    options: selected.options.map((item, i) =>
                                      i === index ? e.target.value : item,
                                    ),
                                  })
                                }
                                aria-label={`Option ${index + 1}`}
                              />
                              {(selected.type === "multiple_choice" ||
                                selected.type === "dropdown") && (
                                <button
                                  aria-label="Remove option"
                                  title={
                                    selected.options.length <= 2
                                      ? "Keep at least two options"
                                      : "Remove option"
                                  }
                                  disabled={selected.options.length <= 2}
                                  onClick={() =>
                                    updateQuestion(selected.id, {
                                      options: selected.options.filter(
                                        (_, i) => i !== index,
                                      ),
                                    })
                                  }
                                >
                                  <Icon name="close" size={14} />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                        {selected.type === "multiple_choice" && (
                          <label className="checkbox-line">
                            <input
                              type="checkbox"
                              checked={selected.allowMultiple}
                              onChange={(e) =>
                                updateQuestion(selected.id, {
                                  allowMultiple: e.target.checked,
                                })
                              }
                            />{" "}
                            Allow multiple selections
                          </label>
                        )}
                      </div>
                    )}
                    <div className="settings-section">
                      <label
                        className="settings-label"
                        htmlFor="question-description"
                      >
                        Description{" "}
                        <span className="optional-label">OPTIONAL</span>
                      </label>
                      <textarea
                        id="question-description"
                        className="settings-textarea"
                        value={selected.description}
                        onChange={(e) =>
                          updateQuestion(selected.id, {
                            description: e.target.value,
                          })
                        }
                        placeholder="Add some context to your question"
                        rows={3}
                      />
                    </div>
                    <div className="settings-divider" />
                    <div className="required-setting">
                      <div>
                        <b>Required</b>
                        <small>People must answer this question</small>
                      </div>
                      <button
                        className={`toggle-switch ${selected.required ? "on" : ""}`}
                        aria-label="Toggle required"
                        onClick={() =>
                          updateQuestion(selected.id, {
                            required: !selected.required,
                          })
                        }
                      >
                        <i />
                      </button>
                    </div>
                    <button
                      className="settings-more"
                      onClick={() =>
                        notify("More question settings are coming soon")
                      }
                    >
                      <span>More settings</span>
                      <Icon name="chevron" size={15} />
                    </button>
                  </div>
                ) : (
                  <div className="settings-empty">
                    <div className="empty-icon">
                      <Icon name="forms" />
                    </div>
                    <b>Select a question</b>
                    <p>Click a question in your form to edit its settings.</p>
                  </div>
                )
              ) : (
                <div className="settings-content">
                  <div className="settings-section">
                    <label className="settings-label">Choose a theme</label>
                    <div className="theme-swatches">
                      {[
                        "#7c4dff",
                        "#3157d5",
                        "#101828",
                        "#ec6d4d",
                        "#198b72",
                        "#eb6db0",
                      ].map((color) => (
                        <button
                          key={color}
                          style={{ "--swatch": color } as React.CSSProperties}
                          onClick={() =>
                            notify(
                              "Theme preview is ready. Saving themes is coming soon.",
                            )
                          }
                          aria-label={`Select ${color} theme`}
                        />
                      ))}
                    </div>
                    <p className="settings-note">
                      Theme customization is a preview right now. Your form uses
                      the classic light theme.
                    </p>
                  </div>
                  <div className="settings-section">
                    <label className="settings-label">Layout</label>
                    <button className="layout-option selected">
                      <span className="layout-mini">
                        <i />
                        <i />
                        <i />
                      </span>
                      <span>Classic</span>
                      <Icon name="check" size={15} />
                    </button>
                    <button
                      className="layout-option"
                      onClick={() => notify("Compact layout is coming soon")}
                    >
                      <span className="layout-mini compact">
                        <i />
                        <i />
                        <i />
                      </span>
                      <span>Compact</span>
                    </button>
                  </div>
                </div>
              )}
              <div className="settings-footer">
                <span className="settings-tip-icon">✦</span>
                <span>
                  <b>Make it feel like you</b>
                  <small>Forms that feel personal get more answers.</small>
                </span>
              </div>
            </aside>
          </div>
        )}
        {builderTab === "workflow" && (
          <WorkflowPanel
            questions={questions}
            onComingSoon={() => notify("Branching rules are coming soon.")}
          />
        )}
        {builderTab === "connect" && (
          <ConnectPanel
            onComingSoon={() => notify("This integration is coming soon.")}
          />
        )}
        {builderTab === "share" && (
          <SharePanel
            form={form}
            copied={justCopied}
            onCopy={copyLink}
            onPublish={publish}
            onComingSoon={() => notify("This sharing option is coming soon.")}
          />
        )}

        {showTypes && (
          <div
            className="modal-backdrop"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setShowTypes(false);
            }}
          >
            <div className="modal-card type-picker">
              <div className="type-picker-head">
                <div>
                  <div className="eyebrow">ADD TO YOUR FORM</div>
                  <h2>Choose a question type</h2>
                  <p>Start with the kind of answer you want.</p>
                </div>
                <button
                  className="icon-button"
                  onClick={() => setShowTypes(false)}
                >
                  <Icon name="close" />
                </button>
              </div>
              <div className="type-grid">
                {questionTypes.map((type) => (
                  <button
                    className="type-tile"
                    key={type}
                    onClick={() => addQuestion(type)}
                  >
                    <span className="type-tile-icon">
                      {QUESTION_ICONS[type]}
                    </span>
                    <span>
                      <b>{QUESTION_LABELS[type]}</b>
                      <small>{typeDescription(type)}</small>
                    </span>
                    <Icon className="type-tile-arrow" name="arrow" size={15} />
                  </button>
                ))}
              </div>
              <div className="type-picker-foot">
                <Icon name="sparkle" size={16} /> Great forms ask one thing at a
                time.
              </div>
            </div>
          </div>
        )}
        {showPublish && (
          <div
            className="modal-backdrop"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setShowPublish(false);
            }}
          >
            <div className="modal-card publish-modal">
              <button
                className="modal-close"
                onClick={() => setShowPublish(false)}
              >
                <Icon name="close" />
              </button>
              <div className="published-art">
                <span className="published-art-circle">✓</span>
                <i>✦</i>
                <b>✳</b>
              </div>
              <span className="published-kicker">YOU&apos;RE LIVE</span>
              <h2>Your form is out in the world.</h2>
              <p>
                Anyone with this link can respond. Responses will show up in
                your results.
              </p>
              <div className="share-link-box">
                <Icon name="link" size={16} />
                <span>
                  {typeof window !== "undefined" && form.slug
                    ? `${window.location.host}/share/${form.slug}`
                    : "Your share link"}
                </span>
                <button onClick={copyLink}>
                  {justCopied ? (
                    <Icon name="check" size={16} />
                  ) : (
                    <Icon name="copy" size={16} />
                  )}{" "}
                  {justCopied ? "Copied" : "Copy"}
                </button>
              </div>
              <div className="modal-actions">
                <Link
                  className="button button-quiet"
                  href={form.slug ? `/share/${form.slug}` : "#"}
                  target="_blank"
                >
                  <Icon name="external" size={15} /> Preview live form
                </Link>
                <button
                  className="button button-primary"
                  onClick={() => setShowPublish(false)}
                >
                  Done <Icon name="arrow" size={15} />
                </button>
              </div>
            </div>
          </div>
        )}
        {showPreview && previewForm && (
          <Responder
            previewForm={previewForm}
            onExit={() => setShowPreview(false)}
          />
        )}
        {toast && <Toast message={toast} onClose={() => setToast("")} />}
      </div>
    </AppShell>
  );
}

function WorkflowPanel({
  questions,
  onComingSoon,
}: {
  questions: Question[];
  onComingSoon: () => void;
}) {
  return (
    <section className="builder-feature-page workflow-feature-page">
      <div className="builder-feature-heading">
        <span className="eyebrow">WORKFLOW</span>
        <h1>Design a flow that fits everyone</h1>
        <p>Map the path respondents follow as they answer your questions.</p>
      </div>
      <div className="workflow-map">
        <div className="workflow-start-node">
          <span>▶</span>
          <div>
            <b>Welcome screen</b>
            <small>Start of your form</small>
          </div>
        </div>
        <i className="workflow-connector" />
        {questions.map((question, index) => (
          <div className="workflow-question-node" key={question.id}>
            <span className="workflow-node-number">{index + 1}</span>
            <div className="workflow-node-copy">
              <small>{QUESTION_LABELS[question.type]}</small>
              <b>{question.title || "Untitled question"}</b>
            </div>
            <button onClick={onComingSoon}>
              <Icon name="sparkle" size={14} /> Add branching
            </button>
            <i className="workflow-connector" />
          </div>
        ))}
        <div className="workflow-end-node">
          <span>✦</span>
          <div>
            <b>Thank you screen</b>
            <small>End of your form</small>
          </div>
        </div>
      </div>
      <div className="builder-feature-note">
        <Icon name="sparkle" size={17} />
        <span>
          <b>Logic jumps are coming soon.</b> Your current flow follows the
          question order shown above.
        </span>
      </div>
    </section>
  );
}

function ConnectPanel({ onComingSoon }: { onComingSoon: () => void }) {
  const integrations = [
    ["G", "Google Sheets", "Send each new response to a spreadsheet."],
    ["S", "Slack", "Get a notification when someone responds."],
    ["H", "HubSpot", "Add leads to your CRM automatically."],
    ["↗", "Webhooks", "Send response data to your own service."],
  ];
  return (
    <section className="builder-feature-page connect-feature-page">
      <div className="builder-feature-heading">
        <span className="eyebrow">CONNECT</span>
        <h1>Connect your favourite tools</h1>
        <p>Bring responses into the tools you already use.</p>
      </div>
      <div className="integration-card-grid">
        {integrations.map(([initial, name, description]) => (
          <article className="integration-card" key={name}>
            <span>{initial}</span>
            <h2>{name}</h2>
            <p>{description}</p>
            <button onClick={onComingSoon}>
              Connect <Icon name="arrow" size={14} />
            </button>
          </article>
        ))}
      </div>
      <div className="builder-feature-note">
        <Icon name="sparkle" size={17} />
        <span>
          <b>Integrations are coming soon.</b> You can still publish your form
          and collect responses.
        </span>
      </div>
    </section>
  );
}

function SharePanel({
  form,
  copied,
  onCopy,
  onPublish,
  onComingSoon,
}: {
  form: Form;
  copied: boolean;
  onCopy: () => void;
  onPublish: () => void;
  onComingSoon: () => void;
}) {
  const shareUrl =
    form.slug && typeof window !== "undefined"
      ? `${window.location.origin}/share/${form.slug}`
      : "";
  return (
    <section className="builder-feature-page share-feature-page">
      <div className="builder-feature-heading">
        <span className="eyebrow">SHARE</span>
        <h1>
          {form.status === "published"
            ? "Your form is live"
            : "Ready to go live?"}
        </h1>
        <p>Share one link and let people answer your form from any device.</p>
      </div>
      <article className="share-link-card">
        <div className="share-link-card-icon">
          <Icon name="link" size={22} />
        </div>
        <div className="share-link-card-copy">
          <small>YOUR FORM LINK</small>
          <b>{shareUrl || "Publish your form to get a shareable link"}</b>
        </div>
        {form.status === "published" ? (
          <>
            <button className="button button-secondary" onClick={onPublish}>
              Unpublish
            </button>
            <button className="button button-primary" onClick={onCopy}>
              {copied ? (
                <Icon name="check" size={15} />
              ) : (
                <Icon name="copy" size={15} />
              )}{" "}
              {copied ? "Copied" : "Copy link"}
            </button>
          </>
        ) : (
          <button className="button button-primary" onClick={onPublish}>
            Publish form <Icon name="arrow" size={15} />
          </button>
        )}
      </article>
      <div className="share-options-grid">
        <article>
          <span className="share-option-icon">▦</span>
          <h2>QR code</h2>
          <p>Let people open your form by scanning a code.</p>
          <button onClick={onComingSoon}>Coming soon</button>
        </article>
        <article>
          <span className="share-option-icon">&lt;/&gt;</span>
          <h2>Embed</h2>
          <p>Add your form to a website or landing page.</p>
          <button onClick={onComingSoon}>Coming soon</button>
        </article>
      </div>
      {form.status === "published" && (
        <div className="share-live-link">
          <Link href={`/share/${form.slug}`} target="_blank">
            <Icon name="external" size={15} /> Open your public form
          </Link>
          <span>Anyone with the link can respond.</span>
        </div>
      )}
    </section>
  );
}

function typeDescription(type: QuestionType) {
  return {
    short_text: "A quick text answer",
    long_text: "A longer written response",
    multiple_choice: "Pick one or more",
    dropdown: "Choose from a list",
    email: "Collect an email address",
    number: "A numeric response",
    yes_no: "A simple yes or no",
    rating: "Rate on a numbered scale",
  }[type];
}

function renderAnswerPreview(question: Question) {
  if (
    question.type === "multiple_choice" ||
    question.type === "yes_no" ||
    question.type === "rating"
  )
    return (
      <div
        className={`answer-options-preview ${question.type === "rating" ? "rating-preview" : ""}`}
      >
        {question.options.map((option, i) => (
          <span key={`${i}-${option}`}>
            <i>
              {question.type === "rating"
                ? option
                : String.fromCharCode(65 + i)}
            </i>
            {question.type !== "rating" && option}
          </span>
        ))}
      </div>
    );
  if (question.type === "dropdown")
    return (
      <div className="answer-placeholder">
        Choose an option <Icon name="chevron" size={15} />
      </div>
    );
  return (
    <div className="answer-placeholder">
      {question.type === "email"
        ? "name@example.com"
        : question.type === "number"
          ? "Type a number…"
          : question.type === "long_text"
            ? "Type your answer here…"
            : "Type your answer here…"}
      <span>──────</span>
    </div>
  );
}
