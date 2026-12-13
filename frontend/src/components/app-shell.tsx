"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import type { Form } from "@/lib/types";
import { Icon } from "./icon";
import { Toast } from "./toast";
import { TypeformAiPanel } from "./typeform-ai-panel";

type Creator = { id: string; name: string; email: string };

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [creator, setCreator] = useState<Creator | null>(null);
  const [forms, setForms] = useState<Form[]>([]);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [notice, setNotice] = useState("");
  const active =
    pathname.startsWith("/forms") || pathname.startsWith("/workspace")
      ? "forms"
      : "home";
  const responseCount = forms.reduce(
    (total, form) => total + form.responseCount,
    0,
  );

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("typeform-theme");
    const enabled = savedTheme === "dark";
    setDarkMode(enabled);
    document.documentElement.dataset.theme = enabled ? "dark" : "light";
  }, []);

  useEffect(() => {
    let current = true;
    api
      .currentUser()
      .then((user) => {
        if (!current) return;
        setCreator(user);
        api
          .listForms()
          .then((items) => {
            if (current) setForms(items);
          })
          .catch(() => {
            /* Keep the workspace shell usable while forms are unavailable. */
          });
      })
      .catch(() => {
        if (!current) return;
        router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      });
    return () => {
      current = false;
    };
  }, [pathname, router]);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("typeform:search", { detail: { query: searchText } }),
    );
  }, [searchText]);

  useEffect(() => {
    const onFormCreated = (event: Event) => {
      const form = (event as CustomEvent<{ form?: Form }>).detail?.form;
      if (form)
        setForms((items) => [
          form,
          ...items.filter((item) => item.id !== form.id),
        ]);
    };
    const onFormDeleted = (event: Event) => {
      const id = (event as CustomEvent<{ formId?: string }>).detail?.formId;
      if (id) setForms((items) => items.filter((item) => item.id !== id));
    };
    window.addEventListener("typeform:form-created", onFormCreated);
    window.addEventListener("typeform:form-deleted", onFormDeleted);
    return () => {
      window.removeEventListener("typeform:form-created", onFormCreated);
      window.removeEventListener("typeform:form-deleted", onFormDeleted);
    };
  }, []);

  function openAi(prompt = "") {
    window.dispatchEvent(
      new CustomEvent("typeform:open-ai", { detail: { prompt } }),
    );
  }

  function createForm() {
    window.dispatchEvent(new CustomEvent("typeform:create-form"));
  }

  async function signOut() {
    try {
      await api.logout();
    } finally {
      router.push("/");
    }
  }

  function placeholder(label: string) {
    setNotice(`${label} is coming soon.`);
  }

  function toggleTheme() {
    setDarkMode((enabled) => {
      const next = !enabled;
      window.localStorage.setItem("typeform-theme", next ? "dark" : "light");
      document.documentElement.dataset.theme = next ? "dark" : "light";
      return next;
    });
  }

  // Render the workspace shell immediately during route transitions. The API
  // still verifies the session and redirects unauthenticated visitors to login.
  const shellCreator = creator ?? {
    id: "pending",
    name: "Aditya Chauhan",
    email: "",
  };
  const initials = shellCreator.name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const workspaceHandle = shellCreator.email.split("@")[0] || shellCreator.name;

  return (
    <div className="app-frame">
      <header className="global-topbar">
        <div className="global-topbar-left">
          <Link
            className="app-brand"
            href="/workspace"
            aria-label="Typeform workspace"
          >
            <span className="brand-mark">
              <span />
              <span />
              <span />
            </span>
          </Link>
          <div className="workspace-switch-wrap">
            <button
              className="top-workspace-switch"
              onClick={() => {
                setWorkspaceOpen((open) => !open);
                setProfileOpen(false);
              }}
              aria-expanded={workspaceOpen}
            >
              <span className="top-workspace-avatar">
                {shellCreator.name.slice(0, 1).toUpperCase()}
              </span>
              <span>{workspaceHandle}</span>
              <Icon name="chevron" size={14} />
            </button>
            {workspaceOpen && (
              <div className="workspace-switch-menu">
                <b>Workspaces</b>
                <span className="workspace-current-option">
                  <span className="top-workspace-avatar">
                    {shellCreator.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span>
                    <strong>{workspaceHandle}</strong>
                    <small>Personal workspace</small>
                  </span>
                  <Icon name="check" size={16} />
                </span>
                <button onClick={() => placeholder("Creating a workspace")}>
                  ＋ Create a workspace
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="global-topbar-actions">
          <button onClick={() => placeholder("Integrations")}>
            <Icon name="sparkle" size={17} /> Integrations
          </button>
          <button onClick={() => placeholder("Brand kit")}>
            <Icon name="template" size={17} /> Brand kit
          </button>
          <button
            className="workspace-upgrade"
            onClick={() => placeholder("Plans")}
          >
            View plans
          </button>
          <button
            className="global-help"
            aria-label="Help center"
            onClick={() => placeholder("Help center")}
          >
            <Icon name="help" size={18} />
          </button>
          <button
            className="global-avatar"
            aria-label="Account menu"
            aria-expanded={profileOpen}
            onClick={() => {
              setProfileOpen((open) => !open);
              setWorkspaceOpen(false);
            }}
          >
            {initials}
          </button>
        </div>
        {profileOpen && (
          <>
            <button
              className="profile-menu-scrim"
              aria-label="Close account menu"
              onClick={() => setProfileOpen(false)}
            />
            <div className="profile-menu">
              <div className="profile-menu-person">
                <span className="global-avatar">{initials}</span>
                <span>
                  <b>{shellCreator.name}</b>
                  <small>{shellCreator.email}</small>
                </span>
              </div>
              <div className="profile-menu-section">
                <b>ACCOUNT</b>
                <button onClick={() => placeholder("Account settings")}>
                  Account settings
                </button>
              </div>
              <div className="profile-menu-section appearance-section">
                <b>APPEARANCE</b>
                <button
                  className="theme-toggle-row"
                  role="switch"
                  aria-checked={darkMode}
                  onClick={toggleTheme}
                >
                  <span>Dark mode</span>
                  <span
                    className={`theme-switch${darkMode ? " is-on" : ""}`}
                    aria-hidden="true"
                  >
                    <i />
                  </span>
                </button>
              </div>
              <div className="profile-menu-section">
                <b>RESOURCES</b>
                {[
                  "Support",
                  "Help center",
                  "Community",
                  "Apps & Integrations",
                  "What’s New",
                ].map((label) => (
                  <button key={label} onClick={() => placeholder(label)}>
                    {label}
                  </button>
                ))}
              </div>
              <button
                className="profile-menu-link"
                onClick={() => placeholder("Refer friends")}
              >
                Refer friends, get rewards
              </button>
              <Link className="profile-menu-link" href="/">
                Homepage
              </Link>
              <button className="profile-menu-logout" onClick={signOut}>
                Log out
              </button>
            </div>
          </>
        )}
      </header>

      <nav
        className="product-nav workspace-product-nav"
        aria-label="Typeform products"
      >
        <Link
          className={active === "forms" ? "product-tab active" : "product-tab"}
          href="/workspace"
        >
          <Icon name="forms" size={17} /> Forms
        </Link>
        <button className="product-tab" onClick={() => placeholder("Contacts")}>
          <Icon name="people" size={17} /> Contacts
        </button>
        <button
          className="product-tab"
          onClick={() => placeholder("Automations")}
        >
          <Icon name="automation" size={17} /> Automations
        </button>
        <button className="product-tab" onClick={() => placeholder("Insights")}>
          <Icon name="insights" size={17} /> Insights{" "}
          <span className="nav-product-icon">◇</span>
        </button>
        <button className="product-tab" onClick={() => placeholder("Pages")}>
          <Icon name="pages" size={17} /> Pages
        </button>
        <span className="product-nav-divider" />
        <button
          className="product-tab research-nav"
          onClick={() => placeholder("Research Flow")}
        >
          <Icon name="research" size={17} /> Research Flow
        </button>
      </nav>

      <div className="app-workspace-layout">
        <aside className="sidebar workspace-sidebar">
          <button className="sidebar-create-form" onClick={createForm}>
            <Icon name="plus" size={18} /> Create form
          </button>
          <label className="sidebar-search">
            <Icon name="search" size={19} />
            <input
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Search"
              aria-label="Search forms"
            />
            {searchText && (
              <button
                onClick={() => setSearchText("")}
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </label>
          <div className="sidebar-workspaces-title">
            <span>
              <Icon name="folder" size={19} /> Workspaces
            </span>
            <button
              aria-label="Add workspace"
              onClick={() => placeholder("Creating a workspace")}
            >
              <Icon name="plus" size={18} />
            </button>
          </div>
          <div className="sidebar-private-title">
            <span>Private</span>
            <Icon name="chevron" size={14} />
          </div>
          <Link className="sidebar-workspace-item active" href="/workspace">
            <span>My workspace</span>
            <small>{forms.length}</small>
          </Link>
          <div className="sidebar-bottom workspace-sidebar-bottom">
            <div className="response-limit">
              <span>Responses collected</span>
              <div className="response-limit-track">
                <i style={{ width: `${Math.min(100, responseCount * 10)}%` }} />
              </div>
              <span>{responseCount} / 10</span>
              <button
                onClick={() => placeholder("Increasing the response limit")}
              >
                Increase response limit
              </button>
            </div>
            <form
              className="ask-ai-sidebar"
              onSubmit={(event) => {
                event.preventDefault();
                openAi();
              }}
            >
              <button
                type="button"
                aria-label="Voice input"
                onClick={() => placeholder("Voice input")}
              >
                <Icon name="mic" size={18} />
              </button>
              <button
                className="ask-ai-launch"
                type="button"
                onClick={() => openAi()}
              >
                Ask Typeform AI
              </button>
              <button type="submit" aria-label="Ask AI">
                <Icon name="send" size={18} />
              </button>
            </form>
          </div>
        </aside>
        <main className="app-main">{children}</main>
      </div>
      <TypeformAiPanel notify={setNotice} />
      {notice && <Toast message={notice} onClose={() => setNotice("")} />}
    </div>
  );
}
