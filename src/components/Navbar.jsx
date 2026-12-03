import { useState } from "react";
import "./Navbar.css";

const NAV_LINKS = [
  { label: "Home", href: "#home" },
  { label: "Features", href: "#features" },
  { label: "Dashboard", href: "#dashboard" },
  { label: "Pricing", href: "#pricing" },
  { label: "Contact", href: "#contact" },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeLink, setActiveLink] = useState("Home");

  const handleLinkClick = (label) => {
    setActiveLink(label);
    setMenuOpen(false);
  };

  return (
    <header className="navbar-wrapper">
      <nav className="navbar" aria-label="Main navigation">
        {/* Brand Logo */}
        <a
          href="#home"
          className="navbar-brand"
          onClick={() => handleLinkClick("Home")}
        >
          <span className="brand-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2L2 7l10 5 10-5-10-5z" />
              <path d="M2 17l10 5 10-5" />
              <path d="M2 12l10 5 10-5" />
            </svg>
          </span>
          <span className="brand-text">Tracker<span className="brand-dot">.</span></span>
        </a>

        {/* Desktop Links */}
        <ul className="navbar-links">
          {NAV_LINKS.map((item) => (
            <li key={item.label}>
              <a
                href={item.href}
                className={`nav-link ${activeLink === item.label ? "active" : ""}`}
                onClick={() => handleLinkClick(item.label)}
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>

        {/* Right Action Buttons */}
        <div className="navbar-actions">
          <a href="#login" className="btn-ghost">Sign In</a>
          <a href="#get-started" className="btn-primary">Get Started</a>

          {/* Mobile Hamburger Button */}
          <button
            type="button"
            className="hamburger-btn"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            ) : (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            )}
          </button>
        </div>
      </nav>

      {/* Mobile Dropdown Menu */}
      <div className={`mobile-menu ${menuOpen ? "open" : ""}`}>
        <ul className="mobile-links">
          {NAV_LINKS.map((item) => (
            <li key={item.label}>
              <a
                href={item.href}
                className={`mobile-link ${activeLink === item.label ? "active" : ""}`}
                onClick={() => handleLinkClick(item.label)}
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="mobile-actions">
          <a href="#login" className="btn-ghost" onClick={() => setMenuOpen(false)}>
            Sign In
          </a>
          <a href="#get-started" className="btn-primary" onClick={() => setMenuOpen(false)}>
            Get Started
          </a>
        </div>
      </div>
    </header>
  );
}