import { FileSelectionType, openFilePicker, toaster } from "@decky/api";
import { ConfirmModal, DialogButton, Focusable, ModalRoot, showModal, TextField } from "@decky/ui";
import { CSSProperties, ReactNode, useState } from "react";
import {
  Cartridge,
  copyGame,
  Drive,
  eject,
  formatDrive,
  Holder,
  readImage,
  removeGame,
  renameCartridge,
  setColor,
  setCover,
  setSteamLibrary,
  State,
} from "./api";
import { CartCard, CartIcon, muted, sectionLabel, speedText } from "./components";
import { CartridgeCard, gb, GameArt, GameTile, KIT_CSS, SHELLS, shellName, shellOf, Swatches } from "./kit";
import { coverFromImage, listedGames, moveSteamGame, portraitURL, uninstallSteamGame, useSteamMove } from "./steam";
import { errorText, fmtBytes, refresh, startedJob, useCartridgeState } from "./store";

type ModalProps = { closeModal?: () => void };

const AMBER = "#f0b357";
const PREVIEW_HEIGHT = 156;

function fail(title: string, e: unknown) {
  toaster.toast({ title, body: errorText(e) });
}

function homeOf(state: State | null) {
  return state?.home_path.replace(/\/Games\/HomeCartridge$/, "") ?? "/home";
}

/** Asks for an image file and returns it as a 600x900 JPEG (base64), or null when cancelled. */
async function pickCover(state: State | null): Promise<string | null> {
  let picked;
  try {
    picked = await openFilePicker(FileSelectionType.FILE, homeOf(state), true, true, undefined, ["png", "jpg", "jpeg", "webp"]);
  } catch {
    return null;
  }
  const url = await readImage(picked.realpath || picked.path);
  if (!url) throw new Error("That file can't be used (PNG, JPEG or WebP under 40 MB, in your home folder or on a drive).");
  return coverFromImage(url);
}

/** Keep artwork and its actions in the same column at every dialog width. */
function Sheet({ closeModal, left, children }: ModalProps & { left: ReactNode; children: ReactNode }) {
  return (
    <ModalRoot closeModal={closeModal}>
      <style>{KIT_CSS}</style>
      <div className="gc-sheet">
        <div>{left}</div>
        <div>{children}</div>
      </div>
    </ModalRoot>
  );
}

function Title({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div style={{ overflowWrap: "anywhere" }}>
      <div style={{ fontSize: 23, fontWeight: 800, lineHeight: 1.18, color: "#fff", textWrap: "balance" }}>{children}</div>
      {sub && <div style={{ ...muted, fontSize: 13, marginTop: 6 }}>{sub}</div>}
    </div>
  );
}

const row: CSSProperties = { display: "flex", alignItems: "center", gap: 10, padding: "12px 0" };
const rule: CSSProperties = { height: 1, background: "rgba(255,255,255,.12)" };
const button: CSSProperties = { minWidth: 0, width: "auto", padding: "0 14px", height: 36, fontSize: 15 };
const panel: CSSProperties = { background: "rgba(255,255,255,.05)", borderRadius: 8, padding: "12px", overflowWrap: "anywhere" };

function Unavailable({ closeModal, title }: ModalProps & { title: string }) {
  return (
    <ModalRoot closeModal={closeModal}>
      <Title sub="Reconnect the drive and try again.">{title}</Title>
      <DialogButton style={{ marginTop: 20 }} onClick={closeModal}>Close</DialogButton>
    </ModalRoot>
  );
}

function gameCount(count: number) {
  return `${count} ${count === 1 ? "game" : "games"}`;
}

function ArtControls({ busy, onPick, onRemove }: { busy: boolean; onPick: () => void; onRemove?: () => void }) {
  return (
    <Focusable className="gc-actions">
      <DialogButton disabled={busy} onClick={onPick}>{onRemove ? "Change art…" : "Add label art…"}</DialogButton>
      {onRemove && <DialogButton disabled={busy} onClick={onRemove}>Remove art</DialogButton>}
    </Focusable>
  );
}

