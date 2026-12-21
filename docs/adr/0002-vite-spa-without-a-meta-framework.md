# Vite SPA without a meta-framework

The app is a fully static, offline-first PWA with no server, so we build it as a plain client-side single-page app on Vite 8 + React + TypeScript, with React Router 8 in library (data) mode and `vite-plugin-pwa` 2.x for the manifest and service worker. Meta-frameworks bring server features (SSR, server components, API routes, image optimisation) that are worth nothing here, and in a static export they add constraints and weight without adding anything we use. Do not "upgrade" to a meta-framework for routing or typing convenience: revisit this ADR instead.

## Considered Options

- **Next.js `output: 'export'`**: drops every server feature, needs every dynamic route known at build time (`generateStaticParams`), runs components at build time, has no service worker of its own (third-party Serwist in configurator mode), and `next` is about 199 MB unpacked. Rejected.
- **React Router framework mode, `ssr: false`**: would give generated route types, but renders the root route at build time (browser APIs must be guarded), and its PWA path is either the weeks-old `@vite-pwa/react-router` (0.0.6) or plain `vite-plugin-pwa`, which misses `index.html` in the precache. Rejected.
- **TanStack Router** (code-based): fully type-safe routes and search params, but less standard than React Router. Rejected for a handful of routes.

## Consequences

- React Router's route typegen works in framework mode only, so route type safety comes from a hand-written `routes.ts` (path builders plus checked param hooks), not from the router.
- `@vitejs/plugin-react` runs with the React Compiler on, the recommended default; this brings Babel in as a dev dependency.
- TypeScript runs with `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and `verbatimModuleSyntax`; Vite only strips types, so CI type-checks with `tsc --noEmit`.
- Vite 8 (Rolldown/Oxc native binaries via `optionalDependencies`), `vite-plugin-pwa` and the Compiler's Babel plugin all work with `ignore-scripts=true` (ADR 0001).
