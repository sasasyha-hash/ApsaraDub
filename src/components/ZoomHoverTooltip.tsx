import React, { useEffect, useState } from "react";

export type ZoomTooltipAccent = "amber" | "emerald" | "sky" | "rose" | "violet" | "slate";

export interface ZoomTooltipContent {
  section?: string;
  title: string;
  detail?: string;
  accent?: ZoomTooltipAccent;
  icon?: React.ComponentType<{ className?: string }>;
}

interface ZoomHoverTooltipProps {
  anchor: { x: number; y: number } | null;
  content: ZoomTooltipContent | null;
  placement?: "bottom" | "top";
}

const ACCENT_CLASSES: Record<
  ZoomTooltipAccent,
  { droplet: string; iconBox: string; detail: string; dot: string }
> = {
  amber: {
    droplet: "water-droplet-amber border-amber-300/50",
    iconBox: "bg-amber-400/20 text-amber-200 border-amber-300/45",
    detail: "text-amber-200",
    dot: "bg-amber-300/80",
  },
  emerald: {
    droplet: "water-droplet-emerald border-emerald-300/50",
    iconBox: "bg-emerald-400/20 text-emerald-200 border-emerald-300/45",
    detail: "text-emerald-200",
    dot: "bg-emerald-300/80",
  },
  sky: {
    droplet: "water-droplet-sky border-sky-300/55",
    iconBox: "bg-sky-400/20 text-sky-200 border-sky-300/45",
    detail: "text-sky-200",
    dot: "bg-sky-300/85",
  },
  violet: {
    droplet: "water-droplet-violet border-violet-300/50",
    iconBox: "bg-violet-400/20 text-violet-200 border-violet-300/45",
    detail: "text-violet-200",
    dot: "bg-violet-300/80",
  },
  rose: {
    droplet: "water-droplet-rose border-rose-300/50",
    iconBox: "bg-rose-400/20 text-rose-200 border-rose-300/45",
    detail: "text-rose-200",
    dot: "bg-rose-300/80",
  },
  slate: {
    droplet: "water-droplet-slate border-sky-200/45",
    iconBox: "bg-sky-300/15 text-sky-100 border-sky-200/35",
    detail: "text-sky-100/90",
    dot: "bg-sky-200/80",
  },
};

export const CircularDropletCrown: React.FC<{
  offsetPx?: number;
  placement?: "top" | "bottom";
}> = ({ offsetPx = 0, placement = "top" }) => {
  const isBottom = placement === "bottom";
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 13"
      width="64"
      height="13"
      style={{ left: `calc(50% + ${offsetPx}px)` }}
      className={`pointer-events-none absolute -translate-x-1/2 z-[2] overflow-visible ${
        isBottom ? "-bottom-[11px] rotate-180" : "-top-[11px]"
      }`}
    >
      <path
        d="M 0 13 L 0 11.5 C 14 11.5, 18 1.2, 32 1.2 C 46 1.2, 50 11.5, 64 11.5 L 64 13 Z"
        className="water-droplet-crown-fill"
      />
      <path
        d="M 0 11.5 C 14 11.5, 18 1.2, 32 1.2 C 46 1.2, 50 11.5, 64 11.5"
        fill="none"
        strokeWidth="1"
        strokeLinecap="round"
        className="water-droplet-crown-stroke"
      />
    </svg>
  );
};

export const ZoomHoverTooltip: React.FC<ZoomHoverTooltipProps> = ({
  anchor,
  content,
  placement = "bottom",
}) => {
  const [isCompactViewport, setIsCompactViewport] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    setDismissed(false);
  }, [anchor?.x, anchor?.y, content?.title]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncViewport = () => {
      const compact =
        window.innerWidth < 768 ||
        Boolean(window.matchMedia?.("(hover: none) and (pointer: coarse)").matches);
      setIsCompactViewport(compact);
    };
    const handleDismiss = () => setDismissed(true);
    syncViewport();
    window.addEventListener("resize", syncViewport);
    document.addEventListener("pointerdown", handleDismiss, true);
    window.addEventListener("scroll", handleDismiss, true);
    return () => {
      window.removeEventListener("resize", syncViewport);
      document.removeEventListener("pointerdown", handleDismiss, true);
      window.removeEventListener("scroll", handleDismiss, true);
    };
  }, []);

  if (!anchor || !content || isCompactViewport || dismissed) return null;

  const palette = ACCENT_CLASSES[content.accent || "sky"];
  const Icon = content.icon;
  const clampedX =
    typeof window !== "undefined"
      ? Math.min(window.innerWidth - 140, Math.max(140, anchor.x))
      : anchor.x;

  // Keep the smooth circular dome aligned with the hovered button even when clamped near screen edges
  const tipOffsetPx = Math.max(-56, Math.min(56, anchor.x - clampedX));
  const isTop = placement === "top";

  return (
    <div
      role="tooltip"
      data-manual-droplet="true"
      style={{ left: `${clampedX}px`, top: `${anchor.y}px` }}
      className={`fixed z-[130] pointer-events-none ${
        isTop ? "animate-droplet-pop-up" : "animate-tooltip-zoom-out"
      }`}
    >
      <div
        className={`water-droplet-card ${palette.droplet} pl-3.5 pr-5 py-2.5 min-w-[168px] max-w-[280px]`}
      >
        {/* Smooth circular arc connector matching the hovered circular button */}
        <CircularDropletCrown
          offsetPx={tipOffsetPx}
          placement={isTop ? "bottom" : "top"}
        />

        {/* Decorative crystal micro-droplet glints */}
        <span
          aria-hidden="true"
          className={`absolute -top-1.5 right-8 w-2 h-2 rounded-full ${palette.dot} blur-[0.2px] shadow-[0_0_8px_rgba(186,230,253,0.9)] animate-micro-drop`}
        />

        <div className="relative z-[1] flex items-center gap-2.5">
          {Icon && (
            <div
              className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 shadow-[inset_0_1px_3px_rgba(255,255,255,0.45)] ${palette.iconBox}`}
            >
              <Icon className="w-3.5 h-3.5" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            {content.section && (
              <div className="text-[10px] font-medium text-sky-200/75 truncate">
                {content.section}
              </div>
            )}
            <div className="text-xs font-semibold text-white leading-snug drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
              {content.title}
            </div>
            {content.detail && (
              <div className={`text-[10.5px] mt-0.5 leading-snug ${palette.detail}`}>
                {content.detail}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export function getAnchorFromElement(el: HTMLElement): { x: number; y: number } {
  const rect = el.getBoundingClientRect();
  return {
    x: rect.left + rect.width / 2,
    y: rect.bottom + 12,
  };
}
