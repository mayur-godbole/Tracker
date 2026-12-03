import { useEffect, useRef, useState } from "react";
import "./Navbar.css";

const DROPDOWN_MENUS = {
  product: {
    items: [
      {
        id: "canvas",
        title: "Tracker Canvas",
        desc: "Build your ideal workflow and resolve tracking bottlenecks faster with Tracker Canvas.",
        previewTitle: "Introducing Canvas",
        previewDesc: "Design visual pipelines, connect branches, and ship states in seconds.",
        previewAccent: "linear-gradient(155deg, #2b86d6 0%, #5e8eb8 55%, rgba(255, 255, 255, 0.2) 100%)",
        lines: [78, 56, 90, 44],
      },
      {
        id: "insights",
        title: "Smart Insights",
        desc: "Our insights engine finds patterns and suggests workflow improvements based on your metrics.",
        previewTitle: "Introducing Insights",
        previewDesc: "Detect patterns. Explain outcomes. Improve performance with reasoning-driven insights.",
        previewAccent: "linear-gradient(155deg, #0b7dda 0%, #3b7ea8 58%, rgba(186, 210, 232, 0.25) 100%)",
        lines: [86, 68, 74, 52],
      },
      {
        id: "telemetry",
        title: "Live Telemetry",
        desc: "Create ultra-responsive monitors that track deployments, branches, and latency smoothly.",
        previewTitle: "Real-Time Telemetry",
        previewDesc: "Monitor every commit, build, and runtime pulse with sub-second clarity.",
        previewAccent: "linear-gradient(155deg, #3b6fb6 0%, #6f7eb8 55%, rgba(255, 255, 255, 0.2) 100%)",
        lines: [64, 92, 58, 80],
      },
    ],
  },
  company: {
    items: [
      {
        id: "about",
        title: "About",
        desc: "Learn about our mission to make engineering tracking calm, fast, and human-friendly.",
        previewTitle: "Built for Flow",
        previewDesc: "Crafting calm developer interfaces that eliminate noise and surface what matters.",
        previewAccent: "linear-gradient(155deg, #2d6f9e 0%, #5c849f 55%, rgba(255, 255, 255, 0.2) 100%)",
        lines: [72, 84, 50, 66],
      },
      {
        id: "blog",
        title: "Blog",
        desc: "Stories on product craft, distributed workflows, and smooth UI engineering.",
        previewTitle: "Engineering Journal",
        previewDesc: "Deep dives from our product and design teams on motion, clarity, and speed.",
        previewAccent: "linear-gradient(155deg, #4372a8 0%, #7d86a8 58%, rgba(255, 255, 255, 0.2) 100%)",
        lines: [88, 60, 76, 48],
      },
      {
        id: "careers",
        title: "Careers",
        badge: "(We're hiring!)",
        desc: "Join a small, high-ownership team shaping the next generation of developer tools.",
        previewTitle: "Join Tracker",
        previewDesc: "Open roles across frontend motion, distributed systems, and product design.",
        previewAccent: "linear-gradient(155deg, #1f7ab8 0%, #597c9c 58%, rgba(255, 255, 255, 0.22) 100%)",
        lines: [70, 82, 62, 74],
      },
    ],
  },
};

