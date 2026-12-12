"use client";

import { useEffect } from "react";

const revealSelector = [
  ".story-copy",
  ".story-demo",
  ".marketing-features article",
  ".growth-heading",
  ".growth-visual",
  ".growth-copy",
  ".growth-features article",
  ".research-copy",
  ".research-art",
  ".research-features article",
  ".customer-logos",
  ".customer-stories-heading",
  ".customer-story-card",
  ".customer-stories-more",
  ".integrations-showcase",
  ".marketing-bottom > *",
].join(",");

export function LandingScrollEffects() {
  useEffect(() => {
    const page = document.querySelector<HTMLElement>(".marketing-page");
    if (!page) return;

    const targets = Array.from(
      page.querySelectorAll<HTMLElement>(revealSelector),
    );
    if (!("IntersectionObserver" in window)) return;

    page.classList.add("has-scroll-effects");
    targets.forEach((target) => target.classList.add("scroll-reveal"));

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -9% 0px", threshold: 0.08 },
    );

    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, []);

  return null;
}
