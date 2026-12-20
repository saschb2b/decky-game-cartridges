// One visual idea, used everywhere: a cartridge is a card moulded like a cartridge. Its plastic is the
// shell colour, grip ridges sit at the top, the label sticker carries the cover art and the name, the
// games sit on the plastic below it, and the edge connector closes the bottom. Everything else
// (buttons, text, focus) stays Steam's own.
import { Focusable } from "@decky/ui";
import { CSSProperties, ReactNode, useEffect, useState } from "react";
import type { Cartridge } from "./api";

export const SHELLS: { name: string; hex: string }[] = [
  { name: "Graphite", hex: "#33363d" },
  { name: "Bone", hex: "#cdc6b6" },
  { name: "Ice", hex: "#8eafc4" },
  { name: "Moss", hex: "#4d765a" },
  { name: "Grape", hex: "#5c4a87" },
  { name: "Brick", hex: "#a9453a" },
  { name: "Mustard", hex: "#c99a36" },
  { name: "Ocean", hex: "#2e5a86" },
];

export const HOME_SHELL = "#2b2e34";
export const BLANK_SHELL = "#3a3d44";

export function shellOf(cart: Pick<Cartridge, "id" | "color" | "home">): string {
  if (cart.color) return cart.color;
  if (cart.home) return HOME_SHELL;
  const sum = [...(cart.id || "x")].reduce((a, c) => a + c.charCodeAt(0), 0);
  return SHELLS[sum % SHELLS.length].hex;
}

/** Text and line colours that read on a given plastic. */
export function inkFor(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5;
  return light
    ? { text: "#12151a", muted: "rgba(0,0,0,.78)", track: "rgba(0,0,0,.16)", fill: "rgba(0,0,0,.68)", ridge: "rgba(0,0,0,.22)", light }
    : { text: "#fff", muted: "rgba(255,255,255,.84)", track: "rgba(255,255,255,.18)", fill: "rgba(255,255,255,.86)", ridge: "rgba(0,0,0,.38)", light };
}

const CHAMFER = 16;
const BEVEL = 4;

// ---- the cartridge card ---------------------------------------------------------------------------------

export type CardProps = {
  name: string;
  shell: string;
  /** Label art; several images become a slideshow. */
  art?: string | string[] | null;
  /** Right side of the label strip, e.g. "USB 3". */
  tag?: ReactNode;
  /** A blank drive (no label yet), or the machine's own storage (no connector, power light). */
  kind?: "cartridge" | "blank" | "home";
  /** Free space line and bar; omitted when free is undefined. */
  free?: number;
  total?: number;
  children?: ReactNode;
  width?: number | string;
  labelHeight?: number;
};