export default function Navbar({ onAction }) {
  const [openMenu, setOpenMenu] = useState(null);
  const [hoveredItemId, setHoveredItemId] = useState("canvas");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const navRef = useRef(null);
  const closeTimerRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    };
    const onClickOutside = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, []);

  const handleOpenMenu = (menuKey) => {
    clearTimeout(closeTimerRef.current);
    setOpenMenu(menuKey);
    const firstItem = DROPDOWN_MENUS[menuKey]?.items?.[0];
    if (firstItem) {
      setHoveredItemId(firstItem.id);
    }
  };

  const handleDelayedClose = () => {
    closeTimerRef.current = setTimeout(() => {
      setOpenMenu(null);
    }, 170);
  };

  const activeDropdown = openMenu ? DROPDOWN_MENUS[openMenu] : null;
  const activePreview =
    activeDropdown?.items.find((item) => item.id === hoveredItemId) ||
    activeDropdown?.items[0] ||
    null;

  return (
    <header className={`giga-header ${scrolled ? "is-scrolled" : ""}`} ref={navRef}>
      <div
        className="giga-nav-container"
        onMouseLeave={handleDelayedClose}
      >
        <div className="giga-nav-row">
          {/* Brand Logo */}
          <a
            href="#home"
            className="giga-brand"
            onClick={() => {
              setOpenMenu(null);
              setMobileOpen(false);
            }}
          >
            <span className="giga-brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.6" strokeOpacity="0.85" />
                <path
                  d="M4.5 10.5C8 8.2 15.5 8.2 19.5 11.2M4.5 14C8.5 12 15.2 12 19.5 14.5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span className="giga-brand-name">Tracker</span>
          </a>

          {/* Desktop Navigation Triggers */}
          <nav className="giga-desktop-nav" aria-label="Main navigation">
            <button
              type="button"
              className={`giga-nav-link ${openMenu === "product" ? "is-open" : ""}`}
              aria-expanded={openMenu === "product"}
              onMouseEnter={() => handleOpenMenu("product")}
              onClick={() =>
                openMenu === "product" ? setOpenMenu(null) : handleOpenMenu("product")
              }
            >
              <span>Product</span>
              <svg
                className={`giga-chevron ${openMenu === "product" ? "rotated" : ""}`}
                width="12"
                height="12"
                viewBox="0 0 12 12"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3 4.5L6 7.5L9 4.5"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            <button
              type="button"
              className={`giga-nav-link ${openMenu === "company" ? "is-open" : ""}`}
              aria-expanded={openMenu === "company"}
              onMouseEnter={() => handleOpenMenu("company")}
              onClick={() =>
                openMenu === "company" ? setOpenMenu(null) : handleOpenMenu("company")
              }
            >
              <span>Company</span>
              <svg
                className={`giga-chevron ${openMenu === "company" ? "rotated" : ""}`}
                width="12"
                height="12"
                viewBox="0 0 12 12"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3 4.5L6 7.5L9 4.5"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            <a
              href="#pricing"
              className="giga-nav-link"
              onMouseEnter={() => setOpenMenu(null)}
              onClick={(e) => {
                e.preventDefault();
                setOpenMenu(null);
                onAction?.("Viewing Tracker Pricing");
              }}
            >
              <span>Pricing</span>
            </a>
          </nav>

          {/* Right CTA Buttons */}
          <div className="giga-nav-actions">
            <a
              href="#signin"
              className="giga-signin-link"
              onClick={(e) => {
                e.preventDefault();
                onAction?.("Opening Sign in");
              }}
            >
              Sign in
            </a>
            <button
              type="button"
              className="giga-pill-cta"
              onClick={() => onAction?.("Opening Talk to us")}
            >
              Talk to us
            </button>

            {/* Mobile Hamburger / Close */}
            <button
              type="button"
              className="giga-mobile-btn"
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              onClick={() => setMobileOpen((prev) => !prev)}
            >
              {mobileOpen ? (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
                  <line x1="4" y1="7" x2="20" y2="7" />
                  <line x1="4" y1="12" x2="20" y2="12" />
                  <line x1="4" y1="17" x2="20" y2="17" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Silky Frosted 2-Column Mega Dropdown */}
        <div
          className={`giga-mega-panel ${openMenu ? "open" : ""}`}
          role="menu"
          onMouseEnter={() => clearTimeout(closeTimerRef.current)}
        >
          {activeDropdown && (
            <div className="giga-mega-grid">
              {/* Left Column: Hoverable Item List */}
              <div className="giga-mega-list">
                {activeDropdown.items.map((item, idx) => {
                  const isActive = activePreview?.id === item.id;
                  return (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      className={`giga-mega-item ${isActive ? "is-active" : ""}`}
                      style={{ "--stagger": `${idx * 45}ms` }}
                      onMouseEnter={() => setHoveredItemId(item.id)}
                      onClick={(e) => {
                        e.preventDefault();
                        setOpenMenu(null);
                        onAction?.(`Selected ${item.title}`);
                      }}
                    >
                      <div className="mega-item-title-row">
                        <span className="mega-item-title">{item.title}</span>
                        {item.badge ? (
                          <span className="mega-hiring-badge">{item.badge}</span>
                        ) : (
                          <span className="mega-item-arrow" aria-hidden="true">
                            ›
                          </span>
                        )}
                      </div>
                      <p className="mega-item-desc">{item.desc}</p>
                    </a>
                  );
                })}
              </div>

              {/* Right Column: Live Luminous Preview Card */}
              {activePreview && (
                <div
                  key={activePreview.id}
                  className="giga-mega-preview"
                  style={{ background: activePreview.previewAccent }}
                >
                  <div className="preview-skeleton-card" aria-hidden="true">
                    <div className="skel-header-bar" />
                    <div className="skel-lines">
                      {activePreview.lines.map((w, i) => (
                        <div key={i} className="skel-line-row">
                          <span className="skel-dot" />
                          <span className="skel-bar" style={{ width: `${w}%` }} />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="preview-caption">
                    <strong>{activePreview.previewTitle}</strong>
                    <p>{activePreview.previewDesc}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Sleek Black Mobile Drawer (matching reference right panel) */}
      <div className={`giga-mobile-drawer ${mobileOpen ? "open" : ""}`}>
        <div className="giga-mobile-top">
          <span className="giga-brand">
            <span className="giga-brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.6" />
                <path
                  d="M4.5 10.5C8 8.2 15.5 8.2 19.5 11.2M4.5 14C8.5 12 15.2 12 19.5 14.5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span className="giga-brand-name">Tracker</span>
          </span>
          <button
            type="button"
            className="giga-mobile-close"
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
          >
            ✕
          </button>
        </div>

        <div className="giga-mobile-body">
          <div className="mobile-group">
            <span className="mobile-group-label">PRODUCT</span>
            {DROPDOWN_MENUS.product.items.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="mobile-group-link"
                onClick={(e) => {
                  e.preventDefault();
                  setMobileOpen(false);
                  onAction?.(`Selected ${item.title}`);
                }}
              >
                {item.title}
              </a>
            ))}
          </div>

          <div className="mobile-group">
            <span className="mobile-group-label">COMPANY</span>
            {DROPDOWN_MENUS.company.items.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="mobile-group-link"
                onClick={(e) => {
                  e.preventDefault();
                  setMobileOpen(false);
                  onAction?.(`Selected ${item.title}`);
                }}
              >
                <span>{item.title}</span>
                {item.badge && <span className="mega-hiring-badge">{item.badge}</span>}
              </a>
            ))}
          </div>
        </div>

        <div className="giga-mobile-footer">
          <a
            href="#signin"
            className="mobile-signin-link"
            onClick={(e) => {
              e.preventDefault();
              setMobileOpen(false);
              onAction?.("Opening Sign in");
            }}
          >
            Sign in
          </a>
          <button
            type="button"
            className="giga-pill-cta mobile-cta-pill"
            onClick={() => {
              setMobileOpen(false);
              onAction?.("Opening Talk to us");
            }}
          >
            Talk to us
          </button>
        </div>
      </div>
    </header>
  );
}