function ShellPicker({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  return (
    <>
      <div className="gc-split" style={{ ...sectionLabel, marginBottom: 8 }}>
        Shell colour
        <span style={{ color: "#e1e6f1", letterSpacing: 0, textTransform: "none", fontSize: 13 }}>{shellName(value)}</span>
      </div>
      <Swatches value={value} onChange={onChange} />
    </>
  );
}

// ---- eject ----------------------------------------------------------------------------------------------

/** Eject with a confirmation; when programs still use the drive, names them and offers to close them. */
export function doEject(cart: Cartridge, after?: () => void) {
  const run = async (close: boolean) => {
    try {
      const result = await eject(cart.mount, close);
      if (result.ok) {
        toaster.toast({ title: "Game Cartridges", body: `${cart.name} can be unplugged now` });
        refresh();
        after?.();
      } else askToClose(result.busy);
    } catch (e) {
      fail("Could not eject", e);
    }
  };
  const askToClose = (busy: Holder[]) => {
    const names = [...new Set(busy.map((p) => p.name))];
    const stuck = [...new Set(busy.filter((p) => !p.closable).map((p) => p.name))];
    showModal(
      <ConfirmModal
        strTitle={`${cart.name} is still in use`}
        strDescription={
          <div style={{ fontSize: 14, lineHeight: 1.5 }}>
            <div>These programs have files open on it:</div>
            <div style={{ ...panel, margin: "8px 0 12px" }}>
              {names.map((n) => (
                <div key={n} style={{ fontWeight: 700, color: "#fff" }}>
                  {n}
                </div>
              ))}
            </div>
            {stuck.length
              ? `${stuck.join(", ")} can't be closed from here. Quit it first, then eject again.`
              : "Close them and eject? A game that is still running loses unsaved progress."}
          </div>
        }
        strOKButtonText={stuck.length ? "OK" : "Close them and eject"}
        onOK={() => {
          if (!stuck.length) run(true);
        }}
      />,
    );
  };
  showModal(
    <ConfirmModal
      strTitle={`Eject ${cart.name}?`}
      strDescription="Games on this drive will be unavailable until you reconnect it."
      strOKButtonText="Eject"
      onOK={() => run(false)}
    />,
  );
}

// ---- a game: copy, move, remove ---------------------------------------------------------------------------

/** Cartridge games copy, move and remove with the plugin. Steam games move with Steam's own "Move install
 * folder" and uninstall with Steam; Steam keeps one install per game on a machine, so they don't copy. */
export function GameModal({ closeModal, gameId, from }: ModalProps & { gameId: string; from?: string }) {
  const state = useCartridgeState();
  const steamMove = useSteamMove();
  if (!state) return null;
  const copies = state.cartridges.filter((c) => c.games.some((g) => g.id === gameId));
  const active = copies.find((c) => c.games.find((g) => g.id === gameId)?.active) ?? copies[0];
  const source = copies.find((c) => c.mount === from) ?? active;
  if (!source) {
    return <Unavailable closeModal={closeModal} title="Game unavailable" />;
  }
  const game = source.games.find((g) => g.id === gameId)!;
  const steam = game.kind === "steam";
  const targets = state.cartridges.filter((c) => !copies.includes(c) && (c.home || c.exists));
  const job =
    state.jobs.find((j) => j.game === gameId && (j.state === "queued" || j.state === "running")) ??
    (steamMove?.state === "running" ? steamMove : undefined);
  const art = portraitURL(game.appid);
  const start = async (target: Cartridge, move: boolean) => {
    try {
      if (steam) {
        closeModal?.();
        await moveSteamGame(game, source, target, state);
      } else {
        startedJob(await copyGame(source.mount, gameId, target.mount, move));
        closeModal?.();
      }
    } catch (e) {
      fail(`Could not ${move ? "move" : "copy"} ${game.title}`, e);
    }
  };
  const remove = () => {
    if (steam) {
      closeModal?.();
      uninstallSteamGame(game.appid!);
      return;
    }
    showModal(
      <ConfirmModal
        strTitle={`Remove ${game.title} from ${source.name}?`}
        strDescription={
          <>
            Deletes its {fmtBytes(game.size)} of files from {source.home ? "this machine" : "the cartridge"}. Saves and settings on this machine
            stay.
            {copies.length === 1 && <div style={{ color: AMBER, marginTop: 8 }}>This is the only copy plugged in.</div>}
          </>
        }
        strOKButtonText="Remove"
        bDestructiveWarning
        onOK={async () => {
          try {
            startedJob(await removeGame(source.mount, gameId));
            closeModal?.();
          } catch (e) {
            fail(`Could not remove ${game.title}`, e);
          }
        }}
      />,
    );
  };
  const where = copies.length > 1 ? `${copies.length} drives` : source.name;
  return (
    <Sheet
      closeModal={closeModal}
      left={
        <div className="gc-tile gc-poster">
          <GameArt art={art} title={game.title} />
        </div>
      }
    >
      <Title sub={[steam && "Steam", game.size !== null && fmtBytes(game.size), where].filter(Boolean).join(" · ")}>{game.title}</Title>
      {copies.length > 1 && (
        <>
          <div style={sectionLabel}>Copies</div>
          {copies.map((c) => (
            <div key={c.mount} style={row}>
              <CartIcon cart={c} />
              <div style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 700 }}>{c.name}</div>
              {c === active && !steam && <div style={muted}>Active in Steam</div>}
            </div>
          ))}
        </>
      )}
      {job && (
        <div style={{ ...panel, marginTop: 14 }}>
          <div style={{ fontWeight: 700 }}>{job.title}</div>
          <div style={muted}>{job.message}</div>
        </div>
      )}
      <div style={sectionLabel}>{steam ? "Move to" : "Copy or move to"}</div>
      {targets.length === 0 && <div style={muted}>Plug in a cartridge to {steam ? "move" : "copy or move"} this game.</div>}
      <Focusable flow-children="down" style={targets.length ? { ...panel, padding: "0 12px" } : undefined}>
        {targets.map((t, i) => {
          const fits = game.size === null || game.size + 512e6 < t.free;
          return (
            <div key={t.mount}>
              {i > 0 && <div style={rule} />}
              <div style={{ ...row, flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, flex: "5 1 116px", minWidth: 0 }}>
                  <CartIcon cart={t} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 15, fontWeight: 700 }}>{t.name}</div>
                    <div style={{ ...muted, color: fits ? muted.color : AMBER }}>
                      {gb(t.free)} free{fits ? "" : " · not enough space"}
                    </div>
                  </div>
                </div>
                <Focusable className="gc-destination" flow-children="right">
                  {!steam && (
                    <DialogButton style={button} disabled={!!job || !fits} onClick={() => start(t, false)}>
                      Copy
                    </DialogButton>
                  )}
                  <DialogButton style={button} disabled={!!job || !fits} onClick={() => start(t, true)}>
                    Move
                  </DialogButton>
                </Focusable>
              </div>
            </div>
          );
        })}
      </Focusable>
      {steam && targets.length > 0 && (
        <div style={{ ...muted, marginTop: 8 }}>Steam keeps one installation per game on this device.</div>
      )}
      <div style={{ ...rule, margin: "20px 0 16px" }} />
      <DialogButton
        style={{ ...button, width: "100%", height: "auto", minHeight: 36, whiteSpace: "normal", lineHeight: 1.3, paddingBlock: 8 }}
        disabled={!!job}
        onClick={remove}
      >
        {steam ? `Uninstall from ${source.name}…` : `Remove from ${source.name}…`}
      </DialogButton>
    </Sheet>
  );
}

