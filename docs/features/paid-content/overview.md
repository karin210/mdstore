# Feature: Paid Content (Planned)

**Status:** Draft / planned. **Nothing here is implemented yet** (all current listings are free, `priceUsd = 0`).

## Core Principle

Once delivered, a plaintext `.md` cannot be protected by DRM because the developer's AI tool must read plaintext. The strategy focuses on:

1. **Authenticated delivery** (paid `.md` never stored in `public/`, never read into pages, `Cache-Control: private, no-store`, `401`/`403` checks against purchase entitlements).
2. **Per-buyer watermarking** applied at download time (visible license comment + invisible fingerprint logged per `(purchase_id, buyer_id, version, fingerprint, timestamp)`).
3. **Clear single-user / per-seat license terms** (no redistribution/resale/republishing).
4. **Abuse friction** (rate limits, download logs, re-download caps).
5. **Platform value** (`mdstore update` for new versions, output examples, curation).

## Prerequisites & Suggested Order

1. Auth & accounts _(implemented)_.
2. Checkout & `entitlements` / purchases model.
3. Authenticated download endpoint (`401`/`403`/`404` + `no-store`).
4. Watermarking & download audit log.
5. License terms UI & file headers.
6. CLI `login` (device-code flow), paid `add`, and entitled `update`.
7. Rate limiting & abuse detection.
