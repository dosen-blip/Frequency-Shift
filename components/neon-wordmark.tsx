"use client";

import { useEffect, useRef } from "react";
import { tried } from "@/components/laser-room/try";

// Trial (?try=page-wordmark, mirrored in public/static-pages.js): a sign's flicker drawing is fetched only as the sign
// nears the screen (and not for a copy hidden at this width), its cursor trail is moved by its own translate rather
// than by restyling the whole sign, and a flicker restarts without making the page lay itself out at once.
const lazySign = () => tried("page-wordmark");

type NeonWordmarkAssetProps = {
  className: string;
};

type InteractiveNeonAssetProps = {
  className?: string;
  deferIgnite?: boolean;
  src: string;
};

const WORDMARK_NEON_SRC = "/media/brand/frequency-shift-wordmark-neon.svg";

// A separate URL gives deferred copies their own SVG animation timeline, so
// they replay the ignite flicker instead of inheriting the hero's finished one.
function igniteNeon(lockup: HTMLElement) {
  lockup.querySelectorAll<HTMLImageElement>("img[data-neon-src]").forEach((image) => {
    image.src = `${image.dataset.neonSrc}?ignite`;
  });
}

function NeonWordmarkAsset({ className }: NeonWordmarkAssetProps) {
  return (
    <span className={className}>
      <img
        className="neon-wordmark__asset neon-wordmark__asset--desktop"
        src="/media/brand/frequency-shift-wordmark-neon.svg"
        alt=""
        loading="eager"
      />
      <img
        className="neon-wordmark__asset neon-wordmark__asset--mobile"
        src="/media/brand/frequency-shift-wordmark-neon-mobile.svg"
        alt=""
        loading="eager"
      />
    </span>
  );
}

function InteractiveNeonAsset({
  className,
  deferIgnite = false,
  src,
}: InteractiveNeonAssetProps) {
  const overlayRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const coarsePointer = window.matchMedia(
      "(hover: none), (pointer: coarse)",
    ).matches;

    if (reducedMotion || coarsePointer) return;

    const controller = new AbortController();

    const load = () => {
      if (lazySign() && !overlay.getClientRects().length) return;
      void fetch(src, { signal: controller.signal })
        .then((response) => {
          if (!response.ok) {
            throw new Error(`Unable to load interactive neon asset: ${src}`);
          }
          return response.text();
        })
        .then((markup) => {
          const document = new DOMParser().parseFromString(
            markup,
            "image/svg+xml",
          );
          const svg = document.documentElement;
          if (svg.tagName.toLowerCase() !== "svg") return;

          svg.classList.add("neon-wordmark__inline-svg");
          svg.setAttribute("aria-hidden", "true");
          overlay.replaceChildren(svg);
          overlay.dataset.interactiveReady = "true";
        })
        .catch((error: unknown) => {
          if (
            !(error instanceof DOMException && error.name === "AbortError")
          ) {
            overlay.dataset.interactiveReady = "false";
          }
        });
    };

    if (!lazySign() || !("IntersectionObserver" in window)) {
      load();
      return () => controller.abort();
    }
    const near = new IntersectionObserver((entries) => {
      if (!entries[0]?.isIntersecting) return;
      near.disconnect();
      load();
    }, { rootMargin: "300px 0px" });
    near.observe(overlay.closest(".neon-lockup") ?? overlay);
    return () => {
      near.disconnect();
      controller.abort();
    };
  }, [src]);

  return (
    <span
      className={`neon-wordmark__asset neon-wordmark__interactive-asset${className ? ` ${className}` : ""}`}
    >
      <img
        className="neon-wordmark__interactive-base"
        src={deferIgnite ? undefined : src}
        data-neon-src={deferIgnite ? src : undefined}
        alt=""
      />
      <span
        ref={overlayRef}
        className="neon-wordmark__flicker-overlay"
        aria-hidden="true"
      />
    </span>
  );
}

function NeonLogoAsset({
  className,
  interactive = false,
}: NeonWordmarkAssetProps & { interactive?: boolean }) {
  return (
    <span className={className}>
      {interactive ? (
        <InteractiveNeonAsset src="/media/brand/fs-icon-neon.svg" />
      ) : (
        <img
          className="neon-wordmark__asset"
          src="/media/brand/fs-icon-neon.svg"
          alt=""
          loading="lazy"
        />
      )}
    </span>
  );
}

