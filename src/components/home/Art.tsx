// Line illustrations for the home page. Decorative only, so each is hidden from screen readers.
// Colours: grey for the setting, mint for what matters, orange for hazard.

const GREY = "#5a5a5a";
const DIM = "#333333";
const MINT = "#3ecf8e";
const HAZARD = "#de5a2c";

export type ArtName = "hazard" | "skipped" | "idle" | "touch" | "harsh" | "many";

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 320 180"
      className="h-full w-full"
      fill="none"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

function Hazard() {
  return (
    <Frame>
      <path d="M24 150h272" stroke={DIM} />
      {/* drum */}
      <path d="M60 62v76c0 7 13 12 30 12s30-5 30-12V62" stroke={GREY} />
      <ellipse cx="90" cy="62" rx="30" ry="10" stroke={GREY} />
      <path d="M60 88c0 7 13 12 30 12s30-5 30-12M60 114c0 7 13 12 30 12s30-5 30-12" stroke={DIM} />
      {/* warning sign */}
      <path d="M160 44l34 60h-68z" stroke={HAZARD} />
      <path d="M160 66v18" stroke={HAZARD} />
      <circle cx="160" cy="94" r="1.5" fill={HAZARD} stroke={HAZARD} />
      {/* live cabinet */}
      <rect x="216" y="50" width="56" height="100" rx="4" stroke={GREY} />
      <path d="M248 72l-14 26h16l-10 26" stroke={HAZARD} />
      {/* person standing close */}
      <circle cx="160" cy="122" r="6" stroke={GREY} />
      <path d="M160 128v22" stroke={GREY} />
    </Frame>
  );
}

function Skipped() {
  const rows = [48, 78, 108, 138];
  return (
    <Frame>
      <rect x="84" y="22" width="152" height="140" rx="8" stroke={GREY} />
      {rows.map((y, i) => (
        <g key={y}>
          <rect
            x="102"
            y={y - 9}
            width="18"
            height="18"
            rx="4"
            stroke={i < 2 ? MINT : HAZARD}
            strokeDasharray={i < 2 ? undefined : "4 4"}
          />
          {i < 2 ? <path d={`M106 ${y}l4 4 7-8`} stroke={MINT} /> : null}
          <path d={`M134 ${y}h${i % 2 ? 62 : 84}`} stroke={i < 2 ? GREY : DIM} />
        </g>
      ))}
      {/* later */}
      <circle cx="250" cy="130" r="20" stroke={HAZARD} fill="#1a1a1a" />
      <path d="M250 118v12l8 6" stroke={HAZARD} />
    </Frame>
  );
}

function Idle() {
  return (
    <Frame>
      <path d="M24 150h272" stroke={DIM} />
      {/* plant */}
      <path d="M48 150V92l40 22V92l40 22V92l40 22v36" stroke={GREY} />
      <path d="M186 150V50h22v100" stroke={GREY} />
      <path d="M66 132h12M106 132h12M146 132h12" stroke={DIM} />
      {/* paused */}
      <circle cx="252" cy="84" r="30" stroke={HAZARD} />
      <path d="M243 72v24M261 72v24" stroke={HAZARD} />
      {/* output over time with a gap */}
      <path d="M48 168h70" stroke={MINT} />
      <path d="M126 168h84" stroke={HAZARD} strokeDasharray="3 6" />
      <path d="M218 168h54" stroke={MINT} />
    </Frame>
  );
}

function Touch() {
  return (
    <Frame>
      {/* two fingers closing on a part */}
      <path d="M92 28v34l22 20v42" stroke={GREY} />
      <path d="M228 28v34l-22 20v42" stroke={GREY} />
      <path d="M92 28h136" stroke={GREY} />
      <rect x="126" y="86" width="68" height="44" rx="6" stroke={MINT} />
      {/* pressure */}
      <path d="M104 96v24M96 100v16" stroke={MINT} opacity={0.7} />
      <path d="M216 96v24M224 100v16" stroke={MINT} opacity={0.7} />
      {/* force trace */}
      <path d="M40 160h52c10 0 12-18 22-18s10 12 20 12 12-20 24-20 12 26 24 26h98" stroke={MINT} />
    </Frame>
  );
}

