# CLAUDE.md – Working rules for the ClubPub web UI

## Core rule: spec first, then test, then code

1. **Spec:** `docs/spec.md` is the single source of truth for the UI. Every
   change in behaviour starts there (record it in the change log §0.2). The
   backend spec (`../clubpub/docs/spec.md`, "backend §x") is the source of
   truth for the API, feeds and protocol; if the UI spec contradicts it, fix
   the UI spec or ask – **before** writing code.
2. **Test:** Every acceptance criterion (`UI-ACxx`, spec §8) has a test whose
   name starts with its ID: Vitest in `src/**/*.test.ts`, Playwright in
   `e2e/`. Criteria not built yet are `test.fixme` / `it.todo`. When a
   feature is built, enable or sharpen the test first, then write the code.
3. **Code:** Modules and functions that implement spec behaviour refer to
   their section in a comment, e.g. `// Spec: §2.1 Backend client`.

## Hard constraints (backend §5.10.4, spec §7)

- Every function except the map works **without JavaScript**. Forms post to
  Astro routes, which call the API and redirect (spec §2.2).
- **No external resources** at runtime: no CDN, no external fonts or tiles.
- **WCAG 2.1 AA**: labels, focus, contrast, landmarks, error association.
- Links to objects come from API `url` fields (`new URL(url).pathname`).
- All backend calls go through `src/lib/api/` (Origin, Content-Type, Cookie,
  Set-Cookie, X-Forwarded-For – spec §2.1). Never `fetch` the backend
  elsewhere.

## Further rules

- Language: English for everything in the repository (docs, code, comments,
  test names, commits). User-facing text is German (backend ADR 0008).
- Architecture decisions go into `docs/adr/` (numbered consecutively).
- Tasks live in `docs/tasks.md`, each with a reference to its spec section.
- API types: never edit `src/lib/api/schema.d.ts`; run `npm run gen:api`
  (from a running backend) or `npm run gen:api:types`.
- Before every commit: `npm run check`, `npm run build`, `npm test`
  (and `npm run test:e2e` when a backend is available).
- Small, self-contained commits; Conventional Commits
  (`type(scope)!: description`, types `feat fix docs test build ci refactor
  perf chore revert`). Commits are signed off (`git commit -s`, DCO).
- Pull requests are squash-merged: the PR title becomes the commit on `main`,
  so it follows Conventional Commits too (checked by `pr-title.yml`). Shared
  rules for all viberfasend repos: https://github.com/viberfasend/.github
- History stays linear: update branches by rebase, never merge commits. Every change goes
  through a branch and a pull request once the repository is on GitHub; do
  not merge your own PRs.
- The repository is local only until the owner says otherwise: **do not
  create the GitHub repository or push without asking.**
- Changes to `.github/workflows/` or dependencies need an explicit reason in
  the commit or PR.

## Development

- Start the dev server in the background: `astro dev --background`; manage
  it with `astro dev stop`, `astro dev status`, `astro dev logs`.
- Local backend setup: `README.md` ("Local backend"). Do not touch the
  working tree of `../clubpub`; export or use a worktree.
- Astro docs: https://docs.astro.build (routing, components, styling,
  on-demand rendering, `security.csp`).
