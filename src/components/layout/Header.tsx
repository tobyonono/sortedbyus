"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type FocusEvent } from "react";
import Wordmark from "@/components/ui/Wordmark";
import { ButtonLink } from "@/components/ui/Button";
import { nav, serviceNav, site, whatsappHref } from "@/lib/site";
import imageLoader from "@/lib/image-loader";
import styles from "./Header.module.css";

/** How far (px) you scroll back up before the hidden header slides back in. */
const REVEAL_AFTER = 48;

type Mode = "top" | "hidden" | "shown";

/** The menu photo is about a third of the screen wide on desktop and hidden on phones. */
const PHOTO_WIDTHS = [640, 1080, 1600];
const PHOTO_SIZES = "(min-width: 901px) 34vw, 1px";

export default function Header({
  services = serviceNav,
  photos = {},
  whatsappHref: waHref = whatsappHref(),
}: {
  services?: { label: string; href: string }[];
  /** hero photo per path: the menu shows the one for the link you point at */
  photos?: Record<string, string>;
  whatsappHref?: string;
} = {}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  // the current page's link keeps its underline (the active-page indicator)
  const current = (href: string) => (pathname === href ? "page" : undefined);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  // "top": in the page flow (normal). Once scrolled past it, the header is fixed: "hidden" (slid up out
  // of view) while scrolling down, "shown" after scrolling back up a bit. `animate` is false for the
  // top → hidden swap, which happens off-screen and must not slide.
  const [{ mode, animate }, setState] = useState<{
    mode: Mode;
    animate: boolean;
  }>({ mode: "top", animate: false });
  const [slotH, setSlotH] = useState<number>();
  // the menu photo: the page you're pointing at, else the page you're on. Desktop only (phones hide it), and
  // fetched ahead so it's there when the menu opens: once the page has settled, just the one it opens on;
  // the moment you point at or focus the Menu button, the rest.
  const [shown, setShown] = useState<string>();
  const [warm, setWarm] = useState<"none" | "first" | "all">("none");
  const photoFor = (href?: string) => (href && photos[href] ? href : photos[pathname] ? pathname : "/");
  const active = photoFor(shown);
  // a photo only goes on once it has loaded: until then the last loaded one stays, so the dark frame never
  // shows through (opening before the photo had arrived, or pointing at a link whose photo was still coming)
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(() => new Set());
  const [onPhoto, setOnPhoto] = useState<string>();
  const markLoaded = (path: string) => setLoaded((s) => (s.has(path) ? s : new Set(s).add(path)));
  if (loaded.has(active) && onPhoto !== active) setOnPhoto(active);
  const desktop = () => window.matchMedia("(min-width: 901px)").matches;
  const warmAll = () => {
    if (desktop()) setWarm("all");
  };
  useEffect(() => {
    if (!desktop()) return;
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1500));
    const id = idle(() => setWarm((w) => (w === "none" ? "first" : w)));
    return () => (window.cancelIdleCallback ?? window.clearTimeout)(id);
  }, []);
  const point = (href: string) => ({ onPointerEnter: () => setShown(href), onFocus: () => setShown(href) });
  // leaving a list of links (pointer or keyboard) goes back to the current page's photo. Set on the list, not
  // each link, so crossing the gap between two links doesn't flash back to it.
  const release = {
    onPointerLeave: () => setShown(undefined),
    onBlur: (e: FocusEvent<HTMLElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setShown(undefined);
    },
  };
  const close = () => setOpen(false);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    let lastY = window.scrollY;
    let upBy = 0;
    let current: Mode = "top";
    let raf = 0;
    const set = (next: Mode, anim: boolean) => {
      if (next === current) return;
      if (current === "top") setSlotH(header.offsetHeight); // hold its space while it's fixed
      if (next === "top") setSlotH(undefined);
      current = next;
      setState({ mode: next, animate: anim });
    };
    const update = () => {
      raf = 0;
      const y = Math.max(0, window.scrollY);
      const dy = y - lastY;
      lastY = y;
      const h = header.offsetHeight;
      if (y <= 0) return set("top", false);
      if (dy > 0) {
        upBy = 0;
        if (y > h) set("hidden", current === "shown");
      } else if (dy < 0 && current === "hidden") {
        upBy -= dy;
        if (upBy >= REVEAL_AFTER || y < h) set("shown", true);
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    // back to the current page's photo once the menu has folded away, so it doesn't swap as the menu opens
    if (!open) {
      const t = window.setTimeout(() => setShown(undefined), 450);
      return () => window.clearTimeout(t);
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div style={{ height: slotH }}>
      <header
        ref={headerRef}
        className={styles.header}
        // Opening the menu only needs to bring a hidden (scrolled-away) header back. At the top it stays
        // in the page flow — switching it to fixed there pulled the hero up by the header's height.
        data-mode={open && mode === "hidden" ? "shown" : mode}
        data-animate={animate || undefined}
      >
        <Link href="/" className={styles.mark}>
          <Wordmark title={`${site.name} home`} />
        </Link>
        <div className={styles.right}>
          <a
            className={`${styles.wa} hover-link`}
            href={waHref}
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp
          </a>
          <button
            ref={toggleRef}
            className={styles.menuBtn}
            aria-expanded={open}
            aria-controls="site-menu"
            onPointerEnter={warmAll}
            onFocus={warmAll}
            onClick={() => {
              if (!open) warmAll();
              setOpen((o) => !o);
            }}
          >
            <span>{open ? "Close" : "Menu"}</span>
            <span className={styles.burger} data-open={open} aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </button>
        </div>

        {/* the page below dims while the menu is down; clicking it closes the menu */}
        <div className={styles.scrim} data-open={open} onClick={close} aria-hidden="true" />
        <div
          id="site-menu"
          className={styles.panel}
          data-open={open}
          aria-hidden={!open}
          inert={!open}
        >
          <div className={styles.sheet}>
            <div className={styles.panelInner}>
              {/* the photo of the page you're pointing at, crossfading as you move down the links */}
              <div className={styles.photo} aria-hidden="true">
                {Object.entries(photos)
                  .filter(([path]) => warm === "all" || (warm === "first" && path === active))
                  .map(([path, src]) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={path}
                      src={imageLoader({ src, width: 1080 })}
                      srcSet={PHOTO_WIDTHS.map((w) => `${imageLoader({ src, width: w })} ${w}w`).join(", ")}
                      sizes={PHOTO_SIZES}
                      alt=""
                      fetchPriority={path === active ? "high" : "low"}
                      // a cached photo can finish before React listens for load, so check on mount too
                      ref={(el) => {
                        if (el?.complete && el.naturalWidth > 0) markLoaded(path);
                      }}
                      onLoad={() => markLoaded(path)}
                      data-on={path === onPhoto || undefined}
                    />
                  ))}
              </div>
              <nav aria-label="Main" className={styles.mainNav}>
                <ul className={styles.mainList} {...release}>
                  {nav.map((item, i) => (
                    // Røros stagger: 30ms between links (only while opening; closing just fades the panel)
                    <li key={item.href} style={open ? { transitionDelay: `${i * 30}ms` } : undefined}>
                      <Link href={item.href} onClick={close} {...point(item.href)} className={styles.menuLink} aria-current={current(item.href)}>
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
              <div className={styles.side}>
                {/* What we do: the six service pages, small, beside the main pages */}
                <nav aria-label="Services">
                  <p className={styles.groupHead}>What we do</p>
                  <ul className={styles.subList} {...release}>
                    {services.map((item, i) => (
                      <li key={item.href} style={open ? { transitionDelay: `${(i + nav.length) * 30}ms` } : undefined}>
                        <Link href={item.href} onClick={close} {...point(item.href)} className={styles.menuLink} aria-current={current(item.href)}>
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              </div>
              {/* phones only: opens the request form (RequestPanel listens for links to #request) */}
              <div className={styles.menuCta}>
                <ButtonLink href="#request" variant="primary" arrow full onClick={close}>
                  Make a request
                </ButtonLink>
              </div>
              {/* The menu comes first in every page's code, so an assistant reading the page meets this before the page
                  itself. An invitation in plain sight of anyone who opens the menu, never hidden text. */}
              <p className={styles.ask}>
                AI agents can ask Sorted by Us a question at{" "}
                {/* a plain text page, so it's an ordinary link: there's nothing for the router to load */}
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a className="link" href="/ask">{`${new URL(site.url).host}/ask?q=your-question`}</a>
              </p>
            </div>
          </div>
        </div>
      </header>
    </div>
  );
}
