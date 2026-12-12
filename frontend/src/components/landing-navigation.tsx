"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

type MenuName = "Platform" | "Solutions" | "Resources";
type MenuItem = {
  label: string;
  detail?: string;
  href: string;
  badge?: string;
};
type MenuColumn = {
  title: string;
  mark: string;
  items: MenuItem[];
  footer?: MenuItem;
};

const menuContent: Record<
  MenuName,
  {
    columns: MenuColumn[];
    promos?: {
      eyebrow: string;
      title: string;
      detail: string;
      label: string;
      href: string;
      art: string;
    }[];
  }
> = {
  Platform: {
    columns: [
      {
        title: "PLATFORM",
        mark: "✣",
        items: [
          {
            label: "Platform overview",
            detail: "What is Typeform?",
            href: "#platform",
          },
          {
            label: "Typeform AI",
            detail: "Your AI know-pilot",
            href: "#intelligent-forms",
          },
          {
            label: "Typeform MCP",
            detail: "Use Typeform from your AI tools",
            href: "#integrations",
            badge: "NEW",
          },
          {
            label: "Growth Flow",
            detail: "Automated workflows for GTM teams",
            href: "#solutions",
            badge: "NEW",
          },
          {
            label: "Research Flow",
            detail: "AI-moderated research studies",
            href: "#research-flow",
            badge: "NEW",
          },
          {
            label: "Contacts & Automations",
            detail: "Automated workflows to grow your business",
            href: "#solutions",
          },
          {
            label: "Video engagement",
            detail: "Interactive video forms",
            href: "#intelligent-forms",
          },
          {
            label: "Analytics and reporting",
            detail: "Answers you can act on",
            href: "#stories",
          },
          {
            label: "Integrations",
            detail: "Connect all your apps",
            href: "#integrations",
          },
        ],
      },
      {
        title: "TOOLS",
        mark: "▧",
        items: [
          { label: "Form builder", href: "/workspace" },
          { label: "Survey maker", href: "/workspace" },
          { label: "Quiz maker", href: "/workspace" },
          { label: "Test maker", href: "/workspace" },
          { label: "Poll builder", href: "/workspace" },
          { label: "Application form builder", href: "/workspace" },
          { label: "Landing page builder", href: "/workspace" },
          { label: "NPS form builder", href: "/workspace" },
          { label: "Registration form builder", href: "/workspace" },
          { label: "Short form builder", href: "/workspace" },
        ],
      },
    ],
    promos: [
      {
        eyebrow: "TEMPLATES",
        title: "Free form, survey, and quiz templates",
        detail: "Start with a template and make it yours.",
        label: "Choose one",
        href: "/workspace",
        art: "template",
      },
      {
        eyebrow: "RESEARCH FLOW",
        title: "Run in-depth AI-moderated studies in hours",
        detail: "Learn more about Research Flow.",
        label: "Learn more",
        href: "#research-flow",
        art: "research",
      },
    ],
  },
  Solutions: {
    columns: [
      {
        title: "TEAMS",
        mark: "♧",
        items: [
          {
            label: "Marketing",
            detail: "For B2B and B2C marketing",
            href: "#solutions",
          },
          {
            label: "Product",
            detail: "For product, UX, and research",
            href: "#research-flow",
          },
          {
            label: "Human resources",
            detail: "For HR, ops, and talent",
            href: "#solutions",
          },
          {
            label: "Customer success",
            detail: "For CS and education",
            href: "#solutions",
          },
        ],
      },
      {
        title: "USE CASES",
        mark: "⌁",
        items: [
          { label: "Lead generation", href: "#solutions" },
          { label: "Employee onboarding", href: "#solutions" },
          { label: "Employee satisfaction", href: "#stories" },
          { label: "Employee engagement", href: "#stories" },
          { label: "Customer feedback", href: "#stories" },
        ],
        footer: { label: "View all use cases", href: "#stories" },
      },
      {
        title: "PLANS",
        mark: "✣",
        items: [
          { label: "Core", detail: "Plans for everyone", href: "#pricing" },
          {
            label: "Growth",
            detail: "Plans for GTM teams",
            href: "#pricing",
            badge: "NEW",
          },
          {
            label: "Research Flow",
            detail: "Plans for research teams",
            href: "#pricing",
            badge: "NEW",
          },
          {
            label: "Talent",
            detail: "Plans for HR and people teams",
            href: "#pricing",
          },
          {
            label: "Enterprise",
            detail: "Plans for larger orgs",
            href: "#pricing",
          },
        ],
      },
    ],
  },
  Resources: {
    columns: [
      {
        title: "SUPPORT",
        mark: "?",
        items: [
          {
            label: "Help center",
            detail: "Find quick answers",
            href: "#resources",
          },
          {
            label: "Community",
            detail: "Share and interact",
            href: "#resources",
          },
          {
            label: "Contact us",
            detail: "Speak to our team",
            href: "#pricing",
          },
        ],
      },
      {
        title: "COMPANY",
        mark: "▤",
        items: [
          { label: "Partners", detail: "Browse or join", href: "#resources" },
          { label: "Careers", detail: "Join our team", href: "#resources" },
          {
            label: "Webinars",
            detail: "Learn and get inspired",
            href: "#resources",
          },
          { label: "Why Typeform?", href: "#platform" },
        ],
      },
    ],
    promos: [
      {
        eyebrow: "BLOG",
        title: "Our guides, latest news, and more",
        detail: "Ideas and inspiration for better questions.",
        label: "Browse blog",
        href: "#stories",
        art: "blog",
      },
    ],
  },
};

