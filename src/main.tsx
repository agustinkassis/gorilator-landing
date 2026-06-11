import {
  Blocks,
  Bot,
  ChevronDown,
  Coins,
  Github,
  Globe2,
  Hammer,
  KeyRound,
  Map as MapIcon,
  Rocket,
  ScrollText,
  Server,
  Sparkles,
  Swords,
  Users,
} from "lucide-react";
import { StrictMode, useEffect, useMemo, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { useCountUp, usePointerParallax, useReveal, useScrollY } from "./hooks";
import {
  dedupeByUrl,
  hostOf,
  useGorilatorServers,
  useServerHealth,
  type RealmInfo,
  type ServerStatus,
} from "./realms";
import "./styles.css";

const GAME_URL = "https://game.gorilator.io";
const REPO_URL = "https://github.com/agustinkassis/gorilator-rpg";
const LACRYPTA_URL = "https://lacrypta.ar";
const HACKATHON_URL = "https://hackaton.lacrypta.ar";
const INSTALL_CMD = "npx gorilator install";

/* ── tiny building blocks ────────────────────────────────────────────── */

/** Section wrapper with reveal-on-scroll applied to its children container. */
function Reveal({ children, delay = 0, as = "div" }: { children: ReactNode; delay?: 0 | 1 | 2 | 3 | 4; as?: "div" | "li" }) {
  const { ref, shown } = useReveal();
  const cls = `rv${delay ? ` d${delay}` : ""}${shown ? " on" : ""}`;
  if (as === "li") {
    return (
      <li ref={ref as never} className={cls}>
        {children}
      </li>
    );
  }
  return (
    <div ref={ref} className={cls}>
      {children}
    </div>
  );
}

function CopyCmd({ cmd }: { cmd: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="cmd">
      <span className="dollar">$</span>
      <code>{cmd}</code>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText(cmd);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        }}
      >
        {copied ? "copied!" : "copy"}
      </button>
    </div>
  );
}

/* ── nav ─────────────────────────────────────────────────────────────── */

