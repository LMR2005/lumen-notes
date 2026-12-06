import type { CSSProperties, ReactElement, ReactNode } from "react";
import type { AccentName, Block } from "@/lib/data";
import type { PosterArt } from "@/lib/ai/poster-art";

export type PosterVisual =
  | Extract<Block, { kind: "chart" }>
  | Extract<Block, { kind: "diagram" }>;

export type PosterSection = {
  title: string;
  /** Number of note blocks in this section; drives the emphasis chart. */
  weight: number;
};

export type PosterRenderData = {
  title: string;
  subtitle: string;
  lectureDate: string;
  readMinutes: number;
  module: { code: string; title: string; accent: AccentName };
  overview: string;
  keyPoints: string[];
  atAGlance: { label: string; value: string }[];
  terms: { term: string; definition: string }[];
  sections: PosterSection[];
  sources: { title: string; authors: string; pages: string[] }[];
  workedExampleCount: number;
  practiceCount: number;
  visual: PosterVisual | null;
};

const INK = "#18231f";
const INK_SOFT = "#4f5a53";
const INK_FAINT = "#8a918a";

const PAGE_WIDTH = 1240;
const PAGE_HEIGHT = 1754;

function rgba(hex: string, alpha: number) {
  const match = hex.match(/^#([0-9a-f]{6})$/i);
  if (!match) return `rgba(23, 63, 53, ${alpha})`;
  const value = Number.parseInt(match[1], 16);
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function clampText(value: string, maxLength: number) {
  const clean = value.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLength) return clean;
  const cut = clean.slice(0, maxLength - 1);
  const lastSpace = cut.lastIndexOf(" ");
  const safeCut = lastSpace > maxLength * 0.55 ? cut.slice(0, lastSpace) : cut;
  return `${safeCut.trimEnd()}…`;
}

function seedNumber(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) % 100_000;
  }
  return hash;
}

function svgDataUri(svg: string) {
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

const SUPERSCRIPT: Record<string, string> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
  "+": "⁺",
  "-": "⁻",
  "=": "⁼",
  "(": "⁽",
  ")": "⁾",
  n: "ⁿ",
  i: "ⁱ",
};

/** Renders x^2 / x^n as a real superscript, even inside the generated PNG. */
function MathText({
  text,
  size,
  color = INK,
  weight = 400,
  lineHeight = 1.42,
  maxWidth,
  style,
}: {
  text: string;
  size: number;
  color?: string;
  weight?: number;
  lineHeight?: number;
  maxWidth?: number;
  style?: CSSProperties;
}) {
  const nodes: ReactNode[] = [];
  const pattern = /\^(?:\{([^}]+)\}|\(([^)]+)\)|([A-Za-z0-9+\-]+))/g;
  let lastIndex = 0;
  let match = pattern.exec(text);
  let key = 0;

  while (match) {
    nodes.push(text.slice(lastIndex, match.index));
    const exponent = match[1] ?? match[2] ?? match[3] ?? "";
    const superscript = Array.from(exponent)
      .map((character) => SUPERSCRIPT[character])
      .join("");

    nodes.push(
      <span key={key} style={{ fontSize: size * 0.64, verticalAlign: "super" }}>
        {superscript || exponent}
      </span>
    );
    key += 1;
    lastIndex = pattern.lastIndex;
    match = pattern.exec(text);
  }

  nodes.push(text.slice(lastIndex));

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: maxWidth ? `${maxWidth}px` : "100%",
        maxWidth: maxWidth ? `${maxWidth}px` : "100%",
        color,
        fontSize: `${size}px`,
        fontWeight: weight,
        lineHeight,
        ...style,
      }}
    >
      {nodes}
    </div>
  );
}