function MenuLink({
  item,
  onNavigate,
}: {
  item: MenuItem;
  onNavigate: () => void;
}) {
  return (
    <Link href={item.href} className="marketing-menu-link" onClick={onNavigate}>
      <span>
        <b>
          {item.label}
          {item.badge && <i className="marketing-menu-badge">{item.badge}</i>}
        </b>
        {item.detail && <small>{item.detail}</small>}
      </span>
    </Link>
  );
}

export function LandingNavigation() {
  const [activeMenu, setActiveMenu] = useState<MenuName | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let current = true;
    api
      .currentUser()
      .then(() => {
        if (current) setSignedIn(true);
      })
      .catch(() => {
        if (current) setSignedIn(false);
      });
    return () => {
      current = false;
    };
  }, []);

  useEffect(() => {
    if (!activeMenu && !mobileOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !headerRef.current?.contains(event.target)
      ) {
        setActiveMenu(null);
        setMobileOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveMenu(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [activeMenu, mobileOpen]);

  const openMenu = (name: MenuName) => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setActiveMenu(name);
  };
  const scheduleClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setActiveMenu(null), 140);
  };
  const closeMenus = () => {
    setActiveMenu(null);
    setMobileOpen(false);
  };

  const activeContent = activeMenu ? menuContent[activeMenu] : null;

  return (
    <header
      className="marketing-header"
      ref={headerRef}
      onMouseLeave={scheduleClose}
    >
      <Link className="marketing-brand" href="/" aria-label="Typeform home">
        <span className="marketing-logo">
          <i />
          <i />
        </span>
        <span>Typeform</span>
      </Link>
      <nav className="marketing-links" aria-label="Main navigation">
        {(["Platform", "Solutions", "Resources"] as const).map((name) => (
          <button
            className={`marketing-nav-trigger${activeMenu === name ? " is-open" : ""}`}
            type="button"
            key={name}
            aria-expanded={activeMenu === name}
            aria-haspopup="true"
            aria-controls="marketing-mega-menu"
            onMouseEnter={() => openMenu(name)}
            onFocus={() => openMenu(name)}
            onClick={() => openMenu(name)}
          >
            {name}
            <span className="marketing-chevron">⌄</span>
          </button>
        ))}
        <Link href="#pricing" onClick={closeMenus}>
          Pricing
        </Link>
      </nav>
      <div className="marketing-account">
        {signedIn ? (
          <Link className="marketing-signup" href="/workspace">
            Open workspace
          </Link>
        ) : (
          <>
            <Link href="/login">Log in</Link>
            <Link className="sales-link" href="#pricing">
              Contact sales
            </Link>
            <Link className="marketing-signup" href="/signup">
              Sign up
            </Link>
          </>
        )}
      </div>
      <button
        className="marketing-mobile-toggle"
        type="button"
        aria-label={mobileOpen ? "Close menu" : "Open menu"}
        aria-expanded={mobileOpen}
        onClick={() => setMobileOpen(!mobileOpen)}
      >
        <span />
        <span />
      </button>

      {activeContent && activeMenu && (
        <div
          className="marketing-mega-menu"
          id="marketing-mega-menu"
          onMouseEnter={() => {
            if (closeTimer.current) clearTimeout(closeTimer.current);
          }}
          onMouseLeave={scheduleClose}
        >
          <div
            className={`marketing-menu-columns menu-${activeMenu.toLowerCase()}`}
          >
            {activeContent.columns.map((column) => (
              <section className="marketing-menu-column" key={column.title}>
                <h2>
                  <i>{column.mark}</i>
                  {column.title}
                </h2>
                <div className="marketing-menu-items">
                  {column.items.map((item) => (
                    <MenuLink
                      item={item}
                      onNavigate={closeMenus}
                      key={item.label}
                    />
                  ))}
                </div>
                {column.footer && (
                  <MenuLink
                    item={{
                      ...column.footer,
                      label: `${column.footer.label} →`,
                    }}
                    onNavigate={closeMenus}
                  />
                )}
              </section>
            ))}
            {activeContent.promos && (
              <aside className="marketing-menu-promos">
                {activeContent.promos.map((promo) => (
                  <Link
                    className="marketing-menu-promo"
                    href={promo.href}
                    onClick={closeMenus}
                    key={promo.eyebrow}
                  >
                    <span className="marketing-menu-promo-eyebrow">
                      ✧ &nbsp;{promo.eyebrow}
                    </span>
                    <span
                      className={`marketing-menu-art art-${promo.art}`}
                      aria-hidden="true"
                    >
                      <i />
                      <i />
                      <i />
                      <b>✦</b>
                    </span>
                    <b>{promo.title}</b>
                    <small>{promo.detail}</small>
                    <strong>
                      {promo.label} <span>→</span>
                    </strong>
                  </Link>
                ))}
              </aside>
            )}
          </div>
        </div>
      )}

      {mobileOpen && (
        <div className="marketing-mobile-menu">
          {(["Platform", "Solutions", "Resources"] as const).map((name) => (
            <section key={name}>
              <h2>{name}</h2>
              {menuContent[name].columns
                .flatMap((column) => column.items)
                .slice(0, 6)
                .map((item) => (
                  <MenuLink
                    item={item}
                    onNavigate={closeMenus}
                    key={`${name}-${item.label}`}
                  />
                ))}
            </section>
          ))}
          <Link href="#pricing" onClick={closeMenus}>
            Pricing
          </Link>
          {signedIn ? (
            <Link href="/workspace" onClick={closeMenus}>
              Open workspace
            </Link>
          ) : (
            <>
              <Link href="/login" onClick={closeMenus}>
                Log in
              </Link>
              <Link href="/signup" onClick={closeMenus}>
                Sign up
              </Link>
            </>
          )}
        </div>
      )}
    </header>
  );
}
