# Campanile set piece — acceptance notes

- Type: `campanile` (`engine/src/library-ext/campanile.ts`).
- Request: square brick Venetian campanile, corner pilasters, clock, open belfry loggia with arches,
  attic, green pyramid spire with finial; crack 0..1 and collapse 0..1 (shaft telescopes down, spire last,
  rubble grows); anchors top/belfry/base/northCrack; ≤60k triangles.
- Automated: tsc + boundaries clean; unit test builds defaults, poses states 0/0.5/1, no NaN, anchors finite,
  triangle budget; probe/registry/catalog updated.
- Review 1 (2026-11-29): intact clean; rubble rejected as a smooth orange pyramid with dice.
- Review 2: low muted-brick heap, larger bricks, green spire fragment, finial, stone arch/block fragments,
  beams, box chunks grounded on the mound, extra 3/4 stills at collapse 0.3 and 0.6.
- Claude verdict: **accepted with fixes, no new review round**. The vision loop is not re-run at the 130 m
  sheet distance; the director's look check will judge real shot distances.
- Showcase: `sheet.jpg` (4x2: 3 intact angles, 3 rubble angles, collapse 30%, collapse 60%).
