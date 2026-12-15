export const THEMES = [
  { id: "grove", label: "Grove", note: "Green buttons" },
  { id: "citrus", label: "Citrus", note: "White page, orange buttons" },
  { id: "ocean", label: "Ocean", note: "White page, blue buttons" },
  { id: "plum", label: "Plum", note: "White page, purple buttons" },
  { id: "slate", label: "Slate", note: "Cool gray, charcoal buttons" },
] as const;

export const PANELS = [
  { id: "dark", label: "Dark" },
  { id: "light", label: "Light" },
  { id: "color", label: "Color" },
] as const;

export const SHAPES = [
  { id: "square", label: "Square" },
  { id: "soft", label: "Soft" },
  { id: "round", label: "Round" },
] as const;

export const FONTS = [
  { id: "sm", label: "Small" },
  { id: "md", label: "Normal" },
  { id: "lg", label: "Large" },
] as const;

export const WEIGHTS = [
  { id: "regular", label: "Regular" },
  { id: "medium", label: "Medium" },
  { id: "bold", label: "Bold" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];
export type PanelId = (typeof PANELS)[number]["id"];
export type ShapeId = (typeof SHAPES)[number]["id"];
export type FontId = (typeof FONTS)[number]["id"];
export type WeightId = (typeof WEIGHTS)[number]["id"];

export function readTheme(): { theme: ThemeId; panel: PanelId; shape: ShapeId; font: FontId; weight: WeightId } {
  if (typeof window === "undefined") return { theme: "grove", panel: "dark", shape: "round", font: "md", weight: "medium" };
  const theme = window.localStorage.getItem("rivet-theme");
  const panel = window.localStorage.getItem("rivet-panel");
  const shape = window.localStorage.getItem("rivet-shape");
  const font = window.localStorage.getItem("rivet-font");
  const weight = window.localStorage.getItem("rivet-weight");
  return {
    theme: THEMES.some((item) => item.id === theme) ? (theme as ThemeId) : "grove",
    panel: PANELS.some((item) => item.id === panel) ? (panel as PanelId) : "dark",
    shape: SHAPES.some((item) => item.id === shape) ? (shape as ShapeId) : "round",
    font: FONTS.some((item) => item.id === font) ? (font as FontId) : "md",
    weight: WEIGHTS.some((item) => item.id === weight) ? (weight as WeightId) : "medium",
  };
}

export function applyTheme(theme: string, panel: string, shape?: string, font?: string, weight?: string) {
  if (typeof document === "undefined") return;
  const stored = readTheme();
  const nextShape = SHAPES.some((item) => item.id === shape) ? String(shape) : stored.shape;
  const nextFont = FONTS.some((item) => item.id === font) ? String(font) : stored.font;
  const nextWeight = WEIGHTS.some((item) => item.id === weight) ? String(weight) : stored.weight;
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.panel = panel;
  document.documentElement.dataset.shape = nextShape;
  document.documentElement.dataset.font = nextFont;
  document.documentElement.dataset.weight = nextWeight;
  window.localStorage.setItem("rivet-theme", theme);
  window.localStorage.setItem("rivet-panel", panel);
  window.localStorage.setItem("rivet-shape", nextShape);
  window.localStorage.setItem("rivet-font", nextFont);
  window.localStorage.setItem("rivet-weight", nextWeight);
}
