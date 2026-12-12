"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "./app-shell";
import { Icon } from "./icon";
import { Toast } from "./toast";
import { api } from "@/lib/api";
import type { Form } from "@/lib/types";

export function Dashboard() {
  const [forms, setForms] = useState<Form[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [showAi, setShowAi] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiQuestionCount, setAiQuestionCount] = useState(5);
  const [aiBusy, setAiBusy] = useState(false);
  const [newName, setNewName] = useState("");

  const notify = useCallback((message: string) => setToast(message), []);
  const refresh = useCallback(async () => {
    setLoading(true);
    try { setForms(await api.listForms()); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not load your forms."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const visibleForms = useMemo(() => forms.filter(form => form.name.toLowerCase().includes(query.toLowerCase())), [forms, query]);
  const totalResponses = forms.reduce((sum, form) => sum + form.responseCount, 0);
  const publishedCount = forms.filter(form => form.status === "published").length;

  async function createForm() {
    setBusy(true);
    try {
      const form = await api.createForm(newName.trim() || "Untitled form");
      window.location.href = `/forms/${form.id}`;
    } catch (e) { notify(e instanceof Error ? e.message : "Could not create form."); setBusy(false); }
  }

  async function createFormWithAi() {
    if (aiPrompt.trim().length < 8) { notify("Tell Gemini a little more about the form you need."); return; }
    setAiBusy(true);
    let created: Form | undefined;
    try {
      const generated = await api.generateForm(aiPrompt.trim(), aiQuestionCount);
      created = await api.createForm(generated.name || "New form");
      const questions = generated.questions.map((question, position) => ({ id: crypto.randomUUID(), position, ...question }));
      await api.saveQuestions(created.id, questions);
      window.location.href = `/forms/${created.id}`;
    } catch (e) {
      if (created) await api.deleteForm(created.id).catch(() => undefined);
      notify(e instanceof Error ? e.message : "Could not draft your form with Gemini.");
      setAiBusy(false);
    }
  }

  async function handleDuplicate(form: Form) {
    try { const created = await api.duplicateForm(form.id); setForms(items => [created, ...items]); notify("Form duplicated"); }
    catch (e) { notify(e instanceof Error ? e.message : "Could not duplicate form"); }
  }

  async function handleDelete(form: Form) {
    if (!window.confirm(`Delete “${form.name}”? Its responses will be deleted too.`)) return;
    try { await api.deleteForm(form.id); setForms(items => items.filter(item => item.id !== form.id)); notify("Form deleted"); }
    catch (e) { notify(e instanceof Error ? e.message : "Could not delete form"); }
  }

  async function handleRename(form: Form) {
    const name = window.prompt("Give your form a new name", form.name);
    if (!name?.trim() || name.trim() === form.name) return;
    try { const updated = await api.renameForm(form.id, name.trim()); setForms(items => items.map(item => item.id === form.id ? updated : item)); notify("Form renamed"); }
    catch (e) { notify(e instanceof Error ? e.message : "Could not rename form"); }
  }

  async function togglePublish(form: Form) {
    try {
      const updated = form.status === "published" ? await api.unpublishForm(form.id) : await api.publishForm(form.id);
      setForms(items => items.map(item => item.id === form.id ? updated : item));
      notify(updated.status === "published" ? "Your form is live" : "Form unpublished");
    } catch (e) { notify(e instanceof Error ? e.message : "Could not update publishing status"); }
  }

  async function copyLink(form: Form) {
    if (!form.slug) { notify("Publish your form to get a link"); return; }
    await navigator.clipboard.writeText(`${window.location.origin}/share/${form.slug}`);
    notify("Share link copied to clipboard");
  }

  return <AppShell>
    <div className="dashboard-page page-enter">
      <header className="dashboard-header">
        <div><div className="eyebrow">SATURDAY, DECEMBER 12</div><h1>Good morning, Aditya <span className="wave">✳</span></h1><p>Here&apos;s what&apos;s happening with your forms today.</p></div>
        <div className="dashboard-actions"><button className="button button-secondary" onClick={() => { setAiPrompt(""); setShowAi(true); }}><Icon name="sparkle" size={16}/> Create with AI</button><button className="button button-primary" onClick={() => { setNewName(""); setShowCreate(true); }}><Icon name="plus" size={17}/> Create a form</button></div>
      </header>

      <section className="welcome-banner">
        <div className="welcome-copy"><div className="welcome-kicker"><span className="sparkle-dot">✦</span> YOUR CREATIVE SPACE</div><h2>Good questions lead<br/>to <em>great conversations.</em></h2><p>Build forms that people actually love to answer.</p><button className="welcome-link" onClick={() => { setNewName(""); setShowCreate(true); }}>Start with a blank form <Icon name="arrow" size={15}/></button></div>
        <div className="welcome-art" aria-hidden="true"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-sun"/><div className="art-card art-card-back"><span/><span/><span/></div><div className="art-card art-card-front"><div className="art-card-line short"/><div className="art-card-line"/><div className="art-card-answer"><i/><span>Type your answer...</span></div><div className="art-card-button">OK <b>↵</b></div></div><div className="art-star">✳</div><div className="art-scribble">✦</div></div>
      </section>

      <section className="stats-grid">
        <div className="stat-card"><div className="stat-top"><span>Forms created</span><span className="stat-icon lav"><Icon name="forms" size={17}/></span></div><strong>{forms.length}</strong><small>Across your workspace</small></div>
        <div className="stat-card"><div className="stat-top"><span>Total responses</span><span className="stat-icon mint"><Icon name="chart" size={17}/></span></div><strong>{totalResponses}</strong><small>Collected so far</small></div>
        <div className="stat-card"><div className="stat-top"><span>Live forms</span><span className="stat-icon peach"><span className="live-dot"/></span></div><strong>{publishedCount}</strong><small>Ready to collect responses</small></div>
      </section>

      <section className="forms-section">
        <div className="section-heading"><div><h2>Your forms <span className="count-pill">{forms.length}</span></h2><p>Build, share, and understand your forms.</p></div><button className="button button-secondary" onClick={() => { setNewName(""); setShowCreate(true); }}><Icon name="plus" size={16}/> New form</button></div>
        <div className="forms-toolbar"><label className="search-box"><Icon name="search" size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search your forms"/></label><button className="filter-button"><span className="filter-dot"/> All forms <Icon name="chevron" size={14}/></button><button className="view-toggle active" aria-label="List view"><span>☷</span></button><button className="view-toggle" aria-label="Grid view"><span>▦</span></button></div>
        {error && <div className="api-error"><span><b>Your workspace is waiting for its API.</b><small>{error} Start the backend with <code>uvicorn main:app --reload</code> in the backend folder.</small></span><button onClick={refresh}>Try again</button></div>}
        <div className="forms-table">
          <div className="forms-table-head"><span>FORM</span><span>STATUS</span><span>RESPONSES</span><span>LAST UPDATED</span><span/></div>
          {loading ? <div className="loading-rows"><span/><span/><span/></div> : visibleForms.length ? visibleForms.map((form, index) => <div className="form-row" key={form.id}>
            <div className="form-row-main"><Link className={`form-thumb thumb-${index % 4}`} href={`/forms/${form.id}`}><span>{form.name.slice(0, 1).toUpperCase()}</span><i>✦</i></Link><div className="form-row-name"><Link href={`/forms/${form.id}`}>{form.name}</Link><small>Edited {formatDate(form.updatedAt)}</small></div></div>
            <span><span className={`status-badge ${form.status}`}><i/>{form.status === "published" ? "Published" : "Draft"}</span></span>
            <span className="response-number">{form.responseCount}</span>
            <span className="last-updated">{formatDate(form.updatedAt)}</span>
            <details className="row-menu"><summary aria-label="Form actions"><Icon name="more"/></summary><div className="menu-popover"><Link href={`/forms/${form.id}`}><Icon name="forms" size={15}/> Edit form</Link><Link href={`/forms/${form.id}/results`}><Icon name="chart" size={15}/> View results</Link><button onClick={() => copyLink(form)}><Icon name="link" size={15}/> Copy link</button><button onClick={() => togglePublish(form)}><Icon name={form.status === "published" ? "close" : "check"} size={15}/>{form.status === "published" ? "Unpublish" : "Publish"}</button><button onClick={() => handleRename(form)}><Icon name="forms" size={15}/> Rename</button><button onClick={() => handleDuplicate(form)}><Icon name="copy" size={15}/> Duplicate</button><button className="danger-item" onClick={() => handleDelete(form)}><Icon name="trash" size={15}/> Delete</button></div></details>
          </div>) : <div className="empty-forms"><div className="empty-icon"><Icon name="forms" size={25}/></div><b>{query ? "No forms found" : "Your first form starts here"}</b><p>{query ? "Try a different search term." : "Create a form and start collecting meaningful responses."}</p>{!query && <button className="button button-primary" onClick={() => setShowCreate(true)}><Icon name="plus" size={17}/> Create your first form</button>}</div>}
        </div>
        {forms.length > 0 && <div className="table-footer">Showing {visibleForms.length} of {forms.length} forms <span>·</span> All changes saved</div>}
      </section>
      {showCreate && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setShowCreate(false); }}><div className="modal-card create-modal"><button className="modal-close" onClick={() => setShowCreate(false)}><Icon name="close"/></button><span className="modal-icon"><Icon name="sparkle"/></span><h2>Let&apos;s make a form</h2><p>Give it a name. You can always change it later.</p><label className="field-label" htmlFor="new-form-name">Form name</label><input id="new-form-name" className="text-field" autoFocus placeholder="e.g. Customer feedback" value={newName} onChange={e => setNewName(e.target.value)} onKeyDown={e => { if (e.key === "Enter") createForm(); }}/><div className="modal-actions"><button className="button button-quiet" onClick={() => setShowCreate(false)}>Cancel</button><button className="button button-primary" disabled={busy} onClick={createForm}>{busy ? "Creating…" : "Create form"}<Icon name="arrow" size={16}/></button></div></div></div>}
      {showAi && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget && !aiBusy) setShowAi(false); }}><div className="modal-card ai-modal"><button className="modal-close" disabled={aiBusy} onClick={() => setShowAi(false)}><Icon name="close"/></button><span className="modal-icon"><Icon name="sparkle"/></span><div className="eyebrow">GEMINI AI</div><h2>What should your form be about?</h2><p>Describe the people you want to ask and what you want to learn. You can edit every question afterward.</p><label className="field-label" htmlFor="ai-form-prompt">Your idea</label><textarea id="ai-form-prompt" className="text-field ai-prompt" autoFocus maxLength={1800} placeholder="For example: A short feedback form for people who recently bought handmade candles. Ask about scent, packaging, and what we could improve." value={aiPrompt} onChange={e => setAiPrompt(e.target.value)}/><div className="ai-modal-settings"><label className="field-label" htmlFor="ai-question-count">Number of questions</label><select id="ai-question-count" className="text-field ai-count" value={aiQuestionCount} onChange={e => setAiQuestionCount(Number(e.target.value))}>{[2,3,4,5,6,7,8,9,10,11,12].map(count => <option key={count} value={count}>{count} questions</option>)}</select></div><div className="ai-privacy-note">Your prompt is sent to Google Gemini to draft the questions. The API key stays on the backend.</div><div className="modal-actions"><button className="button button-quiet" disabled={aiBusy} onClick={() => setShowAi(false)}>Cancel</button><button className="button button-primary" disabled={aiBusy || aiPrompt.trim().length < 8} onClick={createFormWithAi}>{aiBusy ? "Drafting your form…" : "Generate form"}<Icon name="sparkle" size={15}/></button></div></div></div>}
      {toast && <Toast message={toast} onClose={() => setToast("")}/>} 
    </div>
  </AppShell>;
}

function formatDate(value: string) {
  const date = new Date(value);
  const days = Math.floor((Date.now() - date.getTime()) / 86400000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
