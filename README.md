# gorilator-landing

The marketing site + live network dashboard for **[Gorilator](https://github.com/agustinkassis/gorilator-rpg)** —
the open-source Nostr MMORPG sandbox.

- **`/`** — landing: play & build CTAs, live network stats, vision pillars, roadmap timeline, La Crypta.
- **`/stats.html`** — full live dashboard: every world online, discovered over public Nostr relays
  (kind 30078, `#t: gorilator`), health-checked over HTTP (`/api/status`, `/healthz`), with player
  wall resolved from kind-0 profiles.

## Stack

React 19 + Vite + TypeScript, `nostr-tools` for relay subscriptions, hand-crafted CSS
(no framework): scroll reveals, pointer parallax, isometric grid hero, animated counters.
Respects `prefers-reduced-motion`.

## Develop

```bash
pnpm install
pnpm dev        # http://localhost:5173
pnpm typecheck
pnpm build      # tsc --noEmit && vite build → dist/
```

## Deploy

Static output (`dist/`) — host anywhere (Pages, Netlify, Vercel, nginx). The dashboard needs no
backend: discovery is client-side over Nostr relays.

## License

MIT — same as the game.
