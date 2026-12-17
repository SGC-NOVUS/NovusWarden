# Changelog

All notable changes to **NovusWarden** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [0.1.0-beta] - 2026-12-17

### 🚀 Architecture Modernization, Security Hardening & Bitwarden v2026.11 Parity

### Added
* **2-Step Email-First Registration Flow:**
  * [`RegisterView.vue`](frontend/vault/src/views/RegisterView.vue) and `/identity/accounts/register/*` now guide users through email + locale verification first, then unlock the confirmed account setup step (`✓ Почта подтверждена`, readonly email, name, master password, confirmation, and conditional password hint when `passwordHintsAllowed` is enabled in `/api/config`).
* **Multi-Domain WebAuthn / Passkeys Configuration:**
  * Added `WEBAUTHN_RP_ID` and `WEBAUTHN_ALLOWED_ORIGINS` in [`src/config.rs`](src/config.rs) and `webauthn.rs`, plus Telegram guard 2FA approval integration in WebAuthn fallback/mobile connectors.
* **Latest Bitwarden v2026.11 Compatibility:**
  * Added Bitwarden v2026.11 `EventType` `1527`/`1528` support and updated Web Vault server/client config version reporting to `2026.11.3`.

### Changed
* **Full Stack & Toolchain Upgrade (December 2026):**
  * **Rust Backend:** Upgraded toolchain and MSRV to **Rust `1.100.1`** (`Cargo.toml`, `rust-toolchain.toml`, multi-arch Docker builds) with updated dependencies including `rocket 0.5.4`, `diesel 2.4.1`, `opendal 0.60.0`, `tokio 1.54.2`, `serde 1.0.230`, and `cookie 0.18.4`.
  * **Container Runtime:** Upgraded Alpine base image to **Alpine `3.25`** (`docker/DockerSettings.yaml`, regenerated `Dockerfile.alpine` / `Dockerfile.debian`) while keeping Node.js **26 LTS** for multi-stage builds.
  * **Frontend Control Plane & Web Vault:** Upgraded to **Vue `3.5.47`**, **Vue Router `5.7.2`**, **Pinia `4.1.1`**, **Vite `8.4.4`**, **Vitest `5.1.2`**, **TypeScript `7.0.2`**, **Tailwind CSS `4.3.5`**, **`@vueuse/core 15.1.0`**, **`hash-wasm 4.13.0`**, and migrated icons from deprecated `lucide-vue-next` to **`@lucide/vue 1.94.0`**.
  * **CI/CD & Test Tooling:** Pinned GitHub Actions to latest releases (`setup-node v7.2.0`, `setup-python v7.1.0` / Python `3.14`, `docker/login-action v4.8.0`, `docker/metadata-action v6.2.0`, `docker/build-push-action v7.4.0`), fixed `docker-compose.yml` (`ENABLE_WEBSOCKET=true`), and updated Playwright E2E dependencies (`@playwright/test 1.66.0`).
* **Full API Error Localization:**
  * Removed the `key_is_locale_scoped` restriction in [`src/i18n.rs`](src/i18n.rs) so `en`, `ru`, and `uk` dictionaries apply across all API endpoints and registration errors.
* **UI Theme & Contrast:**
  * Harmonized Light & Dark theme color palettes and contrast across Vault auth, WebAuthn/Telegram connectors, and Admin Control Plane.

### Security
* **WebAuthn & Connector Hardening:**
  * Enforced strict protocol allowlist validation on `callbackUri` (`isSafeWebauthnCallbackUri`) and `postMessage` `parentOrigin` in [`webauthn.ts`](frontend/vault/src/crypto/webauthn.ts) and connector views, eliminating reflected `javascript:` XSS, open redirects, and wildcard `postMessage` origin leaks (resolving CodeQL alerts in `DuoRedirectApp.vue` and `webauthn.ts`).
  * Replaced `Math.random()` in client device ID and security stamp helpers with `crypto.getRandomValues`.
* **Admin Control Plane & Secrets:**
  * Switched admin emergency unlock verification to constant-time `crate::crypto::ct_eq` and stopped logging submitted unlock tokens (`src/api/admin.rs`).
  * Changed admin logout from `GET` to `POST /admin/logout` to prevent CSRF logout, masked `admin_email` and `telegram_admin_chat_id` in diagnostics (`PRIVACY_CONFIG`), and enforced `0600` file permissions when saving `novus_webpush.json`.

---

## [0.0.1-beta] - 2026-11-01 (Pre-Release)

### 🚀 Initial Beta Pre-Release by SGC-NOVUS (System Generations Core Novus)

This is the initial independent **Beta (Pre-Release)** of **NovusWarden**, a high-performance, Bitwarden-compatible password vault server developed and maintained by **SGC-NOVUS**.

