import { toaster, useQuickAccessVisible } from "@decky/api";
import { DialogButton, Focusable, PanelSection, PanelSectionRow, showModal } from "@decky/ui";
import { ReactNode, useState } from "react";
import { FaExclamationTriangle } from "react-icons/fa";
import { cancelJob, Cartridge, Drive, installAgent, Job, State } from "./api";
import { CartCard, muted, speedText } from "./components";
import { BLANK_SHELL, CartridgeCard, gb, GameArt, GameTile, inkFor, KIT_CSS, MoreTile, progressTrack, shellOf } from "./kit";
import { AllGamesModal, CartridgeModal, FormatModal, GameModal, doEject } from "./modals";
import { cancelSteamMove, listedGames, portraitURL, useSteamMove } from "./steam";
import { errorText, fmtBytes, refresh, useCartridgeState } from "./store";

const AMBER = "#f0b357";

function Notice({ children }: { children: ReactNode }) {
  return (
    <div style={{ ...muted, display: "flex", gap: 8, alignItems: "flex-start", color: "#f6d29e", marginTop: 10 }}>
      <FaExclamationTriangle style={{ color: AMBER, flex: "none", marginTop: 2 }} size={12} />
      <div>{children}</div>
    </div>
  );
}

// ---- the background service -----------------------------------------------------------------------------

function ServiceNotice({ state }: { state: State }) {
  const [busy, setBusy] = useState(false);
  const { agent } = state;
  const outdated = agent.installed && (agent.version ?? 1) < (agent.bundled ?? 1);
  if (agent.installed && agent.running && !outdated) return null;
  const heading = !agent.installed ? "Set up Game Cartridges" : outdated ? "Service update available" : "Cartridge service stopped";
  const text = !agent.installed
    ? "The service keeps your Steam library in sync. It runs under your account even when Decky is closed."
    : outdated
      ? `Update the cartridge service from version ${agent.version ?? 1} to ${agent.bundled}.`
      : "Start the service to show cartridge games in Steam.";
  return (
    <PanelSection>
      <PanelSectionRow>
        <div style={{ fontSize: 15, fontWeight: 700, color: "#fff" }}>{heading}</div>
        <div style={{ ...muted, marginTop: 4 }}>{text}</div>
        <DialogButton
          style={{ marginTop: 12, height: 36 }}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const output = await installAgent();
              const message = output.trim().split("\n").pop();
              toaster.toast({ title: "Game Cartridges", body: message || "Cartridge service ready" });
            } catch (e) {
              toaster.toast({ title: "Could not install the service", body: errorText(e) });
            }
            setBusy(false);
            refresh();
          }}
        >
          {busy ? "Setting up…" : !agent.installed ? "Install service" : outdated ? "Update service" : "Start service"}
        </DialogButton>
      </PanelSectionRow>
    </PanelSection>
  );
}

// ---- transfers ------------------------------------------------------------------------------------------

const VERBS: Record<Job["kind"], [string, string]> = {
  copy: ["Copying", "Copied"],
  move: ["Moving", "Moved"],
  remove: ["Removing", "Removed"],
  format: ["Making cartridge", "Cartridge ready"],
};

function timeLeft(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  if (h) return `${h} h ${m} min left`;
  if (m) return `${m} min ${String(r).padStart(2, "0")} s left`;
  return `${r} s left`;
}

