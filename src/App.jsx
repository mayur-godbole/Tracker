import { useRef, useState } from "react";
import Navbar from "./components/Navbar";
import "./App.css";

const PARTNER_LOGOS = [
  "capital.com",
  "DOORDASH",
  "afriex",
  "POSTMAN",
  "Rio",
  "vercel",
  "LINEAR",
  "stripe",
];

export default function App() {
  const [toast, setToast] = useState("");
  const toastTimerRef = useRef(null);

  const showToast = (message) => {
    setToast(message);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(""), 2600);
  };

  return (
    <div className="giga-page">
      <Navbar onAction={showToast} />

      <main id="home" className="giga-hero">
        <div className="giga-mist" aria-hidden="true" />

        {/* Atmospheric Misty Mountain Horizon */}
        <div className="mountain-layers" aria-hidden="true">
          <svg
            className="mountain-svg"
            viewBox="0 0 1440 420"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="ridgeFar" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(69, 95, 118, 0.62)" />
                <stop offset="100%" stopColor="rgba(26, 38, 49, 0.92)" />
              </linearGradient>
              <linearGradient id="ridgeMid" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(42, 60, 74, 0.86)" />
                <stop offset="100%" stopColor="rgba(17, 25, 34, 0.98)" />
              </linearGradient>
              <linearGradient id="ridgeNear" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1b2833" />
                <stop offset="100%" stopColor="#0f171e" />
              </linearGradient>
            </defs>

            <path
              d="M0 190 Q 220 110 470 175 T 960 155 T 1440 165 L 1440 420 L 0 420 Z"
              fill="url(#ridgeFar)"
            />
            <path
              d="M0 245 Q 280 175 560 240 T 1120 215 T 1440 235 L 1440 420 L 0 420 Z"
              fill="url(#ridgeMid)"
            />
            <path
              d="M0 305 Q 340 265 690 315 T 1240 275 L 1440 295 L 1440 420 L 0 420 Z"
              fill="url(#ridgeNear)"
            />
          </svg>
        </div>

        {/* Center Hero Typography */}
        <section className="giga-hero-center">
          <h1 className="giga-hero-title">
            Workflows that feel effortless.
            <br />
            Tracks every move in real time.
          </h1>
          <p className="giga-hero-subtitle">
            Intelligent tracking agents for modern engineering teams
          </p>
          <button
            type="button"
            className="giga-hero-cta"
            onClick={() => showToast("Opening Talk to us")}
          >
            Talk to us
          </button>
        </section>

        {/* Bottom Infinite Smooth Marquee */}
        <div className="giga-marquee-band" aria-label="Trusted teams">
          <div className="giga-marquee-track">
            {[...PARTNER_LOGOS, ...PARTNER_LOGOS].map((logo, index) => (
              <span key={`${logo}-${index}`} className="marquee-logo">
                {logo}
              </span>
            ))}
          </div>
        </div>
      </main>

      <div className={`giga-toast ${toast ? "visible" : ""}`} role="status" aria-live="polite">
        {toast}
      </div>
    </div>
  );
}