function buildBackdropSvg(art: PosterArt, seed: number) {
  const width = PAGE_WIDTH;
  const height = PAGE_HEIGHT;
  const parts: string[] = [];

  parts.push(
    `<rect width="${width}" height="${height}" fill="${art.paper}"/>`,
    `<circle cx="${1040 + (seed % 60)}" cy="240" r="390" fill="${art.base}" opacity="0.045"/>`,
    `<circle cx="${120 - (seed % 40)}" cy="${1390 + (seed % 50)}" r="430" fill="${art.accent}" opacity="0.055"/>`,
    `<circle cx="${980 + (seed % 30)}" cy="${1420 - (seed % 70)}" r="260" fill="${art.base}" opacity="0.035"/>`
  );

  if (
    art.motif === "grid" ||
    art.motif === "numbers" ||
    art.motif === "geometry"
  ) {
    const step = 58;
    for (let x = 0; x <= width; x += step) {
      parts.push(
        `<line x1="${x}" y1="0" x2="${x}" y2="${height}" stroke="${art.base}" stroke-width="1" opacity="0.045"/>`
      );
    }
    for (let y = 0; y <= height; y += step) {
      parts.push(
        `<line x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="${art.base}" stroke-width="1" opacity="0.045"/>`
      );
    }
  }

  if (art.subject === "mathematics") {
    parts.push(
      `<path d="M 780 1510 L 1160 1510" stroke="${art.base}" stroke-width="3" opacity="0.14"/>`,
      `<path d="M 800 1480 L 800 1240" stroke="${art.base}" stroke-width="3" opacity="0.14"/>`,
      `<path d="M 820 1490 Q 920 1470 975 1315 T 1140 1260" fill="none" stroke="${art.accent}" stroke-width="5" opacity="0.22"/>`,
      `<path d="M 820 1490 Q 890 1480 960 1360" fill="none" stroke="${art.base}" stroke-width="2" opacity="0.18" stroke-dasharray="9 10"/>`,
      `<circle cx="975" cy="1315" r="9" fill="${art.accent}" opacity="0.45"/>`,
      `<circle cx="${160 + (seed % 40)}" cy="1180" r="150" fill="none" stroke="${art.base}" stroke-width="2" opacity="0.10"/>`,
      `<path d="M ${230 + (seed % 30)} 1050 L 300 1050 L 265 1115 L 330 1115" fill="none" stroke="${art.base}" stroke-width="3" opacity="0.10"/>`,
      // Maths posters carry quiet numerals in the background.
      `<g font-family="Georgia, 'Times New Roman', serif" font-weight="700" fill="${art.base}">`,
      `<text x="78" y="470" font-size="220" opacity="0.06" transform="rotate(-8 78 470)">2</text>`,
      `<text x="1040" y="640" font-size="190" opacity="0.055" transform="rotate(10 1040 640)">7</text>`,
      `<text x="62" y="1230" font-size="170" opacity="0.06" transform="rotate(6 62 1230)">0</text>`,
      `<text x="1000" y="1530" font-size="230" opacity="0.055" transform="rotate(-12 1000 1530)">3</text>`,
      `<text x="420" y="1720" font-size="120" opacity="0.05" transform="rotate(-4 420 1720)">1</text>`,
      `<text x="820" y="330" font-size="120" opacity="0.05" transform="rotate(14 820 330)">9</text>`,
      `</g>`
    );
  } else if (art.subject === "physics") {
    parts.push(
      `<ellipse cx="1040" cy="1310" rx="230" ry="92" fill="none" stroke="${art.base}" stroke-width="2" opacity="0.13" transform="rotate(-18 1040 1310)"/>`,
      `<ellipse cx="1040" cy="1310" rx="150" ry="58" fill="none" stroke="${art.accent}" stroke-width="2" opacity="0.16" transform="rotate(-18 1040 1310)"/>`,
      `<circle cx="1040" cy="1310" r="22" fill="${art.base}" opacity="0.18"/>`,
      `<path d="M 120 1380 L 330 1280" stroke="${art.base}" stroke-width="4" opacity="0.12"/>`,
      `<path d="M 330 1280 L 300 1262 M 330 1280 L 306 1304" fill="none" stroke="${art.base}" stroke-width="4" opacity="0.12"/>`
    );
  } else if (art.subject === "computing") {
    const nodes = [
      [180, 1320],
      [300, 1250],
      [360, 1390],
      [470, 1290],
    ];
    parts.push(
      `<path d="M 180 1320 L 300 1250 L 470 1290 L 360 1390 Z" fill="none" stroke="${art.base}" stroke-width="2" opacity="0.12"/>`,
      ...nodes.map(
        ([cx, cy]) =>
          `<circle cx="${cx}" cy="${cy}" r="12" fill="${art.base}" opacity="0.16"/>`
      )
    );
    parts.push(
      `<path d="M 920 1180 L 900 1180 L 900 1450 L 920 1450" fill="none" stroke="${art.accent}" stroke-width="4" opacity="0.18"/>`,
      `<path d="M 1120 1180 L 1140 1180 L 1140 1450 L 1120 1450" fill="none" stroke="${art.accent}" stroke-width="4" opacity="0.18"/>`
    );
  } else if (art.subject === "engineering") {
    parts.push(
      `<circle cx="1030" cy="1320" r="150" fill="none" stroke="${art.base}" stroke-width="3" opacity="0.12"/>`,
      `<circle cx="1030" cy="1320" r="92" fill="none" stroke="${art.base}" stroke-width="2" opacity="0.12"/>`
    );
    for (let index = 0; index < 12; index += 1) {
      const angle = (index * Math.PI) / 6;
      parts.push(
        `<line x1="${1030 + Math.cos(angle) * 152}" y1="${1320 + Math.sin(angle) * 152}" x2="${1030 + Math.cos(angle) * 186}" y2="${1320 + Math.sin(angle) * 186}" stroke="${art.base}" stroke-width="5" opacity="0.10"/>`
      );
    }
  } else if (art.subject === "science") {
    parts.push(
      `<circle cx="980" cy="1290" r="38" fill="none" stroke="${art.base}" stroke-width="3" opacity="0.14"/>`,
      `<circle cx="1090" cy="1350" r="26" fill="none" stroke="${art.accent}" stroke-width="3" opacity="0.16"/>`,
      `<circle cx="940" cy="1390" r="20" fill="none" stroke="${art.base}" stroke-width="3" opacity="0.14"/>`,
      `<path d="M 1000 1315 L 1070 1338 M 992 1328 L 958 1372" stroke="${art.base}" stroke-width="2" opacity="0.12"/>`
    );
  } else if (art.subject === "humanities") {
    parts.push(
      `<path d="M 860 1330 Q 980 1270 1100 1330 L 1100 1460 Q 980 1400 860 1460 Z" fill="none" stroke="${art.base}" stroke-width="3" opacity="0.11"/>`,
      `<path d="M 980 1300 L 980 1430" stroke="${art.base}" stroke-width="2" opacity="0.11"/>`
    );
  } else if (art.subject === "business") {
    for (let index = 0; index < 5; index += 1) {
      parts.push(
        `<rect x="${880 + index * 54}" y="${1450 - index * 42}" width="34" height="${70 + index * 42}" rx="6" fill="${index % 2 === 0 ? art.base : art.accent}" opacity="0.10"/>`
      );
    }
  }

  const motifCount = 3 + art.density;
  if (art.motif === "contours" || art.motif === "waves") {
    for (let index = 0; index < motifCount; index += 1) {
      parts.push(
        `<ellipse cx="${1040 - index * 26}" cy="${1300 + index * 34}" rx="${190 + index * 74}" ry="${92 + index * 40}" fill="none" stroke="${art.base}" stroke-width="2" opacity="0.08"/>`
      );
    }
  }

  if (art.motif === "orbits") {
    for (let index = 0; index < motifCount; index += 1) {
      parts.push(
        `<ellipse cx="${990 + (seed % 50)}" cy="${1330 - (seed % 30)}" rx="${140 + index * 70}" ry="${62 + index * 36}" fill="none" stroke="${art.base}" stroke-width="2" opacity="0.09" transform="rotate(${-22 + index * 13} 990 1330)"/>`
      );
    }
  }

  if (art.motif === "molecules") {
    for (let index = 0; index < motifCount; index += 1) {
      const cx = 900 + index * 62;
      const cy = 1340 - index * 34;
      parts.push(
        `<path d="M ${cx} ${cy - 30} L ${cx + 26} ${cy - 15} L ${cx + 26} ${cy + 15} L ${cx} ${cy + 30} L ${cx - 26} ${cy + 15} L ${cx - 26} ${cy - 15} Z" fill="none" stroke="${art.base}" stroke-width="2" opacity="0.10"/>`
      );
    }
  }

  if (art.motif === "geometry") {
    parts.push(
      `<path d="M 900 1480 L 1030 1250 L 1160 1480 Z" fill="none" stroke="${art.base}" stroke-width="3" opacity="0.10"/>`,
      `<circle cx="1030" cy="1403" r="72" fill="none" stroke="${art.accent}" stroke-width="2" opacity="0.13"/>`
    );
  }

  if (art.motif === "letters") {
    for (let index = 0; index < 5; index += 1) {
      parts.push(
        `<line x1="880" y1="${1210 + index * 62}" x2="${1160 - index * 24}" y2="${1210 + index * 62}" stroke="${art.base}" stroke-width="${index === 0 ? 4 : 2}" opacity="0.09"/>`
      );
    }
  }

  const dotCount = 10 + art.density * 5;
  for (let index = 0; index < dotCount; index += 1) {
    const x = 60 + ((seed + index * 137) % 1120);
    const y = 80 + ((seed * 3 + index * 211) % 1580);
    const radius = index % 5 === 0 ? 4 : 2;
    parts.push(
      `<circle cx="${x}" cy="${y}" r="${radius}" fill="${index % 3 === 0 ? art.accent : art.base}" opacity="0.16"/>`
    );
  }

  return svgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${parts.join("")}</svg>`
  );
}

function buildSubjectMark(art: PosterArt) {
  const size = 150;
  const parts: string[] = [
    `<rect width="${size}" height="${size}" rx="42" fill="${rgba(art.paper, 0.9)}"/>`,
    `<rect x="1.5" y="1.5" width="${size - 3}" height="${size - 3}" rx="40" fill="none" stroke="${rgba(art.base, 0.25)}" stroke-width="3"/>`,
  ];

  if (art.subject === "mathematics") {
    parts.push(
      `<path d="M 34 108 L 116 108" stroke="${art.base}" stroke-width="4" stroke-linecap="round"/>`,
      `<path d="M 46 120 L 46 42" stroke="${art.base}" stroke-width="4" stroke-linecap="round"/>`,
      `<path d="M 50 100 Q 74 94 86 66 T 114 48" fill="none" stroke="${art.accent}" stroke-width="6" stroke-linecap="round"/>`,
      `<circle cx="86" cy="66" r="5" fill="${art.base}"/>`
    );
  } else if (art.subject === "physics") {
    parts.push(
      `<ellipse cx="75" cy="75" rx="43" ry="18" fill="none" stroke="${art.base}" stroke-width="4" transform="rotate(-22 75 75)"/>`,
      `<circle cx="75" cy="75" r="10" fill="${art.accent}"/>`,
      `<path d="M 44 104 L 104 44" stroke="${art.base}" stroke-width="4" stroke-linecap="round"/>`,
      `<path d="M 104 44 L 88 50 M 104 44 L 99 61" stroke="${art.base}" stroke-width="4" stroke-linecap="round"/>`
    );
  } else if (art.subject === "computing") {
    parts.push(
      `<path d="M 58 46 L 40 46 L 40 104 L 58 104" fill="none" stroke="${art.base}" stroke-width="4" stroke-linecap="round"/>`,
      `<path d="M 92 46 L 110 46 L 110 104 L 92 104" fill="none" stroke="${art.base}" stroke-width="4" stroke-linecap="round"/>`,
      `<path d="M 62 75 L 88 75" stroke="${art.accent}" stroke-width="5" stroke-linecap="round"/>`,
      `<circle cx="75" cy="75" r="6" fill="${art.accent}"/>`
    );
  } else if (art.subject === "engineering") {
    parts.push(
      `<circle cx="75" cy="75" r="30" fill="none" stroke="${art.base}" stroke-width="4"/>`,
      `<circle cx="75" cy="75" r="11" fill="none" stroke="${art.base}" stroke-width="4"/>`
    );
    for (let index = 0; index < 8; index += 1) {
      const angle = (index * Math.PI) / 4;
      parts.push(
        `<line x1="${75 + Math.cos(angle) * 32}" y1="${75 + Math.sin(angle) * 32}" x2="${75 + Math.cos(angle) * 45}" y2="${75 + Math.sin(angle) * 45}" stroke="${art.accent}" stroke-width="5" stroke-linecap="round"/>`
      );
    }
  } else if (art.subject === "science") {
    parts.push(
      `<circle cx="62" cy="66" r="17" fill="none" stroke="${art.base}" stroke-width="4"/>`,
      `<circle cx="94" cy="82" r="12" fill="none" stroke="${art.accent}" stroke-width="4"/>`,
      `<circle cx="58" cy="100" r="9" fill="none" stroke="${art.base}" stroke-width="4"/>`,
      `<path d="M 74 76 L 86 80 M 68 80 L 63 92" stroke="${art.base}" stroke-width="3"/>`
    );
  } else if (art.subject === "humanities") {
    parts.push(
      `<path d="M 36 54 Q 58 44 75 54 L 75 108 Q 58 98 36 108 Z" fill="none" stroke="${art.base}" stroke-width="4"/>`,
      `<path d="M 114 54 Q 92 44 75 54 L 75 108 Q 92 98 114 108 Z" fill="none" stroke="${art.base}" stroke-width="4"/>`,
      `<path d="M 75 54 L 75 108" stroke="${art.accent}" stroke-width="4"/>`
    );
  } else if (art.subject === "business") {
    parts.push(
      `<path d="M 38 108 L 112 108" stroke="${art.base}" stroke-width="4" stroke-linecap="round"/>`,
      `<rect x="44" y="80" width="16" height="28" rx="3" fill="${art.base}"/>`,
      `<rect x="68" y="62" width="16" height="46" rx="3" fill="${art.accent}"/>`,
      `<rect x="92" y="44" width="16" height="64" rx="3" fill="${art.base}"/>`
    );
  } else {
    parts.push(
      `<circle cx="75" cy="75" r="34" fill="none" stroke="${art.base}" stroke-width="4"/>`,
      `<path d="M 75 41 L 75 75 L 101 92" fill="none" stroke="${art.accent}" stroke-width="5" stroke-linecap="round"/>`
    );
  }

  return svgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${parts.join("")}</svg>`
  );
}