// ---- every game on a drive --------------------------------------------------------------------------------

export function AllGamesModal({ closeModal, mount }: ModalProps & { mount: string }) {
  const state = useCartridgeState();
  const cart = state?.cartridges.find((c) => c.mount === mount);
  if (!cart) return <Unavailable closeModal={closeModal} title="Drive disconnected" />;
  const games = listedGames(cart);
  return (
    <ModalRoot closeModal={closeModal}>
      <style>{KIT_CSS}</style>
      <Title sub={`${gameCount(games.length)} · ${gb(cart.free)} free`}>{cart.name}</Title>
      <Focusable className="gc-all">
        {games.map((game) => (
          <GameTile
            key={game.id}
            art={portraitURL(game.appid)}
            title={game.title}
            onActivate={() => showModal(<GameModal gameId={game.id} from={cart.mount} />)}
          />
        ))}
      </Focusable>
    </ModalRoot>
  );
}

// ---- a cartridge: name, label art, shell, Steam library, eject ------------------------------------------

export function CartridgeModal({ closeModal, mount }: ModalProps & { mount: string }) {
  const state = useCartridgeState();
  const cart = state?.cartridges.find((c) => c.mount === mount);
  const [name, setName] = useState(cart?.name ?? "");
  const [busy, setBusy] = useState(false);
  if (!state || !cart) return <Unavailable closeModal={closeModal} title="Drive disconnected" />;
  const games = listedGames(cart);
  if (cart.home) {
    return (
      <Sheet closeModal={closeModal} left={<CartCard cart={cart} />}>
        <Title sub={`Internal storage · ${gameCount(games.length)}`}>{cart.name}</Title>
        <div style={{ ...muted, marginTop: 12 }}>Games here play without a cartridge.</div>
        <div style={{ ...muted, marginTop: 4 }}>{state.home_path}</div>
      </Sheet>
    );
  }
  const steamGames = games.filter((g) => g.kind === "steam").length;
  const shell = shellOf(cart);
  const act = async (what: string, fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
      await refresh();
    } catch (e) {
      fail(what, e);
    } finally {
      setBusy(false);
    }
  };
  const changeArt = () => act("Could not set the label art", async () => {
    const jpeg = await pickCover(state);
    if (jpeg) await setCover(cart.mount, jpeg);
  });
  const removeArt = () => act("Could not remove the art", () => setCover(cart.mount, null));
  return (
    <Sheet
      closeModal={closeModal}
      left={
        <>
          <CartCard cart={cart} name={name.trim() || cart.name} labelHeight={PREVIEW_HEIGHT} />
          <ArtControls busy={busy} onPick={changeArt} onRemove={cart.cover ? removeArt : undefined} />
        </>
      }
    >
      <Title sub={[gameCount(games.length), speedText(cart.speed)].filter(Boolean).join(" · ")}>{cart.name}</Title>
      <div style={sectionLabel}>Cartridge name</div>
      <Focusable className="gc-name" flow-children="right">
        <TextField aria-label="Cartridge name" value={name} onChange={(e) => setName(e.target.value)} />
        <DialogButton
          style={{ ...button, height: 40 }}
          disabled={busy || !name.trim() || name.trim() === cart.name}
          onClick={() => act("Could not rename", () => renameCartridge(cart.mount, name.trim()))}
        >
          Save
        </DialogButton>
      </Focusable>
      <ShellPicker value={shell} onChange={(hex) => act("Could not change the shell", () => setColor(cart.mount, hex))} />
      <div style={{ ...rule, margin: "18px 0 14px" }} />
      <div style={{ fontSize: 14, fontWeight: 700 }}>{cart.model || "USB drive"}</div>
      <div style={{ ...muted, marginTop: 4 }}>
        {cart.steam_library
          ? `Steam library · ${steamGames ? gameCount(steamGames) : "No games installed"}`
          : "Add a library to install Steam games here. Moving a Steam game here also creates one."}
      </div>
      <Focusable className="gc-actions">
        {!cart.steam_library && (
          <DialogButton disabled={busy} onClick={() => act("Could not add a Steam library", () => setSteamLibrary(cart.mount))}>
            Add Steam library
          </DialogButton>
        )}
        <DialogButton disabled={busy} onClick={() => doEject(cart, closeModal)}>Eject…</DialogButton>
      </Focusable>
    </Sheet>
  );
}