function Harsh() {
  const drops = [
    [70, 40],
    [112, 62],
    [154, 36],
    [196, 66],
    [238, 42],
    [92, 92],
    [176, 98],
    [258, 88],
  ];
  return (
    <Frame>
      {/* spray bar */}
      <path d="M40 20h240" stroke={GREY} />
      {[80, 160, 240].map((x) => (
        <path key={x} d={`M${x} 20v8`} stroke={GREY} />
      ))}
      {drops.map(([x, y]) => (
        <path key={`${x}-${y}`} d={`M${x} ${y}c-5 7-7 10-7 13a7 7 0 0014 0c0-3-2-6-7-13z`} stroke={MINT} opacity={0.85} />
      ))}
      {/* wet floor */}
      <path d="M24 150h272" stroke={DIM} />
      <ellipse cx="110" cy="150" rx="44" ry="7" stroke={MINT} opacity={0.6} />
      <ellipse cx="222" cy="152" rx="30" ry="5" stroke={MINT} opacity={0.6} />
      {/* heavy load */}
      <rect x="138" y="116" width="48" height="34" rx="3" stroke={GREY} />
      <path d="M150 116v-8h24v8" stroke={GREY} />
    </Frame>
  );
}

function Many() {
  const jobs: [number, number][] = [
    [60, 40],
    [260, 40],
    [40, 110],
    [280, 110],
    [160, 158],
  ];
  return (
    <Frame>
      {jobs.map(([x, y]) => (
        <path key={`l-${x}-${y}`} d={`M160 84L${x} ${y}`} stroke={DIM} strokeDasharray="4 6" />
      ))}
      {/* jobs */}
      <rect x="44" y="26" width="32" height="28" rx="4" stroke={GREY} fill="#121212" />
      <circle cx="260" cy="40" r="16" stroke={GREY} fill="#121212" />
      <path d="M40 94l18 30H22z" stroke={GREY} fill="#121212" />
      <path d="M280 94l16 16-16 16-16-16z" stroke={GREY} fill="#121212" />
      <rect x="142" y="148" width="36" height="20" rx="10" stroke={GREY} fill="#121212" />
      {/* one robot */}
      <circle cx="160" cy="84" r="26" stroke={MINT} fill="#121212" />
      <circle cx="160" cy="84" r="8" fill={MINT} stroke={MINT} />
    </Frame>
  );
}

export function Art({ name }: { name: ArtName }) {
  switch (name) {
    case "hazard":
      return <Hazard />;
    case "skipped":
      return <Skipped />;
    case "idle":
      return <Idle />;
    case "touch":
      return <Touch />;
    case "harsh":
      return <Harsh />;
    case "many":
      return <Many />;
  }
}

// Hero: a fingertip pressing on a surface, with the force spreading out.
export function HeroArt() {
  const rings = [44, 84, 124, 164];
  return (
    <svg viewBox="0 0 400 400" className="h-full w-full" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <defs>
        <pattern id="dots" width="20" height="20" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#2a2a2a" />
        </pattern>
        <radialGradient id="glow" cx="50%" cy="66%" r="45%">
          <stop offset="0" stopColor={MINT} stopOpacity="0.22" />
          <stop offset="1" stopColor={MINT} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse className="ripple" cx="200" cy="264" rx="190" ry="57" stroke={MINT} strokeWidth={2} />
      <ellipse className="ripple" style={{ animationDelay: "2.25s" }} cx="200" cy="264" rx="190" ry="57" stroke={MINT} strokeWidth={2} />
      {rings.map((r, i) => (
        <ellipse key={r} cx="200" cy="264" rx={r} ry={r * 0.3} stroke={MINT} strokeWidth={2} opacity={0.9 - i * 0.22} />
      ))}
      {/* fingertip */}
      <path d="M168 40v176a32 32 0 0064 0V40" stroke="#ededed" strokeWidth={2.5} fill="#121212" />
      <path d="M168 150h64M168 96h64" stroke={GREY} strokeWidth={2} />
      <path d="M182 232a18 18 0 0036 0" stroke={MINT} strokeWidth={2.5} />
      {/* force trace */}
      <path
        d="M36 352h70c12 0 14-26 26-26s12 16 24 16 14-34 28-34 16 44 30 44h150"
        stroke={MINT}
        strokeWidth={2}
        opacity={0.8}
      />
    </svg>
  );
}
