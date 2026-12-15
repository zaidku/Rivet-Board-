import {
  BarChart3,
  Briefcase,
  Bug,
  Flag,
  Folder,
  FolderOpen,
  Gauge,
  Layers,
  LayoutGrid,
  List,
  Search,
  Star,
  Users,
} from "lucide-react";
import { PROJECT_ICONS, PROJECT_TYPES, type NodeKind, type ProjectIcon } from "@/lib/work/model";
import { cn } from "@/lib/utils";

const ICONS = {
  folder: Folder,
  bug: Bug,
  users: Users,
  briefcase: Briefcase,
  flag: Flag,
  search: Search,
  list: List,
  chart: BarChart3,
  layers: Layers,
  star: Star,
} as const;

export function ProjectMark({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name as ProjectIcon] ?? Folder;
  return <Icon className={cn("size-4 shrink-0", className)} aria-hidden />;
}

export function NodeMark({ kind, open = false, className }: { kind: NodeKind; open?: boolean; className?: string }) {
  const Icon =
    kind === "folder"
      ? open
        ? FolderOpen
        : Folder
      : kind === "dashboard"
        ? Gauge
        : kind === "report"
          ? BarChart3
          : kind === "board" || kind === "table"
            ? LayoutGrid
            : kind === "tests"
              ? Search
              : kind === "bugs"
                ? Bug
                : List;
  return <Icon className={cn("size-4 shrink-0", className)} aria-hidden />;
}

const ICON_LABELS: Record<ProjectIcon, string> = {
  folder: PROJECT_TYPES.folder.label,
  bug: PROJECT_TYPES.bug.label,
  users: PROJECT_TYPES.users.label,
  briefcase: PROJECT_TYPES.briefcase.label,
  flag: PROJECT_TYPES.flag.label,
  search: PROJECT_TYPES.search.label,
  list: PROJECT_TYPES.list.label,
  chart: PROJECT_TYPES.chart.label,
  layers: PROJECT_TYPES.layers.label,
  star: PROJECT_TYPES.star.label,
};

export function IconChoices({ value, onChange, surface = "side" }: { value: ProjectIcon; onChange: (icon: ProjectIcon) => void; surface?: "side" | "page" }) {
  return (
    <div className="flex flex-wrap gap-1" role="listbox" aria-label="Project type">
      {PROJECT_ICONS.map((icon) => (
        <button
          key={icon}
          type="button"
          title={ICON_LABELS[icon]}
          aria-label={ICON_LABELS[icon]}
          aria-pressed={value === icon}
          className={cn(
            "group relative grid size-9 place-items-center rounded-sm border",
            surface === "page"
              ? value === icon
                ? "border-accent bg-accent text-accent-fg"
                : "border-line text-muted"
              : value === icon
                ? "border-accent bg-side-active text-side-fg"
                : "border-side-line text-side-muted",
          )}
          onClick={() => onChange(icon)}
        >
          <ProjectMark name={icon} />
          <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1 hidden -translate-x-1/2 rounded-sm bg-fg px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-elev group-hover:block">{ICON_LABELS[icon]}</span>
        </button>
      ))}
    </div>
  );
}
