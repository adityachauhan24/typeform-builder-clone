"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "./app-shell";
import { Icon } from "./icon";
import { Toast } from "./toast";
import { api } from "@/lib/api";
import type { Form } from "@/lib/types";

export function Dashboard() {
  const router = useRouter();
  const [forms, setForms] = useState<Form[]>([]);
  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [dateSort, setDateSort] = useState<
    "created_desc" | "created_asc" | "updated_desc"
  >("created_desc");
  const [showSearch, setShowSearch] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [manageForm, setManageForm] = useState<{
    form: Form;
    action: "rename" | "delete";
  } | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [manageBusy, setManageBusy] = useState(false);
  const [newName, setNewName] = useState("");

  const notify = useCallback((message: string) => setToast(message), []);
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setForms(await api.listForms());
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your forms.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const create = () => {
      setNewName("");
      setShowCreate(true);
    };
    const search = (event: Event) =>
      setQuery((event as CustomEvent<{ query?: string }>).detail?.query ?? "");
    const formCreated = (event: Event) => {
      const form = (event as CustomEvent<{ form?: Form }>).detail?.form;
      if (form)
        setForms((items) => [
          form,
          ...items.filter((item) => item.id !== form.id),
        ]);
    };
    const formDeleted = (event: Event) => {
      const formId = (event as CustomEvent<{ formId?: string }>).detail?.formId;
      if (formId)
        setForms((items) => items.filter((item) => item.id !== formId));
    };
    window.addEventListener("typeform:create-form", create);
    window.addEventListener("typeform:search", search);
    window.addEventListener("typeform:form-created", formCreated);
    window.addEventListener("typeform:form-deleted", formDeleted);
    return () => {
      window.removeEventListener("typeform:create-form", create);
      window.removeEventListener("typeform:search", search);
      window.removeEventListener("typeform:form-created", formCreated);
      window.removeEventListener("typeform:form-deleted", formDeleted);
    };
  }, []);

  const visibleForms = useMemo(
    () =>
      forms
        .filter((form) => form.name.toLowerCase().includes(query.toLowerCase()))
        .sort((a, b) => {
          if (dateSort === "created_asc")
            return a.createdAt.localeCompare(b.createdAt);
          if (dateSort === "updated_desc")
            return b.updatedAt.localeCompare(a.updatedAt);
          return b.createdAt.localeCompare(a.createdAt);
        }),
    [forms, query, dateSort],
  );

  async function createForm() {
    setBusy(true);
    try {
      const form = await api.createForm(newName.trim() || "Untitled form");
      router.push(`/forms/${form.id}`);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not create form.");
      setBusy(false);
    }
  }

  async function handleDuplicate(form: Form) {
    closeFormMenus();
    try {
      const created = await api.duplicateForm(form.id);
      setForms((items) => [created, ...items]);
      notify("Form duplicated");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not duplicate form");
    }
  }

  function openRename(form: Form) {
    closeFormMenus();
    setRenameValue(form.name);
    setManageForm({ form, action: "rename" });
  }

  function openDelete(form: Form) {
    closeFormMenus();
    setManageForm({ form, action: "delete" });
  }

  function closeFormMenus() {
    document
      .querySelectorAll<HTMLDetailsElement>(".row-menu[open]")
      .forEach((menu) => {
        menu.open = false;
      });
  }

  async function saveRename() {
    if (!manageForm || manageForm.action !== "rename") return;
    const name = renameValue.trim();
    if (!name) {
      notify("A form needs a name");
      return;
    }
    if (name === manageForm.form.name) {
      setManageForm(null);
      return;
    }
    setManageBusy(true);
    try {
      const updated = await api.renameForm(manageForm.form.id, name);
      setForms((items) =>
        items.map((item) => (item.id === manageForm.form.id ? updated : item)),
      );
      setManageForm(null);
      notify("Form renamed");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not rename form");
    } finally {
      setManageBusy(false);
    }
  }

  async function confirmDelete() {
    if (!manageForm || manageForm.action !== "delete") return;
    setManageBusy(true);
    try {
      await api.deleteForm(manageForm.form.id);
      setForms((items) =>
        items.filter((item) => item.id !== manageForm.form.id),
      );
      setManageForm(null);
      notify("Form deleted");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not delete form");
    } finally {
      setManageBusy(false);
    }
  }

  async function togglePublish(form: Form) {
    closeFormMenus();
    try {
      const updated =
        form.status === "published"
          ? await api.unpublishForm(form.id)
          : await api.publishForm(form.id);
      setForms((items) =>
        items.map((item) => (item.id === form.id ? updated : item)),
      );
      notify(
        updated.status === "published"
          ? "Your form is live"
          : "Form unpublished",
      );
    } catch (e) {
      notify(
        e instanceof Error ? e.message : "Could not update publishing status",
      );
    }
  }

  async function copyLink(form: Form) {
    closeFormMenus();
    if (!form.slug) {
      notify("Publish your form to get a link");
      return;
    }
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/share/${form.slug}`,
      );
      notify("Share link copied to clipboard");
    } catch {
      notify("Clipboard access was blocked. Open the form to copy its link.");
    }
  }

  return (
    <AppShell>
      <div
        className={`dashboard-page ${showCreate || manageForm ? "" : "page-enter"}`}
      >
        <header className="workspace-heading">
          <div className="workspace-title-area">
            <h1>My workspace</h1>
            <button
              className="workspace-more"
              aria-label="Workspace options"
              onClick={() => notify("Workspace settings are coming soon.")}
            >
              <Icon name="more" size={19} />
            </button>
            <button
              className="workspace-invite"
              onClick={() => notify("Team invitations are coming soon.")}
            >
              <Icon name="plus" size={15} /> Invite
            </button>
            <button
              className="workspace-tag"
              aria-label="Workspace plan"
              onClick={() => notify("You're on the free plan.")}
            >
              ◇
            </button>
          </div>
          <div className="workspace-toolbar">
            {showSearch && (
              <label className="workspace-search">
                <Icon name="search" size={16} />
                <input
                  autoFocus
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search forms"
                />
                <button
                  onClick={() => {
                    setQuery("");
                    setShowSearch(false);
                  }}
                  aria-label="Close search"
                >
                  ×
                </button>
              </label>
            )}
            <button
              className="workspace-search-toggle"
              aria-label="Search forms"
              onClick={() => setShowSearch((open) => !open)}
            >
              <Icon name="search" size={17} />
            </button>
            <label className="workspace-date-sort">
              <span>
                {dateSort === "created_asc"
                  ? "Date created (oldest)"
                  : dateSort === "updated_desc"
                    ? "Date updated"
                    : "Date created"}
              </span>
              <Icon name="chevron" size={15} />
              <select
                aria-label="Sort forms"
                value={dateSort}
                onChange={(event) =>
                  setDateSort(event.target.value as typeof dateSort)
                }
              >
                <option value="created_desc">Date created</option>
                <option value="created_asc">Date created (oldest)</option>
                <option value="updated_desc">Date updated</option>
              </select>
            </label>
            <div className="workspace-view-toggle">
              <button
                className={viewMode === "list" ? "active" : ""}
                aria-label="List view"
                aria-pressed={viewMode === "list"}
                onClick={() => setViewMode("list")}
              >
                <span>☷</span>
                <b>List</b>
              </button>
              <button
                className={viewMode === "grid" ? "active" : ""}
                aria-label="Grid view"
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
              >
                <span>▦</span>
                <b>Grid</b>
              </button>
            </div>
            <button
              className="workspace-ai-button"
              onClick={() =>
                window.dispatchEvent(new CustomEvent("typeform:open-ai"))
              }
            >
              <Icon name="sparkle" size={15} /> Create with AI
            </button>
            <button
              className="workspace-new-form"
              onClick={() => {
                setNewName("");
                setShowCreate(true);
              }}
            >
              <Icon name="plus" size={16} /> Create form
            </button>
          </div>
        </header>
        {error && (
          <div className="api-error">
            <span>
              <b>Your workspace is waiting for its API.</b>
              <small>
                {error} Start the backend with{" "}
                <code>uvicorn main:app --reload</code> in the backend folder.
              </small>
            </span>
            <button onClick={refresh}>Try again</button>
          </div>
        )}
        {viewMode === "list" ? (
          <div className="workspace-form-table">
            <div className="workspace-form-head">
              <span />
              <span>CONTACTS</span>
              <span>RESPONSES</span>
              <span>COMPLETED</span>
              <span>UPDATED</span>
              <span>INTEGRATIONS</span>
              <span />
            </div>
            {loading ? (
              <div className="workspace-loading">
                <span />
                <span />
                <span />
              </div>
            ) : visibleForms.length ? (
              visibleForms.map((form, index) => (
                <div className="workspace-form-row" key={form.id}>
                  <div className="workspace-form-primary">
                    <Link
                      className={`workspace-form-icon workspace-icon-${index % 4}`}
                      href={`/forms/${form.id}`}
                      aria-label={`Open ${form.name}`}
                    >
                      <span>{form.name.slice(0, 1).toUpperCase()}</span>
                    </Link>
                    <div className="workspace-form-copy">
                      <Link href={`/forms/${form.id}`}>{form.name}</Link>
                      <small className={`workspace-status ${form.status}`}>
                        <i />
                        {form.status === "published" ? "Published" : "Draft"}
                      </small>
                    </div>
                  </div>
                  <span className="workspace-data muted">—</span>
                  <span className="workspace-data">
                    {form.responseCount || "—"}
                  </span>
                  <span className="workspace-data">
                    {form.responseCount || "—"}
                  </span>
                  <span className="workspace-data updated">
                    {formatShortDate(form.updatedAt)}
                  </span>
                  <button
                    className="workspace-integration-button"
                    title="Set up an integration"
                    onClick={() => notify("Integrations are coming soon.")}
                  >
                    <Icon name="template" size={17} />
                  </button>
                  <details className="row-menu">
                    <summary aria-label="Form actions">
                      <Icon name="more" />
                    </summary>
                    <div className="menu-popover">
                      <Link href={`/forms/${form.id}`}>
                        <Icon name="forms" size={15} /> Edit form
                      </Link>
                      <Link href={`/forms/${form.id}/results`}>
                        <Icon name="chart" size={15} /> View results
                      </Link>
                      <button onClick={() => copyLink(form)}>
                        <Icon name="link" size={15} /> Copy link
                      </button>
                      <button onClick={() => togglePublish(form)}>
                        <Icon
                          name={form.status === "published" ? "close" : "check"}
                          size={15}
                        />
                        {form.status === "published" ? "Unpublish" : "Publish"}
                      </button>
                      <button onClick={() => openRename(form)}>
                        <Icon name="forms" size={15} /> Rename
                      </button>
                      <button onClick={() => handleDuplicate(form)}>
                        <Icon name="copy" size={15} /> Duplicate
                      </button>
                      <button
                        className="danger-item"
                        onClick={() => openDelete(form)}
                      >
                        <Icon name="trash" size={15} /> Delete
                      </button>
                    </div>
                  </details>
                </div>
              ))
            ) : (
              <div className="empty-forms">
                <div className="empty-icon">
                  <Icon name="forms" size={25} />
                </div>
                <b>
                  {query
                    ? "No forms found"
                    : "Create a new form to get started"}
                </b>
                <p className={query ? "" : "workspace-empty-help"}>
                  {query
                    ? "Try a different search term."
                    : "Create a form and start collecting responses."}
                </p>
                <button
                  className="workspace-new-form"
                  onClick={() => {
                    setNewName("");
                    setShowCreate(true);
                  }}
                >
                  <Icon name="plus" size={16} /> Create form
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="workspace-form-grid">
            {loading ? (
              <div className="workspace-loading">
                <span />
                <span />
                <span />
              </div>
            ) : visibleForms.length ? (
              visibleForms.map((form, index) => (
                <article className="workspace-grid-card" key={form.id}>
                  <div className="workspace-grid-card-top">
                    <Link
                      className={`workspace-form-icon workspace-icon-${index % 4}`}
                      href={`/forms/${form.id}`}
                      aria-label={`Open ${form.name}`}
                    >
                      <span>{form.name.slice(0, 1).toUpperCase()}</span>
                    </Link>
                    <details className="row-menu">
                      <summary aria-label="Form actions">
                        <Icon name="more" />
                      </summary>
                      <div className="menu-popover">
                        <Link href={`/forms/${form.id}`}>
                          <Icon name="forms" size={15} /> Edit form
                        </Link>
                        <Link href={`/forms/${form.id}/results`}>
                          <Icon name="chart" size={15} /> View results
                        </Link>
                        <button onClick={() => copyLink(form)}>
                          <Icon name="link" size={15} /> Copy link
                        </button>
                        <button onClick={() => togglePublish(form)}>
                          <Icon
                            name={
                              form.status === "published" ? "close" : "check"
                            }
                            size={15}
                          />
                          {form.status === "published"
                            ? "Unpublish"
                            : "Publish"}
                        </button>
                        <button onClick={() => openRename(form)}>
                          <Icon name="forms" size={15} /> Rename
                        </button>
                        <button onClick={() => handleDuplicate(form)}>
                          <Icon name="copy" size={15} /> Duplicate
                        </button>
                        <button
                          className="danger-item"
                          onClick={() => openDelete(form)}
                        >
                          <Icon name="trash" size={15} /> Delete
                        </button>
                      </div>
                    </details>
                  </div>
                  <Link
                    className="workspace-grid-title"
                    href={`/forms/${form.id}`}
                  >
                    {form.name}
                  </Link>
                  <span className={`workspace-status ${form.status}`}>
                    <i />
                    {form.status === "published" ? "Published" : "Draft"}
                  </span>
                  <div className="workspace-grid-meta">
                    <span>{form.responseCount} responses</span>
                    <span>{formatDate(form.updatedAt)}</span>
                  </div>
                </article>
              ))
            ) : (
              <div className="empty-forms">
                <b>{query ? "No forms found" : "Your workspace is ready"}</b>
                <p>Create your first form.</p>
                <button
                  className="workspace-new-form"
                  onClick={() => {
                    setNewName("");
                    setShowCreate(true);
                  }}
                >
                  <Icon name="plus" size={16} /> Create form
                </button>
              </div>
            )}
          </div>
        )}
        {forms.length > 0 && (
          <div className="workspace-table-footer">
            {visibleForms.length} forms <span>·</span>{" "}
            {forms.reduce((count, form) => count + form.responseCount, 0)}{" "}
            responses
          </div>
        )}
        {showCreate && (
          <div
            className="modal-backdrop"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setShowCreate(false);
            }}
          >
            <div className="modal-card create-modal">
              <button
                className="modal-close"
                onClick={() => setShowCreate(false)}
              >
                <Icon name="close" />
              </button>
              <span className="modal-icon">
                <Icon name="sparkle" />
              </span>
              <h2>Let&apos;s make a form</h2>
              <p>Give it a name. You can always change it later.</p>
              <label className="field-label" htmlFor="new-form-name">
                Form name
              </label>
              <input
                id="new-form-name"
                className="text-field"
                autoFocus
                placeholder="e.g. Customer feedback"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") createForm();
                }}
              />
              <div className="modal-actions">
                <button
                  className="button button-quiet"
                  onClick={() => setShowCreate(false)}
                >
                  Cancel
                </button>
                <button
                  className="button button-primary"
                  disabled={busy}
                  onClick={createForm}
                >
                  {busy ? "Creating…" : "Create form"}
                  <Icon name="arrow" size={16} />
                </button>
              </div>
            </div>
          </div>
        )}
        {manageForm && (
          <div
            className="modal-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !manageBusy)
                setManageForm(null);
            }}
          >
            <section
              className="modal-card manage-form-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="manage-form-title"
            >
              <button
                className="modal-close"
                disabled={manageBusy}
                onClick={() => setManageForm(null)}
                aria-label="Close dialog"
              >
                <Icon name="close" />
              </button>
              {manageForm.action === "rename" ? (
                <>
                  <span className="modal-icon">
                    <Icon name="forms" />
                  </span>
                  <h2 id="manage-form-title">Rename your form</h2>
                  <p>
                    Choose a name that makes this form easy to find in your
                    workspace.
                  </p>
                  <label className="field-label" htmlFor="rename-form-name">
                    Form name
                  </label>
                  <input
                    id="rename-form-name"
                    className="text-field"
                    autoFocus
                    maxLength={120}
                    value={renameValue}
                    onChange={(event) => setRenameValue(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        void saveRename();
                      }
                    }}
                  />
                  <div className="modal-actions">
                    <button
                      className="button button-quiet"
                      disabled={manageBusy}
                      onClick={() => setManageForm(null)}
                    >
                      Cancel
                    </button>
                    <button
                      className="button button-primary"
                      disabled={manageBusy || !renameValue.trim()}
                      onClick={() => void saveRename()}
                    >
                      {manageBusy ? "Saving…" : "Save name"}
                      <Icon name="arrow" size={15} />
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <span className="modal-icon danger-modal-icon">
                    <Icon name="trash" />
                  </span>
                  <h2 id="manage-form-title">
                    Delete “{manageForm.form.name}”?
                  </h2>
                  <p>
                    This permanently removes the form and its{" "}
                    {manageForm.form.responseCount}{" "}
                    {manageForm.form.responseCount === 1
                      ? "response"
                      : "responses"}
                    .
                  </p>
                  <div className="modal-actions">
                    <button
                      className="button button-quiet"
                      disabled={manageBusy}
                      onClick={() => setManageForm(null)}
                    >
                      Keep form
                    </button>
                    <button
                      className="button button-danger"
                      disabled={manageBusy}
                      onClick={() => void confirmDelete()}
                    >
                      {manageBusy ? "Deleting…" : "Delete form"}
                      <Icon name="trash" size={15} />
                    </button>
                  </div>
                </>
              )}
            </section>
          </div>
        )}
        {toast && <Toast message={toast} onClose={() => setToast("")} />}
      </div>
    </AppShell>
  );
}

function formatDate(value: string) {
  const date = new Date(value);
  const days = Math.floor((Date.now() - date.getTime()) / 86400000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatShortDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
