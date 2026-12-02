import type { AccentName } from "@/lib/data";

type AccentStyle = {
  dot: string;
  bar: string;
  soft: string;
  text: string;
  border: string;
};

export const accentStyles: Record<AccentName, AccentStyle> = {
  forest: {
    dot: "bg-forest",
    bar: "bg-forest",
    soft: "bg-forest-soft",
    text: "text-forest",
    border: "border-forest/15",
  },
  ocean: {
    dot: "bg-ocean",
    bar: "bg-ocean",
    soft: "bg-ocean-soft",
    text: "text-ocean",
    border: "border-ocean/15",
  },
  clay: {
    dot: "bg-clay",
    bar: "bg-clay",
    soft: "bg-clay-soft",
    text: "text-clay",
    border: "border-clay/15",
  },
  plum: {
    dot: "bg-plum",
    bar: "bg-plum",
    soft: "bg-plum-soft",
    text: "text-plum",
    border: "border-plum/15",
  },
};
