# GitHub Reference Registry

## 2026-09-22 — Research Agent MVP

| Repository                                                    | Category                               | Decision       | What we learned                                                                                                                                                                           |
| ------------------------------------------------------------- | -------------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [foilstack/foilstack](https://github.com/foilstack/foilstack) | Trading-card inventory and recognition | Reference only | A card product benefits from separating identity/inventory from later interpretation. Nucleus keeps its own TypeScript, Supabase, and provenance model. No code or dependency was copied. |

The research-agent MVP uses project-native tools and Supabase RLS rather than importing an external Agent framework. This avoids new credential surfaces and keeps the data boundary auditable.

## 2026-09-22 - Skill-guided interface refinement

| Repository | Category | Decision | What we learned |
| --- | --- | --- | --- |
| [DamageLabs/sports-card-tracker](https://github.com/DamageLabs/sports-card-tracker) | Sports-card collection product | Reference only | Collection browsing, private collections, metadata and market views are distinct user jobs. Nucleus keeps its existing routes but makes these jobs clearer on the public entry page. |
| [MarkNenadov/imago](https://github.com/MarkNenadov/imago) | Card identification and collection management | Reference only | Card identity and image-assisted review should lead to explicit review, not silent data creation. Nucleus retains its confirmation-first scanning language. |
| [rhanka/pokemon-cards](https://github.com/rhanka/pokemon-cards) | Mobile collector PWA | Reference only | A collector product benefits from clear separation between a durable personal collection and transient market assistance. Nucleus preserves private-holding boundaries in the homepage and research desk. |

No external code, styles, components, or dependencies were copied. The interface refinement uses the project-native Next.js, CSS Modules, image pipeline, and Lucide dependency already present in the repository.

## 2026-12-19 — Public card example and repository discovery

| Repository | Reference inspected | Decision |
| --- | --- | --- |
| [tcgdex/cards-database](https://github.com/tcgdex/cards-database) | README, multilingual card schema and contribution path | Offer a single card identity and a bilingual example above setup instructions. Keep all card data local to the existing demo. |
| [swar/nba_api](https://github.com/swar/nba_api) | README, examples, static player lookup | Link a reproducible example directly to its method and source records. Retain the existing IDs and avoid new live-data dependencies. |

Both are design references. No implementation, data, artwork or dependency was imported. The new diagram uses the existing public demo amounts. The share button builds a public permalink and discards query strings and fragments.

## 2026-12-20 — Collector workflows

| Reference and file reviewed | Scope | Pattern applied | Exclusions | Score |
| --- | --- | --- | --- | --- |
| [vercel-labs/agent-skills · skills/react-best-practices/SKILL.md](https://github.com/vercel-labs/agent-skills/blob/main/skills/react-best-practices/SKILL.md) | React performance (1.0.0) | Keep compact market rows at the server boundary and index filters once. Verify first interaction with delayed scripts. | Avoid runtime dependencies or applying every convention across unrelated routes. | 96/100 |
| [addyosmani/web-quality-skills · skills/accessibility/SKILL.md](https://github.com/addyosmani/web-quality-skills/blob/main/skills/accessibility/SKILL.md) | Accessibility (2.0) | Use native dialogs, Escape, visible focus, reduced motion and accessible status messages. | Checklist review cannot certify conformance. Exercise with keyboard and mobile layouts. | 93/100 |
| [TanStack/table · packages/table-core/src/features/RowSelection.ts](https://github.com/TanStack/table/blob/v8.21.3/packages/table-core/src/features/RowSelection.ts) | Comparison (v8.21.3) | Use stable IDs for selection across filters and sorting. Keep comparison separate from stars. | Skip a table dependency for a three-card comparison and two views. | 93/100 |
| [ArthurFachel/pokevault · index.html](https://github.com/ArthurFachel/pokevault/blob/main/index.html) | Collection management (main) | Separate variant identity from locally saved collection preferences. Validate stored data before use. | Skip Pokémon-specific identity, art, storage schema and pricing assumptions. Maintenance has not been established. | 76/100 |

The reviewed files or repositories identify the MIT license. All four are references only. Implementation uses local components, tests and the existing toolchain. No external skill scripts, data or artwork were imported from these projects. [Review cache](github-intelligence/github-search-cache.json) records Git blob IDs and the subjective evaluation dimensions.

### CourtMatch season data

Reviewed the [source manifest](https://github.com/gfthcode/courtmatch-analytics/blob/f7128f190f47c6cf4c39c5f0c75e43247795b238/data/manifest.json), tracking schema, matchup navigation and team mapping in the same owner's CourtMatch project. The importer validates the regular-season snapshot, drops zero-possession rows and aggregates individual player rates. Keep independent timestamps for PBPStats and NBA Stats via SportsDataverse. Load a selected player's summary on the server. The external matchup routes receive public player IDs and season only. [Coverage and replay instructions](authentic-card-photo-coverage.md) document fallbacks and limits.

## 2026-12-21 — Private collection and public practice

| GitHub file | Scope | Applied locally | Boundary | Review |
| --- | --- | --- | --- | --- |
| [supabase/agent-skills · security-rls-basics.md](https://github.com/supabase/agent-skills/blob/main/skills/supabase-postgres-best-practices/references/security-rls-basics.md) | Database access patterns | Scope queries by the verified owner in addition to existing database policies. | Review only. No SQL or new grants applied. | 95/100 |
| [supabase/supabase · account-form.tsx](https://github.com/supabase/supabase/blob/master/examples/user-management/nextjs-user-management/app/account/account-form.tsx) | Account forms | Limit selected columns and filters. Release busy state after failure. | No profile schema, file upload or provider code imported. | 93/100 |
| [adobe/react-spectrum · SearchField.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/SearchField.tsx) | Accessible search | Expose a labelled search input and explicit clear and empty states with keyboard support. | Use native controls and existing React. No library installation. | 94/100 |

The [review cache](github-intelligence/github-search-cache.json) records file hashes, license and scoring. The existing clients, database tables and form elements cover the feature. Use [Supabase Auth state changes](https://supabase.com/docs/reference/javascript/auth-onauthstatechange) to clear private views on sign-out. Validate the actual identity with [getUser](https://supabase.com/docs/reference/javascript/auth-getuser), scope mutations to the owner and [verify the returned row](https://supabase.com/docs/reference/javascript/delete). Keep example entries in memory and test the data layer with separate synthetic accounts.

### Fixed controls on the public mirror

Rechecked the accessibility reference above (93/100) for target size and unobscured keyboard focus alongside the [Netlify badge documentation](https://docs.netlify.com/manage/projects/powered-by-netlify-badge/). A delayed 202 × 64 px frame intercepted the navigation on the public mirror. Reserve room for it in app layout while present and keep the host control untouched. Test with and without the frame. No dependency or plan change.

### Local backups and private exports

Reviewed [PostgrestTransformBuilder](https://github.com/supabase/supabase-js/blob/f8c16e3f1596f55ae26f922122b83b307f1ff775/packages/core/postgrest-js/src/PostgrestTransformBuilder.ts), the MIT license and [Supabase range documentation](https://supabase.com/docs/reference/javascript/range) with the existing RLS and React form references. Score 97/100. Use the installed client to read owner-filtered rows in stable, inclusive ranges. Enforce a field allowlist and reject incomplete results. See [attachment headers](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Disposition). Local market backups never go through the account API. No copied code, extra package or paid service.

## 2026-12-22 — Home exhibition

The review used the recording's website area as a visual reference. The gallery keeps existing card images, attributions and routes. It runs without a rendering engine, new scripts, keys or network providers.

| GitHub source | Applied pattern | Scope |
| --- | --- | --- |
| [Choreograph](https://github.com/emilkowalski/skills/blob/main/skills/choreograph/SKILL.md) | Focus a frame, carry that image into details, then restore the view. Account for interrupted motion. | No plugin installation or third-party runtime. |
| [Animate](https://github.com/emilkowalski/skills/blob/main/skills/animate/SKILL.md) | Keep transforms local to the moving object, allow a motion-free path through every interaction. | Use native browser timelines. Test projected geometry separately. |
| [ScrollControls](https://github.com/pmndrs/drei/blob/master/src/web/ScrollControls.tsx) | Time-based damping with an idle cutoff for walking along a curve. | The project uses DOM frames and browser scrolling. No Three.js or canvas renderer. |

The review cache records the Git blobs and assessments. Both repositories publish MIT licenses. No upstream code or packages were installed. Confirm real scrolling, touch, source identity and the original homepage in the collector validation workflow.

## 2026-12-22 — Full gallery catalogue

Reviewed [Swiper virtual slides](https://github.com/nolimits4web/swiper/blob/master/src/modules/virtual/virtual.ts) and its package manifest and MIT license. Reference score 90/100. Keep the number of projected frames constant and map positions to catalogue IDs at camera boundaries. The two curved walls have different periods, so the existing projection remains in place. A separate virtual scroll library would replace the gallery and add another input handler. No dependency or external script was added.

## 2026-12-22 — Museum labels and navigation

Reviewed the [Art Institute of Chicago artwork block](https://github.com/art-institute-of-chicago/artic.edu/blob/93dab758d41c46be21c4990a98de43c5de7b0916/resources/views/site/blocks/artwork.blade.php) and repository license (AGPL-3.0, 88/100). Keep the artwork, label, image credit and gallery location together. Write original observations against the exact scan ID and offer a return to its frame from the record. No template, text, imagery, framework or package was imported. The visit uses existing photographic records, local controls and catalogue filters.

## 2026-12-24 — Approaching a framed card

Reviewed [React Aria useHover](https://github.com/adobe/react-spectrum/blob/5b5b089cd856dbf76a2b893fb75a588fb381838c/packages/react-aria/src/interactions/useHover.ts) (Apache-2.0, 93/100) for input handling. Separate mouse proximity from touch navigation. Use the camera's original frame positions for hit testing, keep the existing click path and offer keyboard focus previews. No code or dependencies imported. A tilt component would compete with the camera's perspective transforms.

## 2026-12-25 — Physical card photos

Checked [sports-cards](https://github.com/gzervop/sports-cards#card-images) for a photo archive and [cardscraper-spider](https://github.com/Jonshish/cardscraper-spider/blob/14f9f9e7e34fa3177930e05f05e836ae104a1f69/setup.py) for a reusable catalogue. Neither supplied verified scans for this batch. Kept the project's reviewed-photo importer and original public listing links. No external code or catalogue dump imported.

## 2026-12-26 — Same-card reverses

Reviewed [fetch-psa-api](https://github.com/brad-newman/fetch-psa-api/blob/b234bc11b9b1b3305724b352b910319cde0ef043/app.py) (47/100, no license confirmed) and [basketball-cards-api](https://github.com/denvermullets/basketball-cards-api/blob/6a6c1e7116ba0f81f35019d61163156ddb0cfeb5/routes/players.js) (32/100, ISC). The former requires PSA access and a certificate number. The latter serves game assets through signed storage URLs. Neither supplied licensed photographs for this list. Kept the existing public source links and checked each reverse against the exact asset, front and printed card number. No external code imported.

Reviewed [Next.js image loading](https://github.com/vercel/next.js/blob/bc742d672dece384d5b9dbbc00121f3c2b7b26e9/packages/next/src/client/image-component.tsx) (MIT, 96/100). Used the decode and mounted-element checks as a reference. The market and detail viewer share a cancellable request per card. We keep the current face in view until the new image is ready. No framework code copied.