### Added
* **NovusWarden Core Identity & Rebranding:**
  * Rebranded package identity, server headers, and web vault overlays to NovusWarden.
  * Full legal attribution and credits preserved in accordance with AGPLv3 in [`AUTHORS.md`](AUTHORS.md), [`CREDITS.md`](CREDITS.md), and [`LICENSE.txt`](LICENSE.txt).
  * Clean, independent root commit graph authored by `SGC-NOVUS <support@sgc-novus.fun>`.
* **Vue 3 Modern Control Plane:**
  * Interactive administrative SPA accessible via `/admin/ui` with dark mode, system status cards, and real-time telemetry.
  * Direct management views for Users, Organizations, Settings, and Diagnostics.
  * Safe session revocation, credential management, and quick navigation toggle between Classic Admin and Vue 3 Control Plane.
  * Zero-runtime overhead: client assets are bundled by Vite and embedded directly into the Rust executable via `include_dir`.
* **Vue 3 Web Vault & Organizations Console (`web_vault_vue = true`):**
  * Full Zero-Knowledge Web Vault SPA (`frontend/vault/`) written in Vue 3 + Pinia + Tailwind CSS with Bitwarden v2026+ client protocol parity.
  * Complete Organizations Management Console (`/organizations`): creation, members invitation/RSA-OAEP confirmation/role control, collections, groups, enterprise policies, audit events, export, and Org Duo 2FA.
  * Registration enforces strong **Argon2id** (`64 MiB`, `3` iterations, `4` parallelism) key derivation with browser language detection and explicit user locale selection.
  * Light & Dark theme support across every Vault, Auth, Documentation, and Control Plane screen.
  * Built-in Documentation & Security Transparency Center accessible before sign-in (`/docs`) and inside Vault / Admin Control Plane.
* **Vue-Email Pre-Compilation Pipeline:**
  * Responsive email templates written in Vue 3 (`@vue-email/components`, `@vue-email/compiler`, `EmailLayout.vue`) with Light & Dark mail client adaptation (`prefers-color-scheme: dark` + `[data-ogsc]`).
  * Synchronized 33 HTML (`*.html.hbs`) + 33 plain-text (`*.hbs`) templates rendered natively by Rust with full per-user and browser-detected localization (`en` / `ru` / `uk`).
* **Turnkey Backup & Database Migration Hub:**
  * Added `/admin/users/export` endpoint for one-click downloading of comprehensive JSON vault backups (users, organizations, security settings).
  * Added SQLite server-side snapshot triggering (`VACUUM INTO`).
  * Introduced `tools/migrate_sqlite_to_postgres.py` for automated, topological schema and data migration from SQLite to PostgreSQL 16/17/18+.
* **Universal Infrastructure & Minimal Footprint:**
  * Universal, cloud-neutral `docker-compose.yml` with strict memory limits (512 MB limit, 64 MB reservation), operable on low-spec hardware and VPS.
  * Support for embedded SQLite (<30 MB RAM) and external PostgreSQL.
  * Unified Object Storage backend powered by Apache OpenDAL supporting Cloudflare R2 (zero egress fees), AWS S3, and MinIO.
  * Minimal Alpine 3.24 multi-stage container image (`ghcr.io/sgc-novus/novuswarden:latest`) with a total size of ~50 MB.
* **B2C & B2B Subscription & Licensing Hub:**
  * Added Vue 3 Subscriptions Management view (`/subscriptions`) supporting server-wide unlimited tier and configurable B2C/B2B quotas.
  * Added organization subscription and plan change preview endpoints (`/api/organizations/<id>/subscription/preview`, `/api/organizations/<id>/plan-change-preview`) to guarantee zero-latency compatibility with Bitwarden v2026.10+ client apps.
  * Built-in Air-Gapped License Generator (`.novuslic`) for offline enterprise activations.
* **SCIM 2.0 Enterprise Discovery Protocol:**
  * Implemented standard discovery endpoints (`/scim/v2/ServiceProviderConfig`, `/scim/v2/ResourceTypes`, `/scim/v2/Schemas`) for seamless IdP directory integrations.
* **Cryptographic KDF Boundary Protection:**
  * Enforced strict upper bounds on Argon2id (max 64 iterations) and PBKDF2 (max 2,000,000 rounds) parameters to prevent CPU and memory exhaustion attacks.
* **i18n Quality Gates:**
  * Curated, verified translation catalogs across all `15/15` dictionary files for `en`, `ru`, and `uk` locales (`401` template keys, `161` admin setting names, `144` admin descriptions, and `118` admin UI keys), plus reactive `75`-key frontend i18n with `Accept-Language` quality negotiation.
  * Automated validation tests rendering all `33` email templates across `en`, `ru`, and `uk` in Rust.
* **Modern CI/CD Automation:**
  * GitHub Actions workflows powered by Node.js 26 LTS and latest stable Rust toolchain.
  * Multi-arch container builds (`linux/amd64`, `linux/arm64`) publishing directly to GitHub Packages (GHCR).
