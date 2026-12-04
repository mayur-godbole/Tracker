import { useRef, useState } from "react";
import "./HeroSection.css";

const ANIME_ARCS = [
  {
    id: "sakura",
    label: "Sakura Dusk",
    kanji: "桜・夕暮れ",
    rank: "S-RANK",
    sync: "99.4%",
    streak: "24 ARCS",
    tagline: "Twilight shrines, drifting sakura petals, and serene velocity.",
    skyClass: "arc-sakura",
  },
  {
    id: "shibuya",
    label: "Cyber Shibuya",
    kanji: "電脳・渋谷",
    rank: "SS-TIER",
    sync: "99.9%",
    streak: "42 ARCS",
    tagline: "Neon rain reflections, kinetic telemetry, and zero-latency sprints.",
    skyClass: "arc-shibuya",
  },
  {
    id: "moonlit",
    label: "Moonlit Shrine",
    kanji: "月夜・神社",
    rank: "EX-CLASS",
    sync: "98.8%",
    streak: "18 ARCS",
    tagline: "Starlit indigo skies, comet trails, and quiet deep-work focus.",
    skyClass: "arc-moonlit",
  },
];

const PETALS = [
  { left: "6%", delay: "0s", dur: "9s", size: "11px" },
  { left: "16%", delay: "-2.4s", dur: "11s", size: "9px" },
  { left: "28%", delay: "-5.1s", dur: "10s", size: "13px" },
  { left: "41%", delay: "-1.5s", dur: "12s", size: "10px" },
  { left: "54%", delay: "-6.2s", dur: "9.5s", size: "12px" },
  { left: "68%", delay: "-3.4s", dur: "11.5s", size: "9px" },
  { left: "81%", delay: "-7.0s", dur: "10.5s", size: "12px" },
  { left: "92%", delay: "-4.1s", dur: "9.2s", size: "10px" },
];

const GUILD_BADGES = [
  "KINETIC STUDIO",
  "SHIBUYA LABS",
  "NOVA ANIME",
  "AKIRA SYSTEMS",
  "TSUKI CLOUD",
  "SAKURA DEV",
  "ZENITH WORKS",
  "AETHER OPS",
];

