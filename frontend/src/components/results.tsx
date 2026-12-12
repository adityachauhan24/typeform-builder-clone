"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { AppShell } from "./app-shell";
import { Icon } from "./icon";
import { Toast } from "./toast";
import { api } from "@/lib/api";
import type { Form, ResponseRecord } from "@/lib/types";

type Stats = Awaited<ReturnType<typeof api.stats>>;
const colors = ["#8064e5", "#54ad8a", "#e6a464", "#6091ce", "#d9779e"];

export function Results({ formId }: { formId: string }) {
  const [form, setForm] = useState<Form | null>(null);
  const [responses, setResponses] = useState<ResponseRecord[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [selected, setSelected] = useState<ResponseRecord | null>(null);
  const [tab, setTab] = useState<"summary" | "responses">("summary");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const notify = useCallback((message: string) => setToast(message), []);

  const refresh = useCallback(async () => {
    try {
      const [formData, responseData, statsData] = await Promise.all([
        api.getForm(formId),
        api.responses(formId),
        api.stats(formId),
      ]);
      setForm(formData);
      setResponses(responseData);
      setStats(statsData);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not load results");
    } finally {
      setLoading(false);
    }
  }, [formId, notify]);
  useEffect(() => {
    refresh();
  }, [refresh]);

  const filtered = useMemo(
    () =>
      responses.filter((response) => {
        const values = Object.values(response.answers).join(" ").toLowerCase();
        return values.includes(search.toLowerCase());
      }),
    [responses, search],
  );
  const average = useMemo(() => {
    const rating = stats?.questions.find(
      (question) => question.type === "rating",
    );
    if (!rating?.values.length) return null;
    const values = rating.values.map(Number).filter(Number.isFinite);
    return values.length
      ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1)
      : null;
  }, [stats]);

  function exportCsv() {
    if (!form || !responses.length) {
      notify("There are no responses to export yet");
      return;
    }
    const headers = [
      "Response",
      "Submitted at",
      ...form.questions.map((q) => q.title),
    ];
    const rows = responses.map((response, index) => [
      String(index + 1),
      response.submittedAt,
      ...form.questions.map((q) => String(response.answers[q.id] ?? "")),
    ]);
    const csv = [headers, ...rows]
      .map((row) =>
        row.map((value) => `"${value.replaceAll('"', '""')}"`).join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `${form.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-responses.csv`;
    link.click();
    URL.revokeObjectURL(url);
    notify("Your CSV is ready");
  }

  if (loading)
    return (
      <AppShell>
        <div className="builder-loading">
          <span className="loader-orb" />
          <p>Loading your results…</p>
        </div>
      </AppShell>
    );
  if (!form)
    return (
      <AppShell>
        <div className="builder-loading">
          <Icon name="chart" size={29} />
          <p>Couldn&apos;t load these results.</p>
          <Link href="/workspace" className="button button-secondary">
            Back to forms
          </Link>
        </div>
      </AppShell>
    );

  return (
    <AppShell>
      <div className={`results-page ${selected ? "" : "page-enter"}`}>
        <header className="results-header">
          <div>
            <Link className="back-link results-back" href={`/forms/${form.id}`}>
              <Icon name="back" size={16} /> Builder
            </Link>
            <div className="results-title-row">
              <h1>{form.name}</h1>
              <span className={`status-badge ${form.status}`}>
                <i />
                {form.status === "published" ? "Published" : "Draft"}
              </span>
            </div>
            <p>See what people are saying and learn from every response.</p>
          </div>
          <div className="results-actions">
            <button className="button button-secondary" onClick={exportCsv}>
              <Icon name="external" size={15} /> Export
            </button>
            <Link href={`/forms/${form.id}`} className="button button-primary">
              <Icon name="forms" size={15} /> Edit form
            </Link>
          </div>
        </header>
        <div className="results-tabs">
          <button
            className={tab === "summary" ? "active" : ""}
            onClick={() => setTab("summary")}
          >
            <Icon name="chart" size={15} /> Summary
          </button>
          <button
            className={tab === "responses" ? "active" : ""}
            onClick={() => setTab("responses")}
          >
            <Icon name="forms" size={15} /> Responses{" "}
            <span>{responses.length}</span>
          </button>
          <div className="results-tabs-spacer" />
          <button className="results-refresh" onClick={refresh}>
            <span>↻</span> Refresh
          </button>
        </div>
        {tab === "summary" ? (
          <>
            <section className="results-overview">
              <div className="result-stat-card result-stat-purple">
                <div>
                  <span>Total responses</span>
                  <Icon name="forms" size={17} />
                </div>
                <strong>{responses.length}</strong>
                <small>All time</small>
                <i className="stat-sparkline sparkline-purple" />
              </div>
              <div className="result-stat-card">
                <div>
                  <span>Questions</span>
                  <Icon name="check" size={17} />
                </div>
                <strong>{form.questions.length}</strong>
                <small>In this form</small>
                <i className="stat-sparkline sparkline-mint" />
              </div>
              <div className="result-stat-card">
                <div>
                  <span>Average rating</span>
                  <span className="rating-star">☆</span>
                </div>
                <strong>
                  {average ?? "—"}
                  <small className="out-of-five">{average ? "/ 5" : ""}</small>
                </strong>
                <small>Across all ratings</small>
                <i className="stat-sparkline sparkline-peach" />
              </div>
            </section>
            <section className="result-question-list">
              <div className="result-section-title">
                <div>
                  <h2>Question summary</h2>
                  <p>A closer look at the answers you&apos;ve collected.</p>
                </div>
                <span className="response-total-chip">
                  {responses.length} responses
                </span>
              </div>
              {!stats?.questions.length ? (
                <div className="results-empty">
                  <div className="empty-icon">
                    <Icon name="forms" />
                  </div>
                  <b>No questions yet</b>
                  <p>Add questions in the builder to see a summary.</p>
                </div>
              ) : (
                stats.questions.map((question, index) => {
                  const total = Math.max(1, question.count);
                  const counts = Object.entries(question.counts).sort(
                    (a, b) => b[1] - a[1],
                  );
                  return (
                    <article
                      className="question-summary-card"
                      key={question.questionId}
                    >
                      <div className="summary-question-head">
                        <span className="summary-number">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <div>
                          <h3>{question.title}</h3>
                          <small>
                            {question.count}{" "}
                            {question.count === 1 ? "response" : "responses"}
                          </small>
                        </div>
                        <span className="summary-question-type">
                          {question.type.replaceAll("_", " ")}
                        </span>
                      </div>
                      {counts.length ? (
                        <div className="summary-bars">
                          {counts.map(([option, count], optionIndex) => (
                            <div className="summary-bar-row" key={option}>
                              <div className="summary-bar-label">
                                <span>{option}</span>
                                <b>
                                  {count}{" "}
                                  <small>
                                    ({Math.round((count / total) * 100)}%)
                                  </small>
                                </b>
                              </div>
                              <div className="summary-bar-track">
                                <i
                                  style={
                                    {
                                      width: `${Math.max(3, (count / total) * 100)}%`,
                                      "--bar-color":
                                        colors[optionIndex % colors.length],
                                    } as CSSProperties
                                  }
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : question.values.length ? (
                        <div className="text-answer-list">
                          {question.values
                            .slice(0, 3)
                            .map((value, valueIndex) => (
                              <div key={valueIndex}>
                                <span>“{formatAnswer(value)}”</span>
                              </div>
                            ))}
                          {question.values.length > 3 && (
                            <button onClick={() => setTab("responses")}>
                              See all {question.values.length} answers{" "}
                              <Icon name="arrow" size={13} />
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="no-answers-yet">
                          No answers yet. Share your form to start collecting
                          responses.
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </section>
          </>
        ) : (
          <section className="response-table-section">
            <div className="response-table-top">
              <div>
                <h2>
                  All responses{" "}
                  <span className="count-pill">{responses.length}</span>
                </h2>
                <p>Click a response to see every answer.</p>
              </div>
              <label className="response-filter">
                <Icon name="search" size={15} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search responses"
                />
              </label>
            </div>
            <div className="response-table">
              <div className="response-table-head">
                <span>RESPONSE</span>
                <span>SUBMITTED</span>
                <span>ANSWERS</span>
                <span />
              </div>
              {filtered.length ? (
                filtered.map((response, index) => {
                  const respondent =
                    response.answerList.find((answer) =>
                      answer.question.toLowerCase().includes("name"),
                    )?.value ||
                    response.answerList.find((answer) =>
                      answer.question.toLowerCase().includes("email"),
                    )?.value ||
                    `Response ${String(index + 1).padStart(2, "0")}`;
                  const preview = response.answerList
                    .filter(
                      (answer) => answer.value !== null && answer.value !== "",
                    )
                    .slice(0, 2)
                    .map((answer) => formatAnswer(answer.value))
                    .join(" · ");
                  return (
                    <button
                      className="response-row"
                      key={response.id}
                      onClick={() => setSelected(response)}
                    >
                      <span className="response-person">
                        <i>{String(respondent).slice(0, 1).toUpperCase()}</i>
                        <span>
                          <b>{String(respondent)}</b>
                          <small>
                            Response {String(index + 1).padStart(2, "0")}
                          </small>
                        </span>
                      </span>
                      <span className="response-date">
                        {formatDate(response.submittedAt)}
                      </span>
                      <span className="response-preview">
                        {preview || "No answers"}
                      </span>
                      <Icon name="arrow" size={15} />
                    </button>
                  );
                })
              ) : (
                <div className="results-empty">
                  <div className="empty-icon">
                    <Icon name="forms" />
                  </div>
                  <b>{search ? "No matching responses" : "No responses yet"}</b>
                  <p>
                    {search
                      ? "Try a different search."
                      : "Share your form and the responses will appear here."}
                  </p>
                </div>
              )}
            </div>
          </section>
        )}
        {selected && (
          <div
            className="modal-backdrop"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setSelected(null);
            }}
          >
            <div className="response-detail">
              <div className="detail-header">
                <div>
                  <span className="eyebrow">
                    SUBMITTED {formatDate(selected.submittedAt).toUpperCase()}
                  </span>
                  <h2>Response details</h2>
                </div>
                <button
                  className="icon-button"
                  onClick={() => setSelected(null)}
                >
                  <Icon name="close" />
                </button>
              </div>
              <div className="detail-answers">
                {selected.answerList.map((answer, index) => (
                  <div
                    className="detail-answer"
                    key={`${answer.questionId}-${index}`}
                  >
                    <span className="detail-question-number">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <small>{answer.question}</small>
                      <p>
                        {answer.value === null || answer.value === "" ? (
                          <em>No answer</em>
                        ) : (
                          formatAnswer(answer.value)
                        )}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="detail-footer">
                <span>
                  Response ID <code>{selected.id.slice(0, 8)}</code>
                </span>
                <button
                  className="button button-secondary"
                  onClick={() => setSelected(null)}
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
        {toast && <Toast message={toast} onClose={() => setToast("")} />}
      </div>
    </AppShell>
  );
}

function formatDate(value: string) {
  return new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
function formatAnswer(value: unknown) {
  return Array.isArray(value) ? value.map(String).join(", ") : String(value);
}