// ---- a new drive: name, label art, shell, erase ---------------------------------------------------------

function contents(drive: Drive) {
  if (!drive.partitions.length) return ["No partitions detected"];
  return drive.partitions.map((p) => {
    const head = `${p.fstype ?? "no file system"}${p.label ? ` "${p.label}"` : ""}, ${fmtBytes(p.size)}`;
    if (!p.mounts.length) return `${head}, not mounted`;
    return `${head}, ${fmtBytes(p.used)} used${p.entries.length ? `: ${p.entries.join(", ")}` : ""}`;
  });
}

function DriveIdentity({ drive }: { drive: Drive }) {
  return (
    <div style={panel}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
        <div style={{ fontWeight: 700, color: "#fff" }}>{drive.model}</div>
        <div style={{ fontWeight: 700, color: "#fff", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{gb(drive.size)}</div>
      </div>
      <div style={{ ...muted, marginTop: 2 }}>
        {[drive.dev, drive.serial && `serial ${drive.serial}`, speedText(drive.speed)].filter(Boolean).join(" · ")}
      </div>
      {contents(drive).map((line, i) => (
        <div key={i} style={{ ...muted, marginTop: 6, color: "#c6c9cd" }}>
          {line}
        </div>
      ))}
    </div>
  );
}

export function FormatModal({ closeModal, drive }: ModalProps & { drive: Drive }) {
  const state = useCartridgeState();
  const [name, setName] = useState("");
  const [cover, setCoverJpeg] = useState<string | null>(null);
  const [shell, setShell] = useState(SHELLS[0].hex);
  const [busy, setBusy] = useState(false);
  const label = name.trim();
  const confirm = () =>
    showModal(
      <ConfirmModal
        strTitle="Erase this drive?"
        bDestructiveWarning
        strOKButtonText="Erase and make cartridge"
        strDescription={
          <div style={{ fontSize: 14, lineHeight: 1.5 }}>
            <div style={{ marginBottom: 10 }}>All files and partitions on this drive will be permanently deleted.</div>
            <DriveIdentity drive={drive} />
            <div style={{ marginTop: 10 }}>
              It becomes the empty cartridge <b>{label}</b>.
            </div>
          </div>
        }
        onOK={async () => {
          setBusy(true);
          try {
            startedJob(await formatDrive(drive.dev, drive.token, label, cover, shell));
            closeModal?.();
          } catch (e) {
            fail("Could not format", e);
          } finally {
            setBusy(false);
          }
        }}
      />,
    );
  const changeArt = async () => {
    try {
      const jpeg = await pickCover(state);
      if (jpeg) setCoverJpeg(jpeg);
    } catch (e) {
      fail("Could not use that image", e);
    }
  };
  return (
    <Sheet
      closeModal={closeModal}
      left={
        <>
          <CartridgeCard
            name={label}
            shell={shell}
            art={cover ? `data:image/jpeg;base64,${cover}` : null}
            tag={speedText(drive.speed)?.split(" · ")[0]}
            free={drive.size}
            total={drive.size}
            labelHeight={PREVIEW_HEIGHT}
          />
          <ArtControls busy={busy} onPick={changeArt} onRemove={cover ? () => setCoverJpeg(null) : undefined} />
        </>
      }
    >
      <Title sub="Choose a name and colour for your USB drive.">New cartridge</Title>
      <div style={sectionLabel}>Cartridge name</div>
      <div className="gc-name">
        <TextField aria-label="Cartridge name" placeholder="Name shown in Steam" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <ShellPicker value={shell} onChange={setShell} />
      <div style={sectionLabel}>Drive to erase</div>
      <DriveIdentity drive={drive} />
      <div style={{ ...muted, color: AMBER, marginTop: 12 }}>Formatting erases all data on this drive.</div>
      <DialogButton style={{ ...button, width: "100%", marginTop: 10 }} disabled={busy || !label} onClick={confirm}>
        Erase drive and make cartridge…
      </DialogButton>
    </Sheet>
  );
}
