# Rivet

## App version

`src/lib/rivet-version.ts` is the Rivet app version in the sidebar. It has nothing to do with tickets.

After a change to Rivet, bump it once before finishing. Use the largest kind in that request.

- Bug fix: `node scripts/bump-rivet-version.mjs bug` moves the last number (6.9.4 → 6.9.5).
- New feature: `node scripts/bump-rivet-version.mjs feature` moves the middle number (6.9.4 → 6.10.0).
- Major change: `node scripts/bump-rivet-version.mjs major` moves the first number (6.9.4 → 7.0.0).

Do not bump for a question, or for undoing a mistake.
