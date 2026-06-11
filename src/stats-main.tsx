import { StrictMode, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { useCountUp, useScrollY } from "./hooks";
import {
  ACTIVITY_WINDOWS,
  dedupeByUrl,
  hostOf,
  useGorilatorServers,
  useProfiles,
  useServerFlags,
  useServerHealth,
  useServerPings,
  type RealmInfo,
  type ServerStatus,
} from "./realms";
import "./styles.css";
import "./stats.css";

const GAME_URL = "https://game.gorilator.io";
const REPO_URL = "https://github.com/agustinkassis/gorilator-rpg";

function Nav() {
  const y = useScrollY();
  return (
    <nav className={`nav${y > 24 ? " scrolled" : ""}`}>
      <div className="navIn">
        <a className="navBrand" href="/">
          <span className="ape">🦍</span> GORILATOR
        </a>
        <div className="navLinks">
          <a href="/#network">Network</a>
          <a href="/#roadmap">Roadmap</a>
          <a href="/#build">Build</a>
          <a href={REPO_URL} target="_blank" rel="noreferrer">
            GitHub
          </a>
          <a className="navPlay" href={GAME_URL} target="_blank" rel="noreferrer">
            ▶ Play
          </a>
        </div>
      </div>
    </nav>
  );
}

type SrvState = "playing" | "idle" | "offline";

function realmOf(s: ServerStatus): RealmInfo | null {
  return s.currentRealm ?? s.lastRealm;
}

function StatCard({ label, value }: { label: string; value: number }) {
  const v = useCountUp(value);
  return (
    <div className="netStat">
      <div className="num">{v}</div>
      <div className="lbl">{label}</div>
    </div>
  );
}

function App() {
  const { servers: raw, status } = useGorilatorServers();
  const [windowMs, setWindowMs] = useState<number>(ACTIVITY_WINDOWS[2].ms); // 24h default

  const all = useMemo(() => {
    const isPublic = (s: ServerStatus) => {
      const host = hostOf(s.url);
      if (!host) return false;
      return !(
        host === "localhost" ||
        host === "127.0.0.1" ||
        host.endsWith(".local") ||
        /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(host)
      );
    };
    return dedupeByUrl(raw.filter(isPublic));
  }, [raw]);
  const servers = useMemo(() => {
    const cutoff = Date.now() - windowMs;
    return all
      .filter((s) => s.updatedAt >= cutoff)
      .sort(
        (a, b) =>
          (b.currentRealm?.players ?? 0) - (a.currentRealm?.players ?? 0) || b.updatedAt - a.updatedAt,
      );
  }, [all, windowMs]);

  const health = useServerHealth(servers);
  const urls = useMemo(() => servers.map((s) => s.url).filter(Boolean), [servers]);
  const pings = useServerPings(urls);
  const flags = useServerFlags(urls);

  /** Best-known data per server: a fresh /api/status poll wins over the relay event. */
  const view = useMemo(
    () =>
      servers.map((s) => {
        const h = s.url ? health[s.url] : undefined;
        const data = h?.data ?? s;
        const state: SrvState = h?.offline
          ? "offline"
          : (data.currentRealm?.players ?? 0) > 0
            ? "playing"
            : "idle";
        return { s, data, state };
      }),
    [servers, health],
  );

  const totals = useMemo(() => {
    let players = 0;
    let realms = 0;
    let bestWave = 0;
    const npubs = new Set<string>();
    const liveNpubs = new Set<string>();
    for (const { data, state } of view) {
      if (state !== "offline") players += data.currentRealm?.players ?? 0;
      realms += data.totalRealms;
      bestWave = Math.max(bestWave, data.maxRounds, data.currentRealm?.wave ?? 0, data.lastRealm?.wave ?? 0);
      for (const r of [data.currentRealm, data.lastRealm]) {
        for (const n of r?.npubs ?? []) npubs.add(n);
      }
      if (state === "playing") for (const n of data.currentRealm?.npubs ?? []) liveNpubs.add(n);
    }
    return { players, realms, bestWave, npubs: Array.from(npubs), liveNpubs };
  }, [view]);

  const profiles = useProfiles(totals.npubs);

  return (
    <>
      <Nav />
      <header className="dashHead">
        <div className="wrap">
          <div className="dashStatus">
            <span className="liveDot" /> {status === "live" ? "live · nostr relays" : "connecting to relays…"}
          </div>
          <h1 className="dashTitle">The Gorilator network</h1>
          <p className="dashSub">
            Every world online right now — discovered through public Nostr relays, health-checked
            over HTTP. No registry, no gatekeeper: run a server and you'll appear here.
          </p>
          <div className="windowPick" role="tablist" aria-label="activity window">
            {ACTIVITY_WINDOWS.map((w) => (
              <button
                key={w.label}
                type="button"
                className={w.ms === windowMs ? "sel" : ""}
                onClick={() => setWindowMs(w.ms)}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="wrap dashSection">
        <div className="netStats">
          <StatCard label="worlds online" value={servers.length} />
          <StatCard label="players in play" value={totals.players} />
          <StatCard label="realms run" value={totals.realms} />
          <StatCard label="record wave" value={totals.bestWave} />
        </div>
      </div>

      <div className="wrap dashSection">
        <h2>
          Worlds <span className="count">{servers.length}</span>
        </h2>
        {view.length === 0 ? (
          <div className="dashEmpty">
            {status === "live" ? "No servers in this window — widen it, or run your own: npx gorilator install" : "listening…"}
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="srvTable" data-testid="server-table">
              <thead>
                <tr>
                  <th>World</th>
                  <th>Status</th>
                  <th>Players</th>
                  <th>Wave</th>
                  <th>Realms</th>
                  <th>Ping</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {view.map(({ s, data, state }) => {
                  const realm = realmOf(data);
                  const ping = s.url ? pings[s.url] : null;
                  return (
                    <tr key={s.pubkey}>
                      <td>
                        <span className="name">
                          {flags[s.url] && <span>{flags[s.url]}</span>}
                          {data.name}
                        </span>
                        {s.url && <span className="mono">{hostOf(s.url)}</span>}
                      </td>
                      <td>
                        <span className={`statusPill ${state}`}>
                          <span className={`srvDot ${state === "playing" ? "on" : state === "idle" ? "idle" : "off"}`} />
                          {state}
                        </span>
                      </td>
                      <td className="mono">{state === "offline" ? "—" : (data.currentRealm?.players ?? 0)}</td>
                      <td className="mono">{realm ? realm.wave : "—"}</td>
                      <td className="mono">{data.totalRealms}</td>
                      <td className="mono">{ping ? `${ping.ms} ms` : "—"}</td>
                      <td className="joinCell">
                        {s.url && state !== "offline" && (
                          <a href={s.url} target="_blank" rel="noreferrer">
                            Join
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="wrap dashSection">
        <h2>
          Players seen <span className="count">{totals.npubs.length}</span>
        </h2>
        {totals.npubs.length === 0 ? (
          <div className="dashEmpty">no players in this window yet</div>
        ) : (
          <div className="playerWall" data-testid="player-wall">
            {[...totals.npubs]
              .sort((a, b) => Number(totals.liveNpubs.has(b)) - Number(totals.liveNpubs.has(a)))
              .map((n) => {
                const p = profiles[n];
                const live = totals.liveNpubs.has(n);
                return (
                  <div className={`playerChip${live ? " live" : ""}`} key={n}>
                    {p?.picture ? (
                      <img src={p.picture} alt="" loading="lazy" />
                    ) : (
                      <span className="ph">🦍</span>
                    )}
                    <span className="who">{p?.name ?? `${n.slice(0, 8)}…`}</span>
                    {live && <span className="liveTag">live</span>}
                  </div>
                );
              })}
          </div>
        )}
      </div>

      <div className="wrap dashSection" style={{ paddingBottom: 90 }}>
        <a className="backHome" href="/">
          ← Back to gorilator.io
        </a>
      </div>
    </>
  );
}

// HMR-safe root: Vite re-runs this entry on hot updates — reuse the same root.
const rootEl = document.getElementById("root");
if (rootEl) {
  const w = window as unknown as { __gorilatorRoot?: ReturnType<typeof createRoot> };
  w.__gorilatorRoot ??= createRoot(rootEl);
  w.__gorilatorRoot.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
