"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export type CustomerStory = {
  brand: string;
  category: string;
  title: string;
  metric: string;
  detail: string;
};

const storyPages = 3;

export function LandingCustomerStories({
  stories,
}: {
  stories: CustomerStory[];
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [activePage, setActivePage] = useState(0);

  useEffect(() => {
    const section = sectionRef.current;
    const pin = pinRef.current;
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!section || !pin || !viewport || !track) return;

    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const headerHeight =
          document.querySelector(".marketing-header")?.getBoundingClientRect()
            .height ?? 64;
        const travel = Math.max(0, track.scrollWidth - viewport.clientWidth);
        const pinHeight = Math.max(1, window.innerHeight - headerHeight);
        const sectionHeight = pinHeight + travel;

        section.style.setProperty(
          "--customer-header-height",
          `${headerHeight}px`,
        );
        if (Math.abs(section.offsetHeight - sectionHeight) > 1) {
          section.style.height = `${sectionHeight}px`;
        }

        const progress =
          travel === 0
            ? 0
            : Math.max(
                0,
                Math.min(
                  1,
                  (headerHeight - section.getBoundingClientRect().top) / travel,
                ),
              );
        track.style.transform = `translate3d(${-travel * progress}px, 0, 0)`;
        const nextPage = Math.round(progress * (storyPages - 1));
        setActivePage((current) => (current === nextPage ? current : nextPage));
      });
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const observer = new ResizeObserver(update);
    observer.observe(viewport);
    observer.observe(track);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      observer.disconnect();
    };
  }, []);

  const goToPage = (page: number) => {
    const section = sectionRef.current;
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!section || !viewport || !track) return;

    const headerHeight =
      document.querySelector(".marketing-header")?.getBoundingClientRect()
        .height ?? 64;
    const travel = Math.max(0, track.scrollWidth - viewport.clientWidth);
    const target =
      window.scrollY +
      section.getBoundingClientRect().top -
      headerHeight +
      travel * (page / (storyPages - 1));
    window.scrollTo({ top: target, behavior: "smooth" });
  };

  return (
    <section className="customer-stories" id="stories" ref={sectionRef}>
      <div className="customer-stories-pin" ref={pinRef}>
        <div className="customer-logos">
          <span>Join 150,000+ businesses driving revenue with Typeform</span>
          <b>◢ Webflow</b>
          <b>_zapier</b>
          <b>BARRY&apos;S</b>
          <b>HubSpot</b>
          <b>HERMÈS</b>
        </div>
        <div className="customer-stories-heading">
          <span className="story-eyebrow">CUSTOMER STORIES</span>
          <h2>
            Better questions.
            <br />
            Better outcomes.
          </h2>
        </div>
        <div className="customer-story-viewport" ref={viewportRef}>
          <div className="customer-story-track" ref={trackRef}>
            {stories.map((story) => (
              <article className="customer-story-card" key={story.brand}>
                <div className="customer-story-art">
                  <span>{story.brand}</span>
                  <i />
                  <b>{story.metric}</b>
                </div>
                <small>{story.category}</small>
                <h3>{story.title}</h3>
                <div className="customer-story-result">
                  <b>{story.metric}</b>
                  <span>{story.detail}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
        <div className="customer-stories-more">
          <Link href="#stories">
            Read all customer stories <span>→</span>
          </Link>
          <div aria-label={`Story page ${activePage + 1} of ${storyPages}`}>
            {Array.from({ length: storyPages }, (_, page) => (
              <button
                className={activePage === page ? "active" : ""}
                type="button"
                key={page}
                aria-label={`Show customer stories page ${page + 1}`}
                aria-pressed={activePage === page}
                onClick={() => goToPage(page)}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
