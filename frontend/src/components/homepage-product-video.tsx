"use client";

import { useEffect, useRef } from "react";

export function HomepageProductVideo() {
  const sectionRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const sticky = stickyRef.current;
    const stage = stageRef.current;
    const story = section?.nextElementSibling as HTMLElement | null;
    if (!section || !sticky || !stage) return;

    let frame = 0;
    const updateProgress = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const headerHeight = document.querySelector(".marketing-header")?.getBoundingClientRect().height ?? 64;
        const travel = Math.max(1, section.offsetHeight - sticky.offsetHeight);
        const progress = Math.max(0, Math.min(1, (headerHeight - section.getBoundingClientRect().top) / travel));

        const reveal = progress <= 0.5
          ? 0
          : progress <= 0.75
            ? ((progress - 0.5) / 0.25) * 0.72
            : 0.72 + ((progress - 0.75) / 0.25) * 0.28;

        const boundedReveal = Math.max(0, Math.min(1, reveal));
        const revealHeight = sticky.offsetHeight * boundedReveal;
        const curve = Math.min(sticky.offsetHeight * 0.07, revealHeight * 0.42);
        const curvePoints = Array.from({ length: 41 }, (_, index) => {
          const x = index * 2.5;
          const unit = x / 100;
          const y = curve * 4 * unit * (1 - unit);
          return `${x}% ${y.toFixed(2)}px`;
        }).join(",");
        // Bring the next section into view during the white wipe, not after it.
        const storyRiseProgress = Math.max(0, Math.min(1, (progress - 0.5) / 0.25));

        section.style.setProperty("--video-rise", `${progress * stage.offsetHeight * 1.15}px`);
        section.style.setProperty("--white-reveal", `${boundedReveal * 100}%`);
        section.style.setProperty("--white-curve-points", curvePoints);
        section.style.setProperty("--edge-glow-opacity", `${Math.max(0.2, 0.88 - boundedReveal * 0.58)}`);
        story?.style.setProperty("--story-rise", `${storyRiseProgress * sticky.offsetHeight * 0.5}px`);
      });
    };

    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
    };
  }, []);

  return (
    <section className="motion-sequence" aria-label="Typeform product video" ref={sectionRef}>
      <div className="motion-sticky" ref={stickyRef}>
        <div className="motion-video-stage" ref={stageRef}>
          <iframe
            className="motion-showcase-video"
            src="https://fast.wistia.net/embed/iframe/t7cmlcvvv1?autoPlay=true&amp;muted=true&amp;silentAutoPlay=true&amp;endVideoBehavior=loop&amp;controlsVisibleOnLoad=false&amp;playButton=true&amp;playbar=false&amp;seo=false&amp;videoFoam=true"
            title="Typeform interactive form showcase"
            allow="autoplay; fullscreen"
            loading="eager"
          />
        </div>
      </div>
    </section>
  );
}