export default function HeroSection({ onAction }) {
  const [activeArcId, setActiveArcId] = useState("sakura");
  const cardRef = useRef(null);

  const activeArc = ANIME_ARCS.find((a) => a.id === activeArcId) || ANIME_ARCS[0];

  const handleCardMove = (e) => {
    if (!cardRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    cardRef.current.style.transform = `perspective(1000px) rotateY(${x * 16}deg) rotateX(${-y * 12}deg)`;
  };

  const handleCardLeave = () => {
    if (!cardRef.current) return;
    cardRef.current.style.transform = "perspective(1000px) rotateY(0deg) rotateX(0deg)";
  };

  return (
    <main id="home" className={`anime-hero ${activeArc.skyClass}`}>
      {/* Celestial Stars & Shooting Comet */}
      <div className="anime-sky-fx" aria-hidden="true">
        <div className="star-layer" />
        <div className="comet-trail comet-1" />
        <div className="comet-trail comet-2" />
        <div className="anime-sun-moon" />
      </div>

      {/* Drifting Sakura Petals */}
      <div className="sakura-field" aria-hidden="true">
        {PETALS.map((petal, idx) => (
          <span
            key={idx}
            className="sakura-petal"
            style={{
              left: petal.left,
              width: petal.size,
              height: petal.size,
              "--delay": petal.delay,
              "--dur": petal.dur,
            }}
          />
        ))}
      </div>

      {/* Layered Anime Torii & Mountain Horizon SVG */}
      <div className="anime-horizon" aria-hidden="true">
        <svg viewBox="0 0 1440 360" preserveAspectRatio="none" className="anime-horizon-svg">
          <defs>
            <linearGradient id="animeMountFar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(46, 36, 78, 0.72)" />
              <stop offset="100%" stopColor="rgba(16, 14, 34, 0.96)" />
            </linearGradient>
            <linearGradient id="animeMountNear" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#17142b" />
              <stop offset="100%" stopColor="#090a14" />
            </linearGradient>
          </defs>

          <path
            d="M0 175 Q 240 85 520 170 T 1020 130 T 1440 165 L 1440 360 L 0 360 Z"
            fill="url(#animeMountFar)"
          />
          <path
            d="M0 245 Q 320 185 650 245 T 1180 205 L 1440 230 L 1440 360 L 0 360 Z"
            fill="url(#animeMountNear)"
          />

          {/* Subtle Torii Gate Silhouette on Right Ridge */}
          <g transform="translate(1150, 146)" fill="#0d0d1d">
            <path d="M-12 6 Q 48 -4 108 6 L 104 14 Q 48 6 -8 14 Z" />
            <rect x="6" y="20" width="84" height="6" rx="1" />
            <rect x="16" y="12" width="8" height="62" />
            <rect x="72" y="12" width="8" height="62" />
          </g>
        </svg>
      </div>

      {/* Vertical Kanji Watermark */}
      <div className="kanji-watermark" aria-hidden="true">
        {activeArc.kanji}
      </div>

      {/* Main Split Hero Content */}
      <section className="anime-hero-grid">
        {/* Left Copy + Realm Switcher */}
        <div className="anime-hero-copy">
          <div className="anime-kicker">
            <span className="kicker-pulse" />
            <span>TRACKER // 追跡システム &bull; {activeArc.label.toUpperCase()}</span>
          </div>

          <h1 className="anime-title">
            Track Every Quest.
            <br />
            <span className="anime-title-gradient">Master Every Arc.</span>
          </h1>

          <p className="anime-subtitle">
            {activeArc.tagline} Channel crisp focus across your sprints, branches, and milestones in one living anime-inspired workspace.
          </p>

          {/* Arc / Atmosphere Switcher */}
          <div className="arc-switcher" role="group" aria-label="Select anime theme arc">
            {ANIME_ARCS.map((arc) => (
              <button
                key={arc.id}
                type="button"
                className={`arc-pill ${activeArcId === arc.id ? "active" : ""}`}
                onClick={() => {
                  setActiveArcId(arc.id);
                  onAction?.(`Switched theme arc to ${arc.label}`);
                }}
              >
                <span>{arc.label}</span>
              </button>
            ))}
          </div>

          <div className="anime-cta-row">
            <button
              type="button"
              className="anime-btn-primary"
              onClick={() => onAction?.(`Starting ${activeArc.label} Quest`)}
            >
              <span>Enter Arena</span>
              <span aria-hidden="true">→</span>
            </button>
            <button
              type="button"
              className="anime-btn-glass"
              onClick={() => onAction?.("Playing Anime UI Preview")}
            >
              <span className="play-tri" aria-hidden="true">▶</span>
              <span>Watch Preview</span>
            </button>
          </div>
        </div>

        {/* Right Interactive 3D Anime Spirit Poster Card */}
        <div
          className="anime-visual-stage"
          onMouseMove={handleCardMove}
          onMouseLeave={handleCardLeave}
        >
          <div className="anime-poster-card" ref={cardRef}>
            <div className="poster-ring-seal" aria-hidden="true" />
            <div className="poster-ring-seal inner" aria-hidden="true" />

            {/* Stylized Custom Anime Swordsman / Spirit Illustration SVG */}
            <svg
              className="anime-character-svg"
              viewBox="0 0 320 360"
              fill="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="spiritCloak" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#1e1b4b" />
                  <stop offset="100%" stopColor="#090a16" />
                </linearGradient>
                <linearGradient id="katanaGlow" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#f472b6" />
                  <stop offset="50%" stopColor="#e0f2fe" />
                  <stop offset="100%" stopColor="#818cf8" />
                </linearGradient>
                <radialGradient id="moonDisc" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(253, 164, 175, 0.9)" />
                  <stop offset="65%" stopColor="rgba(244, 114, 182, 0.36)" />
                  <stop offset="100%" stopColor="rgba(129, 140, 248, 0)" />
                </radialGradient>
              </defs>

              {/* Glowing Halo Moon */}
              <circle cx="160" cy="145" r="108" fill="url(#moonDisc)" />

              {/* Energy Slash Arc */}
              <path
                d="M36 226 Q 168 128 292 78"
                stroke="url(#katanaGlow)"
                strokeWidth="4"
                strokeLinecap="round"
                opacity="0.92"
              />
              <path
                d="M52 240 Q 176 146 286 102"
                stroke="#f9a8d4"
                strokeWidth="1.5"
                strokeLinecap="round"
                opacity="0.6"
              />

              {/* Flowing Anime Scarf / Haori Silhouette */}
              <path
                d="M150 112 C 118 118, 92 152, 66 178 C 96 176, 114 166, 132 152 L 106 292 L 218 292 L 194 162 C 216 172, 238 176, 260 166 C 234 146, 204 120, 178 114 Z"
                fill="url(#spiritCloak)"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="1.5"
              />

              {/* Anime Head & Spiky Hair Silhouette */}
              <path
                d="M142 74 L 130 62 L 148 64 L 154 48 L 166 62 L 184 54 L 178 72 L 192 80 L 178 88 C 176 102, 168 112, 158 112 C 146 112, 138 100, 140 86 L 128 84 Z"
                fill="#0f1024"
                stroke="rgba(244, 114, 182, 0.65)"
                strokeWidth="1.4"
              />

              {/* Glowing Anime Visor / Eyes */}
              <path
                d="M148 88 L 156 90 M165 90 L 173 88"
                stroke="#f9a8d4"
                strokeWidth="2.5"
                strokeLinecap="round"
              />

              {/* Katana Blade */}
              <path
                d="M124 202 L 266 110"
                stroke="#f8fafc"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <circle cx="122" cy="204" r="5" fill="#f472b6" />
            </svg>

            {/* Floating Telemetry HUD Badges */}
            <div className="hud-chip hud-top">
              <span className="hud-label">CLASS</span>
              <strong>{activeArc.rank}</strong>
            </div>
            <div className="hud-chip hud-mid">
              <span className="hud-label">SYNC RATE</span>
              <strong>{activeArc.sync}</strong>
            </div>
            <div className="hud-chip hud-bot">
              <span className="hud-label">QUEST STREAK</span>
              <strong>{activeArc.streak}</strong>
            </div>
          </div>
        </div>
      </section>

      {/* Smooth Bottom Guild Marquee */}
      <div className="anime-marquee-band" aria-label="Featured anime studios and guilds">
        <div className="anime-marquee-track">
          {[...GUILD_BADGES, ...GUILD_BADGES].map((item, idx) => (
            <span key={`${item}-${idx}`} className="anime-guild-tag">
              ✦ {item}
            </span>
          ))}
        </div>
      </div>
    </main>
  );
}
