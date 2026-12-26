---
name: collector-market-validation
description: Validate the Nucleus Cards catalog, public sharing, research, portfolio and release across desktop and phone.
---

## When to use
Use after changes to cards, roster, filters, research, comparison links, the app shell or personal holdings.

## Inputs
Clean revision, expected source manifests and dates, approved public URLs and a local production build. Use anonymous sessions or synthetic local fixtures.

## Workflow
1. Reconcile public-card-photos.json and nba-official-roster.json by personId. Check uniqueness, source URL, card number, date and exact identity. Separate demo rows, directory records, verified photos and sales.
2. Run `pnpm check`. Run `E2E_PORT=3189 pnpm test:e2e` after building, using an unused local port. Verify that the test server serves that revision.
3. Inspect home, market, team directory, single-card viewer, research, login, example and portfolio on desktop and phone. Exercise keyboard focus, Escape, reduced motion, first interaction on a slow connection and switching languages.
4. Try an alias, accented name and exact card number. Scroll past the first batch. Switch views, save filters, compare two and three cards, reopen a copied URL and check manual copy without clipboard permission. Confirm public links exclude private state, preview hosts and account arguments.
5. Test image failure, source attribution and missing sale values. A missing value must not create a zero valuation or fictional profit. Check dates and separate CourtMatch performance from sale evidence.
6. Verify the CourtMatch season, source dates, ID and name match, games and matchup denominators. Test an archived row and an unmatched player. Test a two-player external link, local preferences and blocked private reads. Do not load private holdings for a general research question. Check the first click with scripts delayed.
7. Exercise /practice from a real card and the login page. Verify exact card ID, input validation, original currency, hidden values, cancellation, deletion, no writes and no retained entries after refresh. Keep private data out of analytics, public links and evidence files. Simulate a missing private collection, account switch, zero-row delete and failed read with isolated fixtures.
8. Use synthetic fixtures to test export scope, signed-out and switched accounts, missing pages and excluded columns. Try a device backup in a fresh browser context. Confirm a bad file, stale preview or full filter list never replaces an existing list. No private account is needed for these checks.
9. After an authorized release, correlate the merged SHA with CI, deployment and the public host. Check /api/cards/photo-coverage, the first public cards, an example and a shared comparison on the actual deployment.
10. After the host badge loads, hit-test the centers of all five mobile destinations and the comparison tray. Verify the same layout without a badge and confirm that the menu opens and closes by keyboard.

## Tools
pnpm, Vitest, Playwright, read-only public endpoints, GitHub and configured deployment integrations.

## Validation
Compare counts with the active manifest, never a target contract count. Inspect real mobile and desktop renders. Review failed source links independently of build success.

## Failure modes
Keep rejected entries out of the catalog. Preserve the previous release on failed checks. If a site or an optional image is unavailable, report that precise scope and distinguish automated, local and live evidence. Do not write to production user accounts.

## Output
Revision, tested URLs, pass counts, data coverage, unresolved gaps and rollback reference.

## Home exhibition

Compare the full exhibition ID set to all eligible public photo records, keeping the classic six-card rotation separate. Only nine physical frames should be mounted at a time. Walk past the opening group and through the last-to-first seam in both directions. Scrub to the end and verify the browser only requests images for the committed position. In list mode, scroll past the fold, test the last card and check an alias and a punctuated card number separately. Confirm the selected gallery ID, photo, detail link, and bag entry still agree. Check that each distinct photo decodes on the public host, logging missing cards separately from the manifest count. At desktop and phone widths walk forward, reverse, drag, focus a near and distant frame, then enter and leave details. Check the title, exhibition labels, right drawer and navigation for overlap. Confirm that vertical touch scrolling reaches the collector dashboard. Repeat with reduced motion and a keyboard.

Change the mat, size, caption, frame and quantity. Reload the local bag, compare two distinct IDs, delete test entries and check blocked storage. Check /classic and /market as separate routes. No order, holding, price or account write should result from trying a frame.

## Gallery guide and study table

Open /#collector-desk on a phone and a desktop. Follow each stop, check that the wall label describes the selected scan and confirm the printed card number and edition before publishing a caption. For /#reading-table, verify both sides and the magnified stamp against the same record. For Whitmore the checklist number is 129 and the right-hand stamp reads 060/299. Omit the study if its reviewed back disappears.

Use a keyboard to flip, then visit the record and return to /?exhibit= using its link. Check the resulting frame ID against the record. Open a themed case and compare its count with the filtered market. Check both languages, both themes after a reload, narrow screens and reduced motion. Keep demo changes distinct from photographic evidence.

## Proximity preview

Approach a distant frame from 10 px outside its edge. Confirm the enlarged scan and label match, the slider stays put, and moving to the next original frame switches the single preview. Check a long label and both edges above the controls. Verify Tab, Escape, click, reduced motion and touch scrolling without a sticky preview.

## Incoming physical scans

Compare the previous manifest by person ID and check each new card number against its source. For a combined front and back, inspect the original panel order, flip in the detail viewer and verify the whole card edge on desktop and phone. Scroll each new gallery entry into view separately before checking its image URL, decode and nonzero dimensions. Match the same card ID on the home catalogue and the player's directory row. Record source timeouts, identity conflicts and missing scans separately.

## Same-card reverses

Match the exact asset, set, year, parallel and printed card number before adding a reverse. Confirm that both sides decode. In the market, verify that only paired cards have a flip button and that returning to the front preserves URL, filters and keyboard focus. Fail the reverse load and check that the original front and a retry remain accessible. In the enlarged photo dialog check four quarter turns, both edges, and reset on side change and reopen.

Throttle or hold a reverse request. Check that it starts on demand, preserves the visible scan, card height and keyboard focus, and can be cancelled. Release the late response and confirm the active side stays unchanged. Try failure, timeout and retry, including a rotated photo in the enlarged viewer. Check both panel edges and the printed text direction on combined originals at narrow and wide widths.
