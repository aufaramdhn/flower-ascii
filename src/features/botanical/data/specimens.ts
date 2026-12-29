export type SpecimenId = "pastel" | "rose" | "daisies" | "lily";
export type RenderMode = "ascii" | "points";
export type LightingMood = "midnight" | "dusk";
export type GalleryStatus = "loading" | "ready" | "error";

export interface SpecimenMeta {
  id: SpecimenId;
  title: string;
  latin: string;
  hint: string;
  enabled: boolean;
  disabledTooltip?: string;
}

export const SPECIMENS: SpecimenMeta[] = [
  {
    id: "pastel",
    title: "Pastel Bouquet",
    latin: "Lilium, Rosa alba, Tulipa & Gypsophila",
    hint: "Hover to guide the butterflies and gently sway the petals.",
    enabled: true,
  },
  {
    id: "rose",
    title: "Glass Rose",
    latin: "Rosa vitrea",
    hint: "Hover for wind and light. Hold to shatter. Drag to orbit.",
    enabled: true,
  },
  {
    id: "daisies",
    title: "Dusk Daisies",
    latin: "Bellis vespera",
    hint: "Toggle Golden Dusk lighting to warm the bouquet petals.",
    enabled: true,
  },
  {
    id: "lily",
    title: "Lily Bouquet",
    latin: "Lilium noctis",
    hint: "Move your cursor to guide the blue butterfly around the lilies.",
    enabled: true,
  },
];
