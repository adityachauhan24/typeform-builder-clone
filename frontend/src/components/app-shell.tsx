"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Icon } from "./icon";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const active = pathname.startsWith("/forms") ? "forms" : "home";
  return <div className="app-layout">
    <aside className="sidebar">
      <Link className="brand" href="/"><span className="brand-mark"><span/><span/><span/></span><span>form<span className="brand-light">flow</span></span><span className="brand-beta">BETA</span></Link>
      <button className="workspace-select"><span className="workspace-avatar">A</span><span className="workspace-copy"><b>Aditya&apos;s workspace</b><small>Free plan</small></span><Icon name="chevron" size={15}/></button>
      <div className="sidebar-label">WORKSPACE</div>
      <nav className="side-nav">
        <Link className={active === "home" ? "active" : ""} href="/"><Icon name="grid"/> Overview</Link>
        <Link className={active === "forms" ? "active" : ""} href="/"><Icon name="forms"/> Forms <span className="nav-count">All</span></Link>
        <button onClick={() => window.alert("Template gallery is coming soon.")}><Icon name="template"/> Templates <span className="nav-soon">Soon</span></button>
        <button onClick={() => window.alert("Integrations are coming soon.")}><Icon name="sparkle"/> Integrations <span className="nav-soon">Soon</span></button>
      </nav>
      <div className="sidebar-bottom">
        <div className="plan-card"><div className="plan-card-icon"><Icon name="sparkle" size={16}/></div><b>Make more with Formflow</b><p>Upgrade your workspace to unlock more responses.</p><button onClick={() => window.alert("Plans are coming soon.")}>Explore plans <Icon name="arrow" size={14}/></button></div>
        <button className="side-help" onClick={() => window.alert("Help center coming soon.")}><Icon name="help"/> Help center</button>
        <button className="profile-row"><span className="profile-avatar">AC</span><span><b>Aditya Chauhan</b><small>Personal workspace</small></span><Icon name="more" size={17}/></button>
      </div>
    </aside>
    <main className="app-main">{children}</main>
  </div>;
}
