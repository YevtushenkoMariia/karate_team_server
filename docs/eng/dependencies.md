# Dependency updates

## How it works

Patch and minor updates arrive via Dependabot
(`.github/dependabot.yml`): every Monday, as two grouped pull requests —
production and development. CI runs type-checking, lint, module
boundaries, tests and the build on those PRs, so a routine update is a
diff review away from being merged.

Major versions of the key packages (`prisma`, `@prisma/*`, `fastify`,
`typescript`) are deliberately **not** proposed by Dependabot: each one
needs the changelog read and code changed. They are taken manually, one
package per pull request.

## Manual major update

1. `npm install <package>@<version>` — one package at a time.
2. `npx prisma generate` (if Prisma was touched) and `npm run typecheck`.
3. `npm run lint`, `npm run check:boundaries`, `npm test`,
   `npm run build`.
4. For Prisma, also `npx prisma migrate deploy` against a test database:
   generator and adapter changes only show up against a live database.
5. The commit message states what changed in the code, not just the
   version number.

## Waiting in line

| Package               | Now      | Plan                                                                                                                          |
| --------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `prisma`, `@prisma/*` | 7.x      | Move to 8.x once released and documented; update together with `@prisma/adapter-pg` and verify the `prisma-client` generator. |
| `typescript`          | 7.x      | Stay on 7.x; the next major waits for tooling support.                                                                        |
| `typescript-eslint`   | not used | Bring back in place of `oxlint` as soon as it supports TypeScript 7 (today the installer refuses outright).                   |
| `@sinclair/typebox`   | 0.34.x   | Pre-1.0: a minor may break types, so update it in its own PR and check the response schemas.                                  |
| `fastify`             | 5.x      | A major goes together with every `@fastify/*` plugin — they are pinned to the core version.                                   |

## Why `overrides`

`@prisma/config` pulls an older `effect` than the rest of the tree, so
`package.json` overrides it to `effect@^3.22.1`. Once Prisma bumps that
dependency upstream, the block must go: a stale override silently pins a
version nobody expects any more.