function DeferredNeonLayer({ className }: NeonWordmarkAssetProps) {
  return (
    <span className={className}>
      <img className="neon-wordmark__asset" data-neon-src={WORDMARK_NEON_SRC} alt="" />
    </span>
  );
}

// The footer variant is the single-line wordmark only, and ignites when it
// scrolls into view rather than on page load.
export function NeonWordmark({ variant = "hero" }: { variant?: "hero" | "footer" }) {
  const lockupRef = useRef<HTMLDivElement>(null);
  const activeTimers = useRef<Set<number>>(new Set());
  const lastStrike = useRef(new WeakMap<SVGPathElement, number>());

  useEffect(() => {
    const lockup = lockupRef.current;
    if (!lockup || variant !== "footer") return;
    if (!("IntersectionObserver" in window)) {
      igniteNeon(lockup);
      return;
    }

    const igniteObserver = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      igniteObserver.disconnect();
      igniteNeon(lockup);
    }, { threshold: 0.4 });
    igniteObserver.observe(lockup);
    return () => igniteObserver.disconnect();
  }, [variant]);

  useEffect(() => {
    const lockup = lockupRef.current;
    if (!lockup) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const coarsePointer = window.matchMedia(
      "(hover: none), (pointer: coarse)",
    ).matches;

    if (reducedMotion) {
      lockup.classList.add("is-neon-settled");
      return;
    }

    if (coarsePointer) {
      const settleTimer = window.setTimeout(() => {
        lockup.classList.add("is-neon-settled");
      }, 2600);

      return () => window.clearTimeout(settleTimer);
    }

    // (the trial's trail styles; the static pages set this class themselves)
    if (lazySign()) document.documentElement.classList.add("try-page-wordmark");

    let frame = 0;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let lagX = 0;
    let lagY = 0;
    let trailFadeTimer = 0;
    const timers = activeTimers.current;

    const schedule = (callback: () => void, delay: number) => {
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        callback();
      }, delay);
      timers.add(timer);
    };

    const strike = (path: SVGPathElement, delay = 0) => {
      const now = performance.now();
      const previousStrike = lastStrike.current.get(path) ?? 0;
      if (now - previousStrike < 520) return;
      lastStrike.current.set(path, now + delay);

      const light = () => {
        path.classList.add("is-proximity-flicker");
        schedule(() => path.classList.remove("is-proximity-flicker"), 1380);
      };
      schedule(() => {
        const on = path.classList.contains("is-proximity-flicker");
        path.classList.remove("is-proximity-flicker");
        if (lazySign() && on) {
          // two frames later the browser has drawn it without, so putting it back starts the flicker again
          window.requestAnimationFrame(() => window.requestAnimationFrame(light));
          return;
        }
        if (!lazySign()) void path.getBoundingClientRect();
        light();
      }, delay);
    };

    const keepTrailVisible = () => {
      if (trailFadeTimer) {
        window.clearTimeout(trailFadeTimer);
        timers.delete(trailFadeTimer);
        trailFadeTimer = 0;
      }
      lockup.classList.add("is-cursor-near");
    };

    const fadeTrail = (delay = 520) => {
      if (trailFadeTimer) return;
      trailFadeTimer = window.setTimeout(() => {
        timers.delete(trailFadeTimer);
        trailFadeTimer = 0;
        lockup.classList.remove("is-cursor-near");
      }, delay);
      timers.add(trailFadeTimer);
    };

    const updateInteraction = () => {
      frame = 0;
      // (the home page's own lockup is hidden while the room's sign stands in for it: nothing to light)
      if (lockup.closest(".has-laser")) return;
      const lockupRect = lockup.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const influence =
        viewportWidth <= 760
          ? 112
          : Math.min(210, Math.max(154, lockupRect.width * 0.135));
      const horizontalReach = influence * 1.55;
      const verticalReach = influence * 1.4;
      const nearLockup =
        lastPointerX >= lockupRect.left - horizontalReach &&
        lastPointerX <= lockupRect.right + horizontalReach &&
        lastPointerY >= lockupRect.top - verticalReach &&
        lastPointerY <= lockupRect.bottom + verticalReach;

      if (!nearLockup) {
        fadeTrail();
        return;
      }

      lagX += (lastPointerX - lockupRect.left - lagX) * 0.38;
      lagY += (lastPointerY - lockupRect.top - lagY) * 0.38;
      const trail = lazySign() ? lockup.querySelector<HTMLElement>(".neon-wordmark__cursor-trail") : null;
      if (trail) trail.style.translate = `${lagX}px ${lagY}px`;
      else {
        lockup.style.setProperty("--neon-cursor-x", `${lagX}px`);
        lockup.style.setProperty("--neon-cursor-y", `${lagY}px`);
      }
      keepTrailVisible();

      const activeOverlays = Array.from(
        lockup.querySelectorAll<HTMLSpanElement>(
          ".neon-wordmark__layer--core .neon-wordmark__flicker-overlay",
        ),
      ).filter((overlay) => overlay.getClientRects().length > 0);

      const nearbyPaths = activeOverlays
        .flatMap((overlay) => {
          return Array.from(
            overlay.querySelectorAll<SVGPathElement>("path"),
          ).map((path) => {
            const pathRect = path.getBoundingClientRect();
            const dx = Math.max(
              pathRect.left - lastPointerX,
              0,
              lastPointerX - pathRect.right,
            );
            const dy = Math.max(
              pathRect.top - lastPointerY,
              0,
              lastPointerY - pathRect.bottom,
            );
            return { path, distance: Math.hypot(dx, dy) };
          });
        })
        .filter(({ distance }) => distance <= influence)
        .sort((a, b) => a.distance - b.distance)
        .slice(0, 6);

      nearbyPaths.forEach(({ path, distance }, index) => {
        const proximityDelay = Math.round(
          index * 78 + (distance / influence) * 46,
        );
        strike(path, proximityDelay);
      });
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType && event.pointerType !== "mouse") return;
      lastPointerX = event.clientX;
      lastPointerY = event.clientY;
      if (!frame) frame = window.requestAnimationFrame(updateInteraction);
    };

    const handlePointerLeave = () => {
      fadeTrail(380);
    };

    window.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });
    document.documentElement.addEventListener(
      "pointerleave",
      handlePointerLeave,
    );

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      document.documentElement.removeEventListener(
        "pointerleave",
        handlePointerLeave,
      );
      if (frame) window.cancelAnimationFrame(frame);
      timers.forEach(window.clearTimeout);
      timers.clear();
    };
  }, []);

  if (variant === "footer") {
    return (
      <div ref={lockupRef} className="neon-lockup neon-lockup--footer" aria-hidden="true">
        <span className="neon-wordmark__cursor-trail" />
        <div className="neon-wordmark">
          {/* the channel cut into the footer's concrete that the tubes sit in */}
          <img className="neon-wordmark__groove" src="/media/brand/frequency-shift-wordmark-groove.svg" alt="" />
          <DeferredNeonLayer className="neon-wordmark__layer neon-wordmark__layer--ambient" />
          <DeferredNeonLayer className="neon-wordmark__layer neon-wordmark__layer--bloom" />
          <span className="neon-wordmark__layer neon-wordmark__layer--core">
            <InteractiveNeonAsset src={WORDMARK_NEON_SRC} deferIgnite />
          </span>
          <span className="neon-wordmark__layer neon-wordmark__layer--face" />
        </div>
      </div>
    );
  }

  return (
    <div ref={lockupRef} className="neon-lockup" aria-hidden="true">
      <span
        className="neon-wordmark__cursor-trail"
      />
      <div className="neon-logo">
        <NeonLogoAsset className="neon-wordmark__layer neon-wordmark__layer--ambient" />
        <NeonLogoAsset className="neon-wordmark__layer neon-wordmark__layer--bloom" />
        <NeonLogoAsset
          className="neon-wordmark__layer neon-wordmark__layer--core"
          interactive
        />
      </div>
      <div className="neon-wordmark">
        <NeonWordmarkAsset className="neon-wordmark__layer neon-wordmark__layer--ambient" />
        <NeonWordmarkAsset className="neon-wordmark__layer neon-wordmark__layer--bloom" />
        <span
          className="neon-wordmark__layer neon-wordmark__layer--core"
        >
          <InteractiveNeonAsset
            className="neon-wordmark__asset--desktop"
            src="/media/brand/frequency-shift-wordmark-neon.svg"
          />
          <InteractiveNeonAsset
            className="neon-wordmark__asset--mobile"
            src="/media/brand/frequency-shift-wordmark-neon-mobile.svg"
          />
        </span>
        <span className="neon-wordmark__layer neon-wordmark__layer--face" />
      </div>
    </div>
  );
}