export function CartridgeCard({
  name,
  shell,
  art,
  tag,
  kind = "cartridge",
  free,
  total,
  children,
  width = "100%",
  labelHeight = art?.length ? 104 : 68,
}: CardProps) {
  const ink = inkFor(shell);
  const removable = kind !== "home";
  const clip = removable
    ? `polygon(${BEVEL}px 0, calc(100% - ${CHAMFER}px) 0, 100% ${CHAMFER}px, 100% calc(100% - ${BEVEL}px), calc(100% - ${BEVEL}px) 100%, ${BEVEL}px 100%, 0 calc(100% - ${BEVEL}px), 0 ${BEVEL}px)`
    : undefined;
  return (
    <div style={{ width, filter: "drop-shadow(0 4px 7px rgba(0,0,0,.32))" }}>
      <div
        style={{
          position: "relative",
          background: `linear-gradient(180deg, rgba(255,255,255,${ink.light ? 0.16 : 0.07}), rgba(255,255,255,0) 40%, rgba(0,0,0,.14)), ${shell}`,
          clipPath: clip,
          borderRadius: removable ? 0 : 8,
          color: ink.text,
          padding: "18px 12px 0",
        }}
      >
        {/* grip ridges */}
        <div
          style={{
            position: "absolute",
            top: 5,
            left: 12,
            width: "34%",
            height: 8,
            background: `repeating-linear-gradient(180deg, ${ink.ridge} 0 1.5px, transparent 1.5px 3.2px)`,
            borderRadius: 1,
          }}
        />
        {kind === "home" && (
          <div
            style={{ position: "absolute", top: 6, right: 12, width: 6, height: 6, borderRadius: 3, background: "#6ee7c8", boxShadow: "0 0 6px #6ee7c8" }}
          />
        )}
        <Label name={name} art={art} tag={tag} kind={kind} height={labelHeight} shell={shell} />
        {free !== undefined && total !== undefined && (
          <div style={{ marginTop: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, lineHeight: "16px", color: ink.muted, fontVariantNumeric: "tabular-nums" }}>
              <span>
                <b style={{ color: ink.text, fontWeight: 700 }}>{gb(free)}</b> free
              </span>
              <span>{gb(total)} total</span>
            </div>
            <div style={{ ...progressTrack, background: ink.track, marginTop: 6 }}>
              <div
                style={{ height: 4, width: `${total ? Math.min(100, ((total - free) / total) * 100) : 0}%`, background: ink.fill, borderRadius: 2 }}
              />
            </div>
          </div>
        )}
        {children && <div style={{ marginTop: 12 }}>{children}</div>}
        {removable ? (
          <div style={{ display: "flex", justifyContent: "center", marginTop: 10 }}>
            <div
              style={{
                width: "62%",
                height: 7,
                background: "rgba(0,0,0,.55)",
                borderRadius: "2px 2px 0 0",
                padding: "2px 4px 0",
                boxSizing: "border-box",
              }}
            >
              <div style={{ height: "100%", background: "repeating-linear-gradient(90deg, #c9a450 0 2.5px, transparent 2.5px 5px)" }} />
            </div>
          </div>
        ) : (
          <div style={{ height: 12 }} />
        )}
      </div>
    </div>
  );
}