function buildMindMapSvg(
  art: PosterArt,
  nodes: { x: number; y: number; width: number }[]
) {
  const width = 700;
  const height = 960;
  const cx = 350;
  const cy = 440;
  const parts = [
    `<rect width="${width}" height="${height}" fill="none"/>`,
    `<circle cx="${cx}" cy="${cy}" r="112" fill="none" stroke="${rgba(art.base, 0.14)}" stroke-width="2" stroke-dasharray="5 9"/>`,
  ];

  for (const node of nodes) {
    const nx = node.x + node.width / 2;
    const ny = node.y + 44;
    const dx = nx - cx;
    const dy = ny - cy;
    const length = Math.max(1, Math.sqrt(dx * dx + dy * dy));
    const sx = cx + (dx / length) * 96;
    const sy = cy + (dy / length) * 96;
    const midX = (sx + nx) / 2 + (dy / length) * 22;
    const midY = (sy + ny) / 2 - (dx / length) * 22;
    parts.push(
      `<path d="M ${sx} ${sy} Q ${midX} ${midY} ${nx} ${ny}" fill="none" stroke="${rgba(art.base, 0.24)}" stroke-width="2.5" stroke-linecap="round"/>`,
      `<circle cx="${nx}" cy="${ny}" r="4.5" fill="${art.accent}"/>`
    );
  }

  return svgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${parts.join("")}</svg>`
  );
}

const MIND_MAP_POSITIONS = [
  { x: 8, y: 18, width: 246 },
  { x: 446, y: 18, width: 246 },
  { x: 0, y: 392, width: 238 },
  { x: 462, y: 392, width: 238 },
  { x: 232, y: 778, width: 238 },
];

function buildDonutSvg(
  art: PosterArt,
  segments: { color: string; fraction: number }[]
) {
  const size = 300;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 104;
  const stroke = 42;
  const circumference = 2 * Math.PI * radius;
  const gap = 5;
  const parts: string[] = [
    `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${rgba(art.base, 0.10)}" stroke-width="${stroke}"/>`,
  ];
  let offset = 0;

  for (const segment of segments) {
    const length = Math.max(0, segment.fraction * circumference - gap);
    parts.push(
      `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${segment.color}" stroke-width="${stroke}" stroke-dasharray="${length} ${circumference - length}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${cx} ${cy})"/>`
    );
    offset += segment.fraction * circumference;
  }

  return svgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${parts.join("")}</svg>`
  );
}

function SectionLabel({
  children,
  color = INK_FAINT,
}: {
  children: ReactNode;
  color?: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        color,
        fontSize: "11px",
        fontWeight: 700,
        letterSpacing: "2.4px",
        textTransform: "uppercase",
      }}
    >
      {children}
    </div>
  );
}

function BackgroundSymbols({ art, seed }: { art: PosterArt; seed: number }) {
  if (art.symbols.length === 0) return null;
  const slots = [
    { x: 34, y: 196, size: 118, rotate: -9, opacity: 0.1 },
    { x: 1000, y: 120, size: 96, rotate: 8, opacity: 0.08 },
    { x: 1046, y: 526, size: 112, rotate: 13, opacity: 0.09 },
    { x: 22, y: 720, size: 104, rotate: -13, opacity: 0.08 },
    { x: 988, y: 1110, size: 120, rotate: 9, opacity: 0.1 },
    { x: 38, y: 1316, size: 112, rotate: -7, opacity: 0.09 },
    { x: 756, y: 1608, size: 88, rotate: 12, opacity: 0.08 },
    { x: 300, y: 32, size: 86, rotate: -5, opacity: 0.07 },
    { x: 630, y: 1164, size: 92, rotate: -11, opacity: 0.06 },
  ];

  return (
    <>
      {art.symbols.slice(0, slots.length).map((symbol, index) => {
        const slot = slots[(index + (seed % slots.length)) % slots.length];
        return (
          <MathText
            key={`${symbol}-${index}`}
            text={clampText(symbol, 18)}
            size={slot.size}
            weight={700}
            color={rgba(
              index % 3 === 0 ? art.accent : art.base,
              slot.opacity
            )}
            lineHeight={1}
            style={{
              position: "absolute",
              left: `${slot.x}px`,
              top: `${slot.y}px`,
              width: `${Math.max(220, slot.size * 2.2)}px`,
              transform: `rotate(${slot.rotate}deg)`,
            }}
          />
        );
      })}
    </>
  );
}

function MindMap({
  art,
  title,
  sections,
  keyPoints,
}: {
  art: PosterArt;
  title: string;
  sections: PosterSection[];
  keyPoints: string[];
}) {
  const branches = sections.slice(0, 5);
  const positions = MIND_MAP_POSITIONS;

  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        width: "700px",
        height: "960px",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={buildMindMapSvg(
          art,
          branches.map((_, index) => positions[index])
        )}
        width={700}
        height={960}
        alt=""
        style={{ position: "absolute", left: 0, top: 0 }}
      />

      <div
        style={{
          position: "absolute",
          left: "255px",
          top: "345px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          width: "190px",
          height: "190px",
          borderRadius: "50%",
          backgroundColor: art.base,
          border: `8px solid ${rgba(art.accent, 0.55)}`,
          padding: "0 20px",
          textAlign: "center",
        }}
      >
        <div
          style={{
            display: "flex",
            color: rgba(art.paper, 0.72),
            fontSize: "8px",
            fontWeight: 700,
            letterSpacing: "2.2px",
            textTransform: "uppercase",
          }}
        >
          Lecture map
        </div>
        <MathText
          text={clampText(title, 44)}
          size={17}
          weight={700}
          color={art.paper}
          lineHeight={1.2}
          style={{ marginTop: "7px", textAlign: "center" }}
        />
      </div>

      {branches.map((branch, index) => {
        const position = positions[index];
        return (
          <div
            key={`${branch.title}-${index}`}
            style={{
              position: "absolute",
              left: `${position.x}px`,
              top: `${position.y}px`,
              display: "flex",
              flexDirection: "column",
              width: `${position.width}px`,
              minHeight: "106px",
              borderRadius: "14px",
              border: `1px solid ${rgba(art.base, 0.13)}`,
              borderLeft: `4px solid ${
                index % 2 === 0 ? art.base : art.accent
              }`,
              backgroundColor: rgba(art.paper, 0.93),
              padding: "11px 13px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "21px",
                  height: "21px",
                  borderRadius: "50%",
                  backgroundColor:
                    index % 2 === 0 ? art.base : rgba(art.accent, 0.85),
                  color: art.paper,
                  fontSize: "10px",
                  fontWeight: 700,
                }}
              >
                {index + 1}
              </div>
              <MathText
                text={clampText(branch.title, 42)}
                size={13.5}
                weight={700}
                lineHeight={1.25}
              />
            </div>
            {keyPoints[index] ? (
              <MathText
                text={clampText(keyPoints[index], 86)}
                size={10.5}
                color={INK_SOFT}
                lineHeight={1.38}
                style={{ marginTop: "6px" }}
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function DonutPanel({
  art,
  sections,
}: {
  art: PosterArt;
  sections: PosterSection[];
}) {
  const ranked = [...sections]
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 5);
  const total = ranked.reduce((sum, item) => sum + Math.max(1, item.weight), 0);
  const colors = [
    art.base,
    art.accent,
    rgba(art.base, 0.62),
    rgba(art.accent, 0.58),
    rgba(art.base, 0.32),
  ];
  const segments = ranked.map((section, index) => ({
    label: section.title,
    weight: Math.max(1, section.weight),
    fraction: Math.max(1, section.weight) / total,
    color: colors[index % colors.length],
  }));

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
        }}
      >
        <SectionLabel color={art.base}>Lecture emphasis</SectionLabel>
        <span style={{ fontSize: "9.5px", color: INK_FAINT }}>
          share of note coverage
        </span>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "14px",
          marginTop: "10px",
        }}
      >
        <div
          style={{
            position: "relative",
            display: "flex",
            width: "236px",
            height: "236px",
            flexShrink: 0,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={buildDonutSvg(art, segments)}
            width={236}
            height={236}
            alt=""
          />
          <div
            style={{
              position: "absolute",
              left: "76px",
              top: "76px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              width: "84px",
              height: "84px",
              textAlign: "center",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "28px",
                fontWeight: 700,
                lineHeight: 1,
                color: art.base,
              }}
            >
              {segments.length}
            </div>
            <div
              style={{
                display: "flex",
                marginTop: "3px",
                fontSize: "8.5px",
                letterSpacing: "1.2px",
                textTransform: "uppercase",
                color: INK_FAINT,
              }}
            >
              topics
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "7px",
            flex: 1,
          }}
        >
          {segments.map((segment, index) => (
            <div
              key={`${segment.label}-${index}`}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "7px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  width: "8px",
                  height: "8px",
                  marginTop: "4px",
                  borderRadius: "50%",
                  backgroundColor: segment.color,
                  flexShrink: 0,
                }}
              />
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  flex: 1,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    fontSize: "10px",
                    fontWeight: 600,
                    lineHeight: 1.25,
                    color: INK,
                  }}
                >
                  {clampText(segment.label, 23)}
                </div>
                <div
                  style={{
                    display: "flex",
                    fontSize: "9px",
                    color: INK_FAINT,
                  }}
                >
                  {Math.round(segment.fraction * 100)}%
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AtAGlance({
  art,
  items,
}: {
  art: PosterArt;
  items: { label: string; value: string }[];
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        marginTop: "16px",
      }}
    >
      <SectionLabel color={art.base}>At a glance</SectionLabel>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: "14px",
          marginTop: "8px",
        }}
      >
        {items.slice(0, 4).map((item, index) => (
          <div
            key={`${item.label}-${index}`}
            style={{
              display: "flex",
              flexDirection: "column",
              width: "23.5%",
              borderTop: `2px solid ${
                index % 2 === 0 ? art.base : art.accent
              }`,
              paddingTop: "7px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "8.5px",
                fontWeight: 700,
                letterSpacing: "1.2px",
                textTransform: "uppercase",
                color: INK_FAINT,
              }}
            >
              {clampText(item.label, 24)}
            </div>
            <MathText
              text={clampText(item.value, 44)}
              size={16}
              weight={700}
              lineHeight={1.22}
              style={{ marginTop: "4px" }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function buildSnapshotSvg(
  art: PosterArt,
  block: Extract<Block, { kind: "chart" }>
) {
  const width = 390;
  const height = 150;
  const values = block.values.slice(0, 8);
  const max = Math.max(...values.map((value) => Math.abs(value)), 1);
  const min = Math.min(...values.map((value) => Math.abs(value)), 0);
  const span = Math.max(1, max - min);
  const parts: string[] = [];

  for (let index = 0; index < 3; index += 1) {
    const y = 14 + index * 55;
    parts.push(
      `<line x1="4" y1="${y}" x2="${width - 4}" y2="${y}" stroke="${rgba(art.base, 0.10)}" stroke-width="1"/>`
    );
  }

  if (block.chartType === "line") {
    const step = values.length > 1 ? (width - 24) / (values.length - 1) : 0;
    const points = values.map((value, index) => {
      const x = 12 + index * step;
      const y = 136 - ((Math.abs(value) - min) / span) * 110;
      return { x, y };
    });
    const line = points.map((point) => `${point.x},${point.y}`).join(" ");
    const area = `M 12 136 L ${points
      .map((point) => `${point.x} ${point.y}`)
      .join(" L ")} L ${points[points.length - 1]?.x ?? 12} 136 Z`;
    parts.push(
      `<path d="${area}" fill="${art.accent}" opacity="0.10"/>`,
      `<polyline points="${line}" fill="none" stroke="${art.base}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`
    );
    for (const point of points) {
      parts.push(
        `<circle cx="${point.x}" cy="${point.y}" r="4.5" fill="${art.paper}" stroke="${art.accent}" stroke-width="3"/>`
      );
    }
  } else {
    const gap = 5;
    const barWidth = Math.max(
      6,
      (width - 20 - gap * (values.length - 1)) / Math.max(1, values.length)
    );
    values.forEach((value, index) => {
      const barHeight = Math.max(
        5,
        ((Math.abs(value) - min) / span) * 118
      );
      parts.push(
        `<rect x="${10 + index * (barWidth + gap)}" y="${136 - barHeight}" width="${barWidth}" height="${barHeight}" rx="4" fill="${index % 4 === 0 ? art.accent : art.base}" opacity="${index % 4 === 0 ? 0.82 : 0.72}"/>`
      );
    });
  }

  return svgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${parts.join("")}</svg>`
  );
}

function SnapshotVisual({
  art,
  visual,
}: {
  art: PosterArt;
  visual: PosterVisual | null;
}) {
  if (!visual) return null;

  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%" }}>
      <SectionLabel color={art.base}>From the full note</SectionLabel>
      <MathText
        text={clampText(visual.title, 64)}
        size={13.5}
        weight={700}
        lineHeight={1.25}
        style={{ marginTop: "5px" }}
      />

      {visual.kind === "chart" ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={buildSnapshotSvg(art, visual)}
            width={390}
            height={150}
            alt=""
            style={{ width: "100%", height: "auto", marginTop: "8px" }}
          />
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: "4px",
              marginTop: "3px",
            }}
          >
            {visual.labels.slice(0, 8).map((label, index) => (
              <div
                key={`${label}-${index}`}
                style={{
                  display: "flex",
                  flex: 1,
                  justifyContent: "center",
                  fontSize: "7.5px",
                  color: INK_FAINT,
                }}
              >
                {clampText(label, 7)}
              </div>
            ))}
          </div>
        </>
      ) : (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "6px",
            marginTop: "9px",
          }}
        >
          {visual.steps.slice(0, 4).map((step, index) => (
            <div
              key={`${step.label}-${index}`}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "20px",
                  height: "20px",
                  borderRadius: "50%",
                  backgroundColor: index % 2 === 0 ? art.base : art.accent,
                  color: art.paper,
                  fontSize: "9px",
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                {index + 1}
              </div>
              <MathText
                text={clampText(step.label, 36)}
                size={10.5}
                weight={600}
                lineHeight={1.25}
              />
            </div>
          ))}
        </div>
      )}

      {visual.caption ? (
        <MathText
          text={clampText(visual.caption, 120)}
          size={9}
          color={INK_FAINT}
          lineHeight={1.35}
          style={{ marginTop: "6px" }}
        />
      ) : null}
    </div>
  );
}

function KeyTerms({
  art,
  terms,
}: {
  art: PosterArt;
  terms: { term: string; definition: string }[];
}) {
  if (terms.length === 0) return null;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
      }}
    >
      <SectionLabel color={art.base}>Key terms</SectionLabel>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          marginTop: "4px",
        }}
      >
        {terms.slice(0, 4).map((term, index) => (
          <div
            key={`${term.term}-${index}`}
            style={{
              display: "flex",
              flexDirection: "column",
              borderBottom:
                index < Math.min(terms.length, 4) - 1
                  ? `1px solid ${rgba(art.base, 0.11)}`
                  : "none",
              padding: "10px 0",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "7px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  width: "5px",
                  height: "5px",
                  borderRadius: "50%",
                  backgroundColor: art.accent,
                }}
              />
              <MathText text={clampText(term.term, 34)} size={12.5} weight={700} />
            </div>
            <MathText
              text={clampText(term.definition, 96)}
              size={10.5}
              color={INK_SOFT}
              lineHeight={1.38}
              style={{ marginTop: "3px", paddingLeft: "12px" }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export function renderPoster(
  data: PosterRenderData,
  art: PosterArt
): ReactElement {
  const seed = seedNumber(data.title);
  const sections = data.sections.slice(0, 5);
  const atAGlance = data.atAGlance.slice(0, 4);
  const sourceNames = data.sources
    .map((source) => source.authors || source.title)
    .filter(Boolean)
    .join(" · ");

  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        backgroundColor: art.paper,
        color: INK,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={buildBackdropSvg(art, seed)}
        width={PAGE_WIDTH}
        height={PAGE_HEIGHT}
        alt=""
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: "100%",
          height: "100%",
        }}
      />
      <BackgroundSymbols art={art} seed={seed} />

      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          width: "100%",
          height: "100%",
          padding: "48px 54px 34px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: "46px",
                height: "46px",
                borderRadius: "14px",
                backgroundColor: art.base,
                color: art.paper,
                fontSize: "23px",
                fontWeight: 700,
              }}
            >
              L
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div
                style={{
                  display: "flex",
                  fontSize: "22px",
                  fontWeight: 700,
                  letterSpacing: "-0.7px",
                }}
              >
                LUMEN<span style={{ color: art.base }}>.</span>
              </div>
              <div
                style={{
                  display: "flex",
                  marginTop: "1px",
                  fontSize: "9px",
                  fontWeight: 700,
                  letterSpacing: "2.5px",
                  textTransform: "uppercase",
                  color: INK_FAINT,
                }}
              >
                Visual lecture note
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
            }}
          >
            <div
              style={{
                display: "flex",
                borderRadius: "999px",
                border: `1px solid ${rgba(art.base, 0.24)}`,
                padding: "7px 14px",
                color: art.base,
                fontSize: "11px",
                fontWeight: 700,
                letterSpacing: "1.5px",
                textTransform: "uppercase",
              }}
            >
              {data.module.code}
            </div>
            <div
              style={{
                display: "flex",
                marginTop: "5px",
                fontSize: "10px",
                color: INK_FAINT,
              }}
            >
              {data.lectureDate}
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: "18px",
            marginTop: "26px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <div
              style={{
                display: "flex",
                fontSize: "11px",
                fontWeight: 700,
                letterSpacing: "2.2px",
                textTransform: "uppercase",
                color: art.base,
              }}
            >
              {clampText(data.module.title, 60)}
            </div>
            <MathText
              text={clampText(data.title, 88)}
              size={58}
              weight={700}
              lineHeight={1.03}
              style={{ marginTop: "9px", letterSpacing: "-2px" }}
            />
            <MathText
              text={clampText(data.subtitle, 170)}
              size={20}
              color={INK_SOFT}
              lineHeight={1.42}
              maxWidth={940}
              style={{ marginTop: "11px" }}
            />
          </div>

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={buildSubjectMark(art)}
            width={132}
            height={132}
            alt=""
            style={{ flexShrink: 0, marginTop: "2px" }}
          />
        </div>

        <div
          style={{
            display: "flex",
            marginTop: "15px",
            borderLeft: `3px solid ${art.accent}`,
            paddingLeft: "13px",
            maxWidth: "960px",
          }}
        >
          <MathText
            text={clampText(data.overview, 300)}
            size={15.5}
            color={INK_SOFT}
            lineHeight={1.5}
          />
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "14px",
            marginTop: "12px",
            fontSize: "10px",
            color: INK_FAINT,
          }}
        >
          <span>{sections.length} topics</span>
          <span>·</span>
          <span>
            {data.workedExampleCount} worked example
            {data.workedExampleCount === 1 ? "" : "s"}
          </span>
          <span>·</span>
          <span>
            {data.practiceCount} practice question
            {data.practiceCount === 1 ? "" : "s"}
          </span>
          <span>·</span>
          <span>{data.readMinutes} min read</span>
        </div>

        <div
          style={{
            display: "flex",
            flex: 1,
            gap: "26px",
            marginTop: "18px",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: "700px",
            }}
          >
            <MindMap
              art={art}
              title={data.title}
              sections={sections}
              keyPoints={data.keyPoints}
            />
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              gap: "14px",
            }}
          >
            <DonutPanel art={art} sections={sections} />
            <div
              style={{
                display: "flex",
                height: "1px",
                width: "100%",
                backgroundColor: rgba(art.base, 0.12),
              }}
            />
            <SnapshotVisual art={art} visual={data.visual} />
            <div
              style={{
                display: "flex",
                height: "1px",
                width: "100%",
                backgroundColor: rgba(art.base, 0.12),
              }}
            />
            <KeyTerms art={art} terms={data.terms} />
          </div>
        </div>

        <AtAGlance art={art} items={atAGlance} />

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: "14px",
            borderTop: `1px solid ${rgba(art.base, 0.18)}`,
            paddingTop: "11px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "20px",
            }}
          >
            <div style={{ display: "flex", fontSize: "9.5px", color: INK_FAINT }}>
              Grounded in {clampText(sourceNames || "the module books", 92)}
            </div>
            <div style={{ display: "flex", fontSize: "9.5px", color: INK_FAINT }}>
              Original AI-designed backdrop · A4 · {data.readMinutes} min read
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