function Nav() {
  const y = useScrollY();
  return (
    <nav className={`nav${y > 24 ? " scrolled" : ""}`}>
      <div className="navIn">
        <a className="navBrand" href="#top">
          <span className="ape">🦍</span> GORILATOR
        </a>
        <div className="navLinks">
          <a href="#network">Network</a>
          <a href="#vision">Vision</a>
          <a href="#roadmap">Roadmap</a>
          <a href="#build">Build</a>
          <a href="/stats.html">Live stats</a>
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

/* ── hero ────────────────────────────────────────────────────────────── */

/** Deterministic pseudo-random firefly placement (stable across renders). */
const ORBS = Array.from({ length: 18 }, (_, i) => {
  const r = (n: number) => {
    const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  return {
    left: `${6 + r(1) * 88}%`,
    top: `${8 + r(2) * 80}%`,
    dur: `${8 + r(3) * 9}s`,
    delay: `${-r(4) * 10}s`,
    dx: `${(r(5) - 0.5) * 120}px`,
    dy: `${-30 - r(6) * 80}px`,
  };
});

function Hero({ servers, playersNow }: { servers: ServerStatus[]; playersNow: number }) {
  const p = usePointerParallax();
  const y = useScrollY();
  return (
    <header className="hero" id="top">
      <div
        className="heroBg"
        style={{ transform: `translate3d(${p.x * -18}px, ${p.y * -12 + y * 0.12}px, 0)` }}
      />
      <div className="heroGrid" style={{ translate: `${p.x * -10}px 0` }} />
      <div className="heroOrbs" style={{ transform: `translate3d(${p.x * 14}px, ${p.y * 10}px, 0)` }}>
        {ORBS.map((o, i) => (
          <span
            key={i}
            style={
              {
                left: o.left,
                top: o.top,
                "--dur": o.dur,
                "--delay": o.delay,
                "--dx": o.dx,
                "--dy": o.dy,
              } as never
            }
          />
        ))}
      </div>

      <div className="heroInner">
        <div className="heroKicker">
          <span className="liveDot" /> open-source · nostr-native · free to play
        </div>
        <h1 className="heroTitle">
          <span className="heroApe">🦍</span>
          <span className="grad">GORILATOR</span>
        </h1>
        <p className="heroTag">Your character belongs to you. Not to a server.</p>
        <p className="heroSub">
          An open MMORPG sandbox built on Nostr — log in with your keys, carry your level and gear
          across community-run worlds, and build the game from inside the game.
        </p>
        <div className="heroCtas">
          <a className="btn btnPlay" href={GAME_URL} target="_blank" rel="noreferrer">
            ▶ Play now — free
          </a>
          <a className="btn btnGhost" href="#build">
            <Hammer size={18} /> Build a world
          </a>
        </div>
        <div className="heroNet" data-testid="hero-net">
          <span>
            <b>{servers.length}</b> worlds discovered
          </span>
          <span>
            <b>{playersNow}</b> playing now
          </span>
          <span>
            <b>relay</b>-powered · no accounts
          </span>
        </div>
      </div>
      <a className="scrollHint" href="#network" aria-label="scroll down">
        <ChevronDown />
      </a>
    </header>
  );
}

/* ── live network ────────────────────────────────────────────────────── */

function liveRealm(s: ServerStatus): RealmInfo | null {
  return s.currentRealm ?? s.lastRealm;
}

function NetworkSection({ servers, totals }: { servers: ServerStatus[]; totals: { players: number; realms: number; bestWave: number } }) {
  const sorted = useMemo(
    () =>
      [...servers].sort((a, b) => (liveRealm(b)?.players ?? 0) - (liveRealm(a)?.players ?? 0) || b.updatedAt - a.updatedAt),
    [servers],
  );
  const shown = sorted.slice(0, 6);
  const worlds = useCountUp(servers.length);
  const players = useCountUp(totals.players);
  const realms = useCountUp(totals.realms);
  const wave = useCountUp(totals.bestWave);

  return (
    <section id="network" className="netBand">
      <div className="wrap">
        <Reveal>
          <div className="secKicker green">● live over nostr relays</div>
          <h2 className="secTitle">The network, right now</h2>
          <p className="secSub">
            Every world announces itself on public Nostr relays — no registry, no gatekeeper. This
            is the live state of the Gorilator network.
          </p>
        </Reveal>
        <Reveal delay={1}>
          <div className="netStats">
            <div className="netStat">
              <div className="num">{worlds}</div>
              <div className="lbl">worlds online</div>
            </div>
            <div className="netStat">
              <div className="num">{players}</div>
              <div className="lbl">players in play</div>
            </div>
            <div className="netStat">
              <div className="num">{realms}</div>
              <div className="lbl">realms run</div>
            </div>
            <div className="netStat">
              <div className="num">{wave}</div>
              <div className="lbl">record wave</div>
            </div>
          </div>
        </Reveal>
        <Reveal delay={2}>
          {shown.length === 0 ? (
            <div className="netEmpty">listening to relays…</div>
          ) : (
            <div className="serverCards" data-testid="server-cards">
              {shown.map((s) => {
                const realm = liveRealm(s);
                const playing = (s.currentRealm?.players ?? 0) > 0;
                return (
                  <div className="serverCard" key={s.pubkey}>
                    <span className={`srvDot ${playing ? "on" : "idle"}`} />
                    <div className="srvInfo">
                      <div className="srvName">{s.name}</div>
                      <div className="srvMeta">
                        <span>{realm ? `wave ${realm.wave}` : "no realm yet"}</span>
                        <span>{s.totalRealms} realms</span>
                        <span>{s.currentRealm?.players ?? 0} playing</span>
                      </div>
                    </div>
                    {s.url && (
                      <a className="srvJoin" href={s.url} target="_blank" rel="noreferrer">
                        Join
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          <div className="netMore">
            <a href="/stats.html">Open the full live dashboard →</a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ── play steps ──────────────────────────────────────────────────────── */

function PlaySection() {
  return (
    <section id="play">
      <div className="wrap">
        <Reveal>
          <div className="secKicker">play in ten seconds</div>
          <h2 className="secTitle">No account. No install. No wipe you don't choose.</h2>
          <p className="secSub">
            The game runs in your browser. Guests jump straight in; connect a Nostr identity and
            your character — level, XP, inventory — is signed to public relays and follows you.
          </p>
        </Reveal>
        <div className="steps">
          <Reveal delay={1}>
            <div className="step">
              <h3>Open the game</h3>
              <p>
                One link, any device: <a href={GAME_URL}>game.gorilator.io</a>. Babylon.js in the
                browser, authoritative multiplayer server behind it.
              </p>
            </div>
          </Reveal>
          <Reveal delay={2}>
            <div className="step">
              <h3>Pick a name — or your npub</h3>
              <p>
                Play as a guest instantly, or log in with a NIP-07 extension / remote signer. Your
                key is your character. No email, no password.
              </p>
            </div>
          </Reveal>
          <Reveal delay={3}>
            <div className="step">
              <h3>Survive, gather, level</h3>
              <p>
                Fight the goblin horde, chop, mine, loot and level up. Death hurts — but your
                character endures. Progress persists across realm resets.
              </p>
            </div>
          </Reveal>
        </div>
        <Reveal delay={2}>
          <div className="shots">
            <div className="shot">
              <img src="/screenshots/screenshot-1-splash.png" alt="Gorilator splash screen" loading="lazy" />
            </div>
            <div className="shot">
              <img src="/screenshots/screenshot-2-multiplayer.png" alt="Multiplayer battle" loading="lazy" />
            </div>
            <div className="shot">
              <img src="/screenshots/screenshot-3-dev.png" alt="In-game world editor" loading="lazy" />
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ── vision pillars ──────────────────────────────────────────────────── */

const PILLARS = [
  {
    icon: <KeyRound size={22} />,
    title: "Portable identity",
    body: "Your Nostr pubkey is your character. Server-signed saves live on relays — recoverable on any compatible world.",
  },
  {
    icon: <Server size={22} />,
    title: "Sovereign servers",
    body: "Every world publishes its own policy: death rules, item allowlists, what it accepts from other servers.",
  },
  {
    icon: <Globe2 size={22} />,
    title: "Player migration",
    body: "Move between cooperating worlds with level, gear and quest state — negotiated, never forced.",
  },
  {
    icon: <Hammer size={22} />,
    title: "Crafting & building",
    body: "Gather, refine, craft. Classes emerge from what you wear — all gear is player-made.",
  },
  {
    icon: <ScrollText size={22} />,
    title: "Quests",
    body: "Data-first quest chains anyone can author from the in-game editor and publish to the network.",
  },
  {
    icon: <Users size={22} />,
    title: "Social worlds",
    body: "Towns, parties, clans, trading — places to gather even when you're not fighting.",
  },
  {
    icon: <Coins size={22} />,
    title: "Sats economy",
    body: "Optional Lightning layer: quest bounties, tips, tournament pots. Never pay-to-win by default.",
  },
  {
    icon: <Sparkles size={22} />,
    title: "AI Forge",
    body: "Type a prompt, pay sats, get a rigged, animated creature in your library. Zero tooling knowledge.",
  },
];

function VisionSection() {
  return (
    <section id="vision">
      <div className="wrap">
        <Reveal>
          <div className="secKicker violet">the vision</div>
          <h2 className="secTitle">One sandbox, a thousand worlds</h2>
          <p className="secSub">
            Gorilator is becoming an open MMORPG framework: Albion-style crafting and economy,
            WoW-style quests and parties, Helbreath-style towns — on a network where communities run
            their own sovereign servers.
          </p>
        </Reveal>
        <div className="pillars">
          {PILLARS.map((p, i) => (
            <Reveal key={p.title} delay={(i % 4) as 0 | 1 | 2 | 3}>
              <div className="pillar">
                <div className="pIcon">{p.icon}</div>
                <h3>{p.title}</h3>
                <p>{p.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <Reveal delay={1}>
          <p className="northStar">
            "Build an open-source Nostr MMORPG sandbox where <span className="grad">communities run worlds</span>,
            collaboratively create content, and players <span className="grad">carry identity and progress</span> across
            servers."
          </p>
        </Reveal>
      </div>
    </section>
  );
}

/* ── roadmap ─────────────────────────────────────────────────────────── */

const PHASES: { tag: string; title: string; body: string; state: "done" | "now" | "next" }[] = [
  {
    tag: "Phase 1 · shipped",
    title: "Vision & reframe",
    body: "The pivot is public: vision, game design, federation spec, strategy and engineering docs live in the repo. Tower defense becomes the first event module.",
    state: "done",
  },
  {
    tag: "Phase 2 · shipped",
    title: "Persistence first",
    body: "Death no longer erases you. Configurable death policy, level/XP persistence across realm resets, server-signed saves on Nostr relays.",
    state: "done",
  },
  {
    tag: "Phase 2.5 · in progress",
    title: "The Feature Lab",
    body: "Isolated scenario maps, accelerated time, bot self-tests — every feature ships test-driven, tuned live, verified by play.",
    state: "now",
  },
  {
    tag: "Phase 3",
    title: "The RPG core",
    body: "Equipment & wearable-defined classes, crafting chains, hunger & farming, abilities & spells, tank/healer/DPS combat, parties, quests — and tower defense extracted into the La Crypta Defense event module.",
    state: "next",
  },
  {
    tag: "Phase 4",
    title: "Collaborative creation + AI Forge",
    body: "Community quests and recipes published over Nostr. One prompt → rigged, animated creature → your library — generation paid in sats.",
    state: "next",
  },
  {
    tag: "Phase 5",
    title: "Federation",
    body: "Server policy documents, relay-mediated player migration, cross-server session locks. The network becomes real.",
    state: "next",
  },
  {
    tag: "Phase 6",
    title: "Social & economy",
    body: "Chat channels, clans, trading, Lightning bounties and marketplaces. Towns worth staying in.",
    state: "next",
  },
];

function RoadmapSection() {
  return (
    <section id="roadmap">
      <div className="wrap">
        <Reveal>
          <div className="secKicker">the roadmap</div>
          <h2 className="secTitle">Built in the open, phase by phase</h2>
          <p className="secSub">
            Every workstream is a public GitHub issue. Watch it happen — or grab one and build it
            with us.
          </p>
        </Reveal>
        <div className="timeline">
          {PHASES.map((ph, i) => (
            <Reveal key={ph.title} delay={(i % 3) as 0 | 1 | 2}>
              <div className={`phase ${ph.state}`}>
                <span className="phaseDot">{ph.state === "done" ? "✓" : ph.state === "now" ? "●" : ""}</span>
                <div className="phaseTag">{ph.tag}</div>
                <h3>{ph.title}</h3>
                <p>{ph.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <Reveal>
          <div className="netMore">
            <a href={`${REPO_URL}/blob/main/ROADMAP.md`} target="_blank" rel="noreferrer">
              Read the full roadmap →
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ── build tracks ────────────────────────────────────────────────────── */

function BuildSection() {
  return (
    <section id="build">
      <div className="wrap">
        <Reveal>
          <div className="secKicker">join the build</div>
          <h2 className="secTitle">Two ways in. Both take minutes.</h2>
          <p className="secSub">
            Gorilator is MIT-licensed and intentionally easy to contribute to — by operators who
            want their own world, and by creators and developers who want to build the game itself.
          </p>
        </Reveal>
        <div className="tracks">
          <Reveal delay={1}>
            <div className="track op">
              <h3>
                <Rocket size={22} color="#f7931a" /> Run a world
              </h3>
              <p>
                One command installs the game as a native service — ports, tunnel, auto-updates
                included. Your world announces itself to the network automatically.
              </p>
              <CopyCmd cmd={INSTALL_CMD} />
              <ul>
                <li>Your rules: death policy, difficulty, events, economy</li>
                <li>Auto-listed on the live network dashboard</li>
                <li>systemd / launchd service + Cloudflare tunnel built in</li>
              </ul>
              <div className="trackLinks">
                <a href={`${REPO_URL}/blob/main/DEPLOY.md`} target="_blank" rel="noreferrer">
                  Deploy guide
                </a>
                <a href={`${REPO_URL}/blob/main/REALMS.md`} target="_blank" rel="noreferrer">
                  Discovery spec
                </a>
              </div>
            </div>
          </Reveal>
          <Reveal delay={2}>
            <div className="track dev">
              <h3>
                <Blocks size={22} color="#a06bff" /> Build the game
              </h3>
              <p>
                Create from inside the game — no toolchain needed — or go deep with plugins and
                core systems. The repo is built for human + AI-agent contribution.
              </p>
              <ul>
                <li>
                  <MapIcon size={14} style={{ display: "inline", verticalAlign: "-2px" }} /> In-game Dev
                  Mode: place props, import models, commit from the game
                </li>
                <li>Publish characters, items & structures to the network — signed with your key</li>
                <li>JSON content packs & a typed plugin API — no core edits needed</li>
                <li>
                  <Bot size={14} style={{ display: "inline", verticalAlign: "-2px" }} /> AI-agent-friendly:
                  skills, scenario harness, bot self-tests
                </li>
              </ul>
              <div className="trackLinks">
                <a href={REPO_URL} target="_blank" rel="noreferrer">
                  GitHub repo
                </a>
                <a href={`${REPO_URL}/blob/main/CONTRIBUTING.md`} target="_blank" rel="noreferrer">
                  Contributing
                </a>
                <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer">
                  Open issues
                </a>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ── la crypta ───────────────────────────────────────────────────────── */

function BehindSection() {
  return (
    <section className="behind">
      <div className="wrap">
        <Reveal>
          <div className="secKicker">who's behind this</div>
          <h2 className="secTitle">Born at La Crypta 🇦🇷</h2>
          <p>
            Gorilator grew out of <strong>La Crypta</strong>, the Buenos Aires Bitcoin hackerspace —
            the flagship world defends its clubhouse from the goblin horde. The project is
            open-source, community-run, and powered by the same people hacking on Lightning and
            Nostr in Argentina.
          </p>
          <div className="behindLinks">
            <a className="btn btnGhost" href={LACRYPTA_URL} target="_blank" rel="noreferrer">
              <Swords size={17} /> Meet La Crypta
            </a>
            <a className="btn btnGhost" href={HACKATHON_URL} target="_blank" rel="noreferrer">
              <Sparkles size={17} /> 2026 Lightning Hackathon
            </a>
            <a className="btn btnGhost" href={REPO_URL} target="_blank" rel="noreferrer">
              <Github size={17} /> Source on GitHub
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ── footer ──────────────────────────────────────────────────────────── */

function Footer() {
  return (
    <footer>
      <div className="footIn">
        <div className="footBrand">
          🦍 GORILATOR
          <span className="sub">
            The open Nostr MMORPG sandbox. Run a world, create content, own your character.
          </span>
        </div>
        <div className="footCols">
          <div className="footCol">
            <h4>Play</h4>
            <a href={GAME_URL} target="_blank" rel="noreferrer">
              Play now
            </a>
            <a href="/stats.html">Live network</a>
          </div>
          <div className="footCol">
            <h4>Build</h4>
            <a href={REPO_URL} target="_blank" rel="noreferrer">
              GitHub
            </a>
            <a href={`${REPO_URL}/blob/main/ROADMAP.md`} target="_blank" rel="noreferrer">
              Roadmap
            </a>
            <a href={`${REPO_URL}/blob/main/docs/vision.md`} target="_blank" rel="noreferrer">
              Vision
            </a>
            <a href={`${REPO_URL}/blob/main/docs/federation.md`} target="_blank" rel="noreferrer">
              Federation spec
            </a>
          </div>
          <div className="footCol">
            <h4>Community</h4>
            <a href={LACRYPTA_URL} target="_blank" rel="noreferrer">
              La Crypta
            </a>
            <a href={HACKATHON_URL} target="_blank" rel="noreferrer">
              Hackathon
            </a>
            <a href="https://nostr.com" target="_blank" rel="noreferrer">
              What is Nostr?
            </a>
          </div>
        </div>
      </div>
      <div className="footNote">
        <span>MIT licensed · built in the open</span>
        <span>identity & discovery over Nostr relays — no accounts, no tracking</span>
      </div>
    </footer>
  );
}

/* ── value props (what makes it different) ───────────────────────────── */

function PropsSection() {
  return (
    <section id="why">
      <div className="wrap">
        <Reveal>
          <div className="secKicker">why it's different</div>
          <h2 className="secTitle">An MMORPG that works like the open web</h2>
        </Reveal>
        <div className="props">
          <Reveal delay={1}>
            <div className="prop">
              <div className="propIcon">
                <KeyRound size={24} />
              </div>
              <h3>Own your character</h3>
              <p>
                Identity is a Nostr keypair, progress is a signed event on public relays. No company
                database holds your character hostage — not even ours.
              </p>
            </div>
          </Reveal>
          <Reveal delay={2}>
            <div className="prop">
              <div className="propIcon">
                <Server size={24} />
              </div>
              <h3>Anyone can run a world</h3>
              <p>
                <code>npx gorilator install</code> and you're hosting: native service, auto-updates,
                tunnel, and automatic listing on the network — in about five minutes.
              </p>
            </div>
          </Reveal>
          <Reveal delay={3}>
            <div className="prop">
              <div className="propIcon">
                <Hammer size={24} />
              </div>
              <h3>Built by its players</h3>
              <p>
                The world editor lives inside the game. Create entities, publish them signed with
                your key, and soon: prompt the AI Forge and pay in sats.
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ── app ─────────────────────────────────────────────────────────────── */

/** Worlds reachable by the public — dev servers announce localhost/LAN URLs; hide them. */
function isPublicServer(s: ServerStatus): boolean {
  const host = hostOf(s.url);
  if (!host) return false;
  return !(
    host === "localhost" ||
    host === "127.0.0.1" ||
    host.endsWith(".local") ||
    /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(host)
  );
}

function App() {
  const { servers: raw } = useGorilatorServers();
  const servers = useMemo(() => dedupeByUrl(raw.filter(isPublicServer)), [raw]);
  const health = useServerHealth(servers);

  const totals = useMemo(() => {
    let players = 0;
    let realms = 0;
    let bestWave = 0;
    for (const s of servers) {
      const fresh = s.url ? health[s.url]?.data : undefined;
      const v = fresh ?? s;
      players += v.currentRealm?.players ?? 0;
      realms += v.totalRealms;
      bestWave = Math.max(bestWave, v.maxRounds, v.currentRealm?.wave ?? 0, v.lastRealm?.wave ?? 0);
    }
    return { players, realms, bestWave };
  }, [servers, health]);

  // Page-level smooth anchor offset for the fixed nav.
  useEffect(() => {
    document.documentElement.style.scrollPaddingTop = "76px";
  }, []);

  return (
    <>
      <Nav />
      <Hero servers={servers} playersNow={totals.players} />
      <PropsSection />
      <NetworkSection servers={servers} totals={totals} />
      <PlaySection />
      <VisionSection />
      <RoadmapSection />
      <BuildSection />
      <BehindSection />
      <Footer />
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