function Label({
  name,
  shell,
  art,
  tag,
  kind,
  height,
}: {
  name: string;
  shell: string;
  art?: string | string[] | null;
  tag?: ReactNode;
  kind: CardProps["kind"];
  height: number;
}) {
  if (kind === "blank") {
    return (
      <div
        style={{
          minHeight: height + 16,
          padding: "10px 12px",
          textAlign: "center",
          overflowWrap: "anywhere",
          borderRadius: 5,
          border: "1.5px dashed rgba(255,255,255,.3)",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 4,
          color: "rgba(255,255,255,.7)",
        }}
      >
        <div style={{ fontSize: 14, fontWeight: 700, color: "#fff", lineHeight: 1.25 }}>{name}</div>
        {tag && <div style={{ fontSize: 12, fontVariantNumeric: "tabular-nums" }}>{tag}</div>}
      </div>
    );
  }
  return (
    <div style={{ borderRadius: 5, overflow: "hidden", background: "#efe9dd", boxShadow: "0 0 0 1px rgba(0,0,0,.28), 0 1px 0 rgba(255,255,255,.12)" }}>
      {art?.length ? (
        <LabelArt images={typeof art === "string" ? [art] : art} height={height} shell={shell} />
      ) : kind === "cartridge" && (
        <div style={{ height }}><LabelPrint shell={shell} /></div>
      )}
      <div style={{ height: kind === "home" ? 36 : 30, display: "flex", alignItems: "center", gap: 8, padding: "0 10px", color: "#17181b" }}>
        <div
          style={{
            flex: 1,
            minWidth: 0,
            fontSize: kind === "home" ? 16 : 14,
            fontWeight: 800,
            letterSpacing: "0.03em",
            textTransform: "uppercase",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {name || "Untitled"}
        </div>
        {tag && <div style={{ flex: "none", fontSize: 11, fontWeight: 700, color: "#625e55", letterSpacing: "0.04em" }}>{tag}</div>}
      </div>
    </div>
  );
}

const SLIDE_SECONDS = 6;

/** A two-tone landscape printed in the shell colour until artwork is available. */
function LabelPrint({ shell }: { shell: string }) {
  return (
    <svg aria-hidden="true" width="100%" height="100%" viewBox="0 0 240 160" preserveAspectRatio="xMidYMid slice" style={{ display: "block" }}>
      <rect width="240" height="160" fill="#efe9dd" />
      <rect width="240" height="160" fill={shell} opacity=".22" />
      <circle cx="162" cy="61" r="32" fill="#fff1bc" />
      <path d="M0 81 40 56 68 70 114 37 184 90 224 54 240 65V160H0Z" fill={shell} opacity=".55" />
      <path d="M0 104 61 74 119 110 192 67 240 98V160H0Z" fill={shell} />
      <path d="M0 92 70 126 116 118 160 132 240 97V160H0Z" fill="#101825" opacity=".65" />
    </svg>
  );
}

function LabelArt({ images, height, shell }: { images: string[]; height: number; shell: string }) {
  const [index, setIndex] = useState(0);
  const key = images.join("|");
  useEffect(() => {
    setIndex(0);
    if (images.length < 2) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % images.length), SLIDE_SECONDS * 1000);
    return () => window.clearInterval(timer);
  }, [key]);
  // Keep the next slide ready for the crossfade without loading the entire library.
  const current = index % images.length;
  const slides = new Set([current, (current + 1) % images.length, (current + images.length - 1) % images.length]);
  return (
    <div style={{ height, position: "relative", background: "#111", overflow: "hidden" }}>
      <LabelPrint shell={shell} />
      {[...slides].map((i) => (
        <img
          key={images[i]}
          src={images[i]}
          alt=""
          onError={(event) => { event.currentTarget.hidden = true; }}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            opacity: i === current ? 1 : 0,
            transition: "opacity 1.2s ease",
          }}
        />
      ))}
      {images.length > 1 && (
        <div className="gc-slide-position">
          {images.length > 7 ? `${current + 1} / ${images.length}` : images.map((src, i) => (
            <div
              key={src}
              style={{
                width: 5,
                height: 5,
                borderRadius: 3,
                background: i === current ? "#fff" : "rgba(255,255,255,.4)",
                boxShadow: "0 0 2px rgba(0,0,0,.6)",
                transition: "background .6s",
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function gb(bytes: number | null | undefined) {
  if (bytes === null || bytes === undefined) return "…";
  if (bytes >= 1e12) return `${(bytes / 1e12).toFixed(2)} TB`;
  if (bytes >= 1e11) return `${Math.round(bytes / 1e9)} GB`;
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  return `${Math.round(bytes / 1e6)} MB`;
}

// ---- small pieces ---------------------------------------------------------------------------------------

/** A cartridge as a small icon in its shell colour, for lists. */
export function CartGlyph({ shell, home, size = 22 }: { shell: string; home?: boolean; size?: number }) {
  if (home) {
    return (
      <svg width={size} height={size * 1.27} viewBox="0 0 22 28" style={{ flex: "none" }}>
        <rect x="1" y="6" width="20" height="16" rx="2.5" fill={HOME_SHELL} stroke="rgba(255,255,255,.25)" />
        <rect x="6" y="9" width="10" height="2" rx="1" fill="#0c0d0f" />
        <circle cx="5" cy="17" r="1.3" fill="#6ee7c8" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size * 1.27} viewBox="0 0 22 28" style={{ flex: "none" }}>
      <path d="M2 0.5 H17.5 L21.5 4.5 V26.5 Q21.5 27.5 20.5 27.5 H1.5 Q0.5 27.5 0.5 26.5 V2 Q0.5 0.5 2 0.5 Z" fill={shell} stroke="rgba(0,0,0,.35)" />
      <rect x="3" y="5" width="16" height="15" rx="1.5" fill="#efe9dd" />
      <rect x="3" y="5" width="16" height="10" rx="1.5" fill="rgba(0,0,0,.28)" />
      <rect x="5" y="23.5" width="12" height="4" fill="#c9a450" opacity="0.9" />
    </svg>
  );
}

export function GameArt({ art, title = "" }: { art: string | null; title?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (art && art !== failed) return <img src={art} alt={title} onError={() => setFailed(art)} />;
  if (!title) return <LabelPrint shell="#45658a" />;
  return (
    <div className="gc-tile-fallback">
      <LabelPrint shell="#45658a" />
      <div className="gc-tile-name">{title}</div>
    </div>
  );
}

type GameTileProps = {
  art: string | null;
  title: string;
  onActivate: () => void;
  note?: string;
  detail?: string;
};

export function GameTile({ art, title, onActivate, note, detail }: GameTileProps) {
  const actions = { onActivate, onClick: onActivate, onOKActionDescription: "Manage game", "aria-label": title };
  if (detail) {
    return (
      <Focusable className="gc-single" {...actions}>
        <div className="gc-tile"><GameArt art={art} /></div>
        <div style={{ minWidth: 0 }}>
          <div className="gc-game-title">{title}</div>
          <div style={{ fontSize: 12, marginTop: 4, color: "#cbd2e0" }}>{note ?? detail}</div>
        </div>
      </Focusable>
    );
  }
  return (
    <Focusable className="gc-tile" {...actions}>
      <GameArt art={art} title={title} />
      {note && <div className="gc-tile-note">{note}</div>}
    </Focusable>
  );
}

/** The last tile of a long list: how many more games there are; opens the full list. */
export function MoreTile({ count, onActivate }: { count: number; onActivate: () => void }) {
  return (
    <Focusable className="gc-tile gc-tile-more" onActivate={onActivate} onClick={onActivate}>
      <div>+{count}</div>
      <div style={{ fontSize: 10, fontWeight: 600, opacity: 0.75 }}>more</div>
    </Focusable>
  );
}

export function Swatches({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  return (
    <Focusable className="gc-palette" role="radiogroup" aria-label="Shell colour" flow-children="right">
      {SHELLS.map((s) => (
        <Focusable
          key={s.hex}
          role="radio"
          aria-checked={value === s.hex}
          aria-label={s.name}
          onOKActionDescription={s.name}
          className={`gc-swatch${value === s.hex ? " gc-swatch-on" : ""}`}
          onActivate={() => onChange(s.hex)}
          onClick={() => onChange(s.hex)}
          style={{ background: s.hex, color: inkFor(s.hex).text }}
        >
          {value === s.hex && (
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16">
              <path d="m3 8 3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </Focusable>
      ))}
    </Focusable>
  );
}

export const shellName = (hex: string) => SHELLS.find((s) => s.hex === hex)?.name ?? "Custom";

export const KIT_CSS = `
.gc-games { display: grid; justify-content: center; gap: 8px; }
.gc-all { display: grid; grid-template-columns: repeat(auto-fill, minmax(62px, 1fr)); gap: 12px 10px; padding: 6px; margin: 14px -6px 0; }
.gc-slide-position { position: absolute; right: 6px; bottom: 6px; display: flex; align-items: center; gap: 4px;
  padding: 4px 6px; border-radius: 12px; background: rgba(0,0,0,.52); color: white; font-weight: 600; font-size: 10px; line-height: 1; font-variant-numeric: tabular-nums; }
.gc-tile { position: relative; min-width: 0; aspect-ratio: 2 / 3; border-radius: 5px; overflow: hidden; background: #222939;
  box-shadow: 0 1px 3px rgba(0,0,0,.4); transition: transform .12s ease, box-shadow .12s ease; }
.gc-tile img { width: 100%; height: 100%; object-fit: cover; display: block; }
.gc-single { display: flex; align-items: center; gap: 12px; background: rgba(15,18,28,.76); padding: 8px; border-radius: 6px; }
.gc-single > .gc-tile { flex: 0 0 44px; }
.gc-game-title { font-size: 14px; font-weight: 700; line-height: 1.25; color: white; overflow-wrap: anywhere;
  display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.gc-tile.gpfocus, .gc-tile:focus-visible { transform: scale(1.05); }
.gc-tile.gpfocus, .gc-tile:focus-visible, .gc-single.gpfocus, .gc-single:focus-visible { z-index: 1;
  box-shadow: 0 0 0 2px #fff, 0 0 0 4px rgba(0,0,0,.55), 0 6px 14px rgba(0,0,0,.4); }
.gc-tile-fallback { position: absolute; inset: 0; background: #172437; }
.gc-tile-fallback svg { height: 56%; mask-image: linear-gradient(black 55%, transparent); }
.gc-tile-name { position: absolute; bottom: 6%; left: 8%; right: 8%; display: -webkit-box; -webkit-line-clamp: 4;
  -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; font-weight: 700; font-size: 10px; line-height: 1.15; color: white; }
.gc-tile-fallback:has(+ .gc-tile-note) .gc-tile-name { bottom: 36%; -webkit-line-clamp: 2; }
.gc-tile-note { position: absolute; left: 0; right: 0; bottom: 0; padding: 3px; background: rgba(0,0,0,.8); color: #fff;
  font-size: 10px; line-height: 1.1; font-weight: 700; text-align: center; font-variant-numeric: tabular-nums; }
.gc-tile-more { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
  background: rgba(15,18,28,.38); color: white; font-size: 18px; font-weight: 800; font-variant-numeric: tabular-nums; }
.gc-palette { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 10px; padding: 4px; justify-items: center; }
.gc-swatch { display: grid; place-items: center; width: 100%; max-width: 32px; aspect-ratio: 1; border-radius: 50%;
  box-shadow: inset 0 0 0 1px rgba(255,255,255,.2), inset 0 2px 3px rgba(255,255,255,.14); }
.gc-swatch-on { box-shadow: 0 0 0 2px #1b1d22, 0 0 0 4px #bac7de; }
.gc-swatch.gpfocus, .gc-swatch:focus-visible { box-shadow: 0 0 0 2px #1b1d22, 0 0 0 4px #fff; transform: scale(1.08); }
.gc-actions { display: flex; gap: 8px; margin-top: 12px; }
.gc-actions > .DialogButton { flex: 1; min-width: 0 !important; height: 36px; padding: 0 8px; }
.gc-sheet { display: grid; grid-template-columns: minmax(0, 37%) minmax(0, 1fr); gap: 26px; align-items: center;
  overflow-wrap: anywhere; line-height: 1.35; }
.gc-poster { max-width: 196px; margin: auto; border-radius: 8px; box-shadow: 0 6px 16px rgba(0,0,0,.36); }
.gc-poster .gc-tile-name { font-size: 18px; line-height: 1.2; -webkit-line-clamp: 6; }
.gc-sheet .gc-name { display: flex; align-items: center; gap: 8px; }
.gc-sheet .gc-name > :first-child { flex: 1; margin: 0; min-width: 0; }
.gc-sheet .gc-name input { box-sizing: border-box; max-width: 100%; }
.gc-sheet .gc-actions { flex-wrap: wrap; }
.gc-sheet .gc-actions > .DialogButton { flex: 1 0 auto; width: auto; font-size: 14px; white-space: nowrap; }
.gc-destination { display: flex; flex: 1 0 auto; gap: 8px; }
.gc-destination > .DialogButton { flex: 1 0 auto; }
.gc-split { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
`;

export const progressTrack: CSSProperties = { height: 4, borderRadius: 2, background: "rgba(255,255,255,.12)", overflow: "hidden" };