function Transfer({ job, art }: { job: Job; art: string | null }) {
  const running = job.state === "running" || job.state === "queued";
  const failed = job.state === "failed";
  const [doing, did] = VERBS[job.kind];
  const steam = job.id === "steam-move";
  const copying = running && (steam ? job.message === "Moving files" : job.total > 0 && job.message === "Copying files");
  const pct =
    job.state === "done" ? 100 : copying ? Math.min(99, job.percent ?? Math.floor((job.done / Math.max(1, job.total)) * 100)) : null;
  const route = job.kind === "remove" ? `from ${job.src_name}` : job.kind === "format" ? job.src_name : `${job.src_name} → ${job.dst_name}`;
  let status: ReactNode;
  if (failed) status = job.error ?? "Failed";
  else if (job.state === "done") status = job.message;
  else if (job.state === "queued") status = "Waiting for the previous transfer";
  else if (copying && job.total > 0) {
    status = (
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "2px 8px" }}>
        <span>{fmtBytes(job.done)} of {fmtBytes(job.total)}</span>
        {job.rate ? <span>{fmtBytes(job.rate)}/s · {timeLeft((job.total - job.done) / job.rate)}</span> : null}
      </div>
    );
  } else if (copying) status = "Steam is moving the files…";
  else status = `${job.message}…`;
  return (
    <PanelSectionRow>
      <div style={{ background: "rgba(255,255,255,.055)", borderRadius: 8, padding: 12 }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {art && <div className="gc-tile" style={{ width: 38, flex: "none" }}><GameArt art={art} /></div>}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="gc-split" style={{ ...muted, fontWeight: 700, color: failed ? AMBER : job.state === "done" ? "#a5df86" : "#87ceff" }}>
              <span>{failed ? `${doing} failed` : job.state === "done" ? did : job.state === "queued" ? "Queued" : doing}</span>
              {pct !== null && <span style={{ fontVariantNumeric: "tabular-nums" }}>{pct}%</span>}
            </div>
            <div className="gc-game-title" style={{ WebkitLineClamp: 2, margin: "2px 0" }}>
              {job.subject ?? job.title}
            </div>
            <div style={{ ...muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{route}</div>
          </div>
        </div>
        {!failed && (
          <div role="progressbar" aria-label={job.title} aria-valuenow={pct ?? undefined} style={{ ...progressTrack, marginTop: 12 }}>
            <div
              style={{
                height: "100%",
                width: pct === null ? "35%" : `${pct}%`,
                background: job.state === "done" ? "#5ba32b" : "#1a9fff",
                borderRadius: 2,
                transition: "width .8s linear",
                animation: pct === null ? "gc-slide 1.4s ease-in-out infinite" : undefined,
              }}
            />
          </div>
        )}
        <div style={{ ...muted, marginTop: 8, color: failed ? "#ffc2ba" : muted.color, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>
          {status}
        </div>
        {running && job.kind !== "format" && (
          <DialogButton style={{ marginTop: 12, height: 36, padding: 0 }} onClick={() => (steam ? cancelSteamMove() : cancelJob(job.id).then(refresh))}>
            Cancel
          </DialogButton>
        )}
      </div>
    </PanelSectionRow>
  );
}

// ---- a cartridge ----------------------------------------------------------------------------------------

const TILES = 8;

function CartridgeBlock({ cart, jobs }: { cart: Cartridge; jobs: Job[] }) {
  const ink = inkFor(shellOf(cart));
  const slow = !!cart.speed && cart.speed <= 480;
  const games = listedGames(cart);
  const shown = games.length > TILES ? games.slice(0, TILES - 1) : games;
  const singleGame = games.length === 1 ? games[0] : undefined;
  const detail = singleGame && (singleGame.size === null ? "Manage game" : fmtBytes(singleGame.size));
  const columns = games.length <= 3 ? games.length : games.length === 5 || games.length === 6 ? 3 : 4;
  const gridTemplateColumns = singleGame ? "1fr" : `repeat(${columns}, minmax(0, 72px))`;
  return (
    <PanelSection>
      <PanelSectionRow>
        <CartCard cart={cart}>
          {games.length ? (
            <Focusable className="gc-games" style={{ gridTemplateColumns }}>
              {shown.map((game) => {
                const job = jobs.find((j) => j.game === game.id && (j.state === "running" || j.state === "queued"));
                const pct = !job
                  ? undefined
                  : job.percent !== undefined
                    ? `${job.percent}%`
                    : job.total
                      ? `${Math.floor((job.done / job.total) * 100)}%`
                      : "…";
                return (
                  <GameTile
                    key={game.id}
                    art={portraitURL(game.appid)}
                    title={game.title}
                    detail={detail}
                    note={pct ?? (!game.present ? (game.kind === "steam" ? "Not installed" : "Missing") : undefined)}
                    onActivate={() => showModal(<GameModal gameId={game.id} from={cart.mount} />)}
                  />
                );
              })}
              {shown.length < games.length && (
                <MoreTile count={games.length - shown.length} onActivate={() => showModal(<AllGamesModal mount={cart.mount} />)} />
              )}
            </Focusable>
          ) : (
            <div style={{ fontSize: 12, color: ink.muted, lineHeight: 1.4 }}>
              {cart.home ? "Games you move here play without a cartridge." : "Select a game on another drive and choose Move to put it here."}
            </div>
          )}
        </CartCard>
        {slow && <Notice>This drive is running at USB 2 speed or slower. Try a USB 3 port and cable for faster loading.</Notice>}
        <Focusable className="gc-actions" flow-children="right">
          <DialogButton onClick={() => showModal(<CartridgeModal mount={cart.mount} />)}>Manage</DialogButton>
          {!cart.home && <DialogButton onClick={() => doEject(cart)}>Eject</DialogButton>}
        </Focusable>
      </PanelSectionRow>
    </PanelSection>
  );
}

function BlankBlock({ drive }: { drive: Drive }) {
  const data = drive.partitions.filter((p) => p.fstype);
  return (
    <PanelSection>
      <PanelSectionRow>
        <CartridgeCard
          name={drive.model}
          shell={BLANK_SHELL}
          kind="blank"
          tag={[gb(drive.size), speedText(drive.speed)].filter(Boolean).join(" · ")}
          labelHeight={48}
        >
          <div style={{ ...muted, textAlign: "center", color: "#d2d7e2", overflowWrap: "anywhere" }}>
            {data.length ? data.map((p) => p.label || p.fstype).join(" · ") : "No file system detected"}
          </div>
        </CartridgeCard>
        <Notice>Making a cartridge erases this drive.</Notice>
        <Focusable className="gc-actions" flow-children="right">
          <DialogButton onClick={() => showModal(<FormatModal drive={drive} />)}>Make cartridge…</DialogButton>
        </Focusable>
      </PanelSectionRow>
    </PanelSection>
  );
}

// ---- the panel ------------------------------------------------------------------------------------------

export function QuickPanel() {
  const visible = useQuickAccessVisible();
  const state = useCartridgeState(visible ? 4000 : 0);
  const steamMove = useSteamMove();
  if (!state) {
    return (
      <PanelSection>
        <PanelSectionRow>
          <div style={muted}>Reading cartridges…</div>
        </PanelSectionRow>
      </PanelSection>
    );
  }
  const usb = state.cartridges.filter((c) => !c.home);
  const home = state.cartridges.find((c) => c.home);
  // Running jobs, plus finished ones for a little while (failures longer, so the reason can be read).
  const all = steamMove ? [...state.jobs, steamMove] : state.jobs;
  const jobs = all.filter((j) => j.age === null || (j.state === "failed" ? j.age < 600 : j.state !== "cancelled" && j.age < 20));
  const artFor = (job: Job) => {
    const game = state.cartridges.flatMap((c) => c.games).find((g) => g.id === job.game);
    return game ? portraitURL(game.appid) : null;
  };
  return (
    <>
      <style>{KIT_CSS + "@keyframes gc-slide { from { margin-left: -35%; } to { margin-left: 100%; } }"}</style>
      <ServiceNotice state={state} />
      {jobs.length > 0 && (
        <PanelSection>
          {jobs.map((job) => (
            <Transfer key={job.id} job={job} art={artFor(job)} />
          ))}
        </PanelSection>
      )}
      {usb.map((cart) => (
        <CartridgeBlock key={cart.mount} cart={cart} jobs={all} />
      ))}
      {state.drives.map((drive) => (
        <BlankBlock key={drive.dev} drive={drive} />
      ))}
      {usb.length === 0 && state.drives.length === 0 && (
        <PanelSection>
          <PanelSectionRow>
            <div style={muted}>Connect a cartridge to see its games, or plug in a spare USB SSD to make one.</div>
          </PanelSectionRow>
        </PanelSection>
      )}
      {home && <CartridgeBlock cart={home} jobs={all} />}
    </>
  );
}
