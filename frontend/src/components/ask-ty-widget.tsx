"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "./icon";

export function AskTyWidget() {
  const [open, setOpen] = useState(false);

  return (
    <div className="askty-widget">
      {open && (
        <section
          className="askty-panel"
          role="dialog"
          aria-label="Ask Ty assistant"
        >
          <header>
            <span className="askty-mark">
              <i />
              <i />
            </span>
            <span>
              <b>Ask Ty</b>
              <small>Your Typeform guide</small>
            </span>
            <button onClick={() => setOpen(false)} aria-label="Close Ask Ty">
              <Icon name="close" size={17} />
            </button>
          </header>
          <div className="askty-conversation">
            <span className="askty-spark">✦</span>
            <div>
              <b>Hi, I&apos;m Ty.</b>
              <p>What would you like to make today?</p>
            </div>
          </div>
          <Link
            className="askty-action"
            href="/signup"
            onClick={() => setOpen(false)}
          >
            Create a form with AI <Icon name="arrow" size={15} />
          </Link>
          <a
            className="askty-secondary"
            href="#solutions"
            onClick={() => setOpen(false)}
          >
            Explore automated follow-ups <span>→</span>
          </a>
          <small className="askty-footnote">
            Start for free. No credit card needed.
          </small>
        </section>
      )}
      <button
        className="askty-launch"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="askty-launch-mark">
          <i />
          <i />
        </span>
        {open ? "Close" : "Ask Ty"}
      </button>
    </div>
  );
}
