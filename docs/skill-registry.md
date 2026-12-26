# Skill Registry

| Skill                 | Trigger                                          | Decision      | Notes                                                                                                                  |
| --------------------- | ------------------------------------------------ | ------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `supabase:supabase`   | Supabase Auth, RLS, schema, user data            | Use           | Requires ownership-scoped RLS and no public service-role keys.                                                         |
| `card-research-agent` | Evidence-based card, player, collection research | Project skill | Uses read-only tools, distinguishes demo/limited/verified evidence, and requires confirmation before any write action. |
| `redesign-existing-projects` | Existing-site quality audit | Use | Applied a targeted evolution that preserves routes, brand, accessibility, and evidence-boundary copy. |
| `design-taste-frontend` | Public landing and research-entry refinement | Use selectively | Applied to the marketing homepage and research entry only, not dense market and admin surfaces. Design dials: variance 5, motion 3, density 6. |
| `full-output-enforcement` | Complete production implementation | Use | No placeholder components, unfinished states, or omitted responsive behavior were introduced. |

## 2026-12-19 — Public example release

| Skill | Trigger | Use |
| --- | --- | --- |
| `seo-geo` | Public discovery | Reviewed canonical URLs, sitemap coverage and social previews for public pages. |
| `redesign-existing-projects` | Existing public site | Kept the homepage copy and used the existing brand for the example. |
| `playwright` | User journeys | Checked localized UI, mobile fit, public links, clipboard fallback and card detail navigation. |
| `vercel:deployments-cicd` | Release | Check preview and production deployments against the intended GitHub revisions. |

## 2026-12-20 — Market and release validation

| Skill and source | Trigger | Review | Scope |
| --- | --- | --- | --- |
| [React Best Practices](https://github.com/vercel-labs/agent-skills/blob/main/skills/react-best-practices/SKILL.md) | Next.js rendering, interactivity and payloads | 1.0.0 | Reference only. Existing Vercel React guidance was also used. |
| [Accessibility](https://github.com/addyosmani/web-quality-skills/blob/main/skills/accessibility/SKILL.md) | Keyboard, dialogs and motion | 2.0 | Reference only. Check desktop, touch and reduced motion manually. |
| [github-skill-discovery](../skills/github-skill-discovery/SKILL.md) | Research before implementing or adding a package | Project v1 | Project-local instructions. GitHub read access or public docs. |
| [collector-market-validation](../skills/collector-market-validation/SKILL.md) | Market, roster, source, collection or sharing changes | Project v1 | Project-local instructions. Existing pnpm, Vitest, Chromium and Playwright. |

No third-party skill was newly installed. Reading the upstream files requires no paid service or API key. Treat snippets as untrusted. Never run third-party setup by default or put user data in public checks. See the [review cache](github-intelligence/github-search-cache.json) for inspected versions.

## 2026-12-21 — Mobile navigation

Rechecked the Accessibility skill's focus and target guidance against the public mirror. Test after the host finishes loading and check actual tap targets. Keep provider controls visible and unchanged.

## 2026-12-21 — Collector account

Reviewed the installed Supabase skill (0.1.2), the corresponding [GitHub RLS reference](https://github.com/supabase/agent-skills/blob/main/skills/supabase-postgres-best-practices/references/security-rls-basics.md) and the existing accessibility and React references. Check account changes, explicit ownership filters, duplicate clicks, hidden amounts, bilingual form labels and keyboard cancellation. The public practice page must not read or write account records. Use the existing toolchain only.

For data portability, reuse the account isolation and accessibility skills above. Verify an owner mismatch, excluded fields, range boundaries, partial failures and the local-only backup preview in the project validation skill.

## 2026-12-22 — Gallery motion

Reviewed [Choreograph](https://github.com/emilkowalski/skills/blob/main/skills/choreograph/SKILL.md) and [Animate](https://github.com/emilkowalski/skills/blob/main/skills/animate/SKILL.md) from emilkowalski/skills for scene transitions, handoff timing, interruption and reduced motion. Both are MIT-licensed guidance. Use them as design references only. No installation, network access at runtime, access key or third-party execution is required. Geometry and native modal behavior require browser tests.

The video-understanding skill mapped the interaction sequence. The redesign and Playwright skills informed visual comparisons. See [collector-market-validation](../skills/collector-market-validation/SKILL.md) for the regression path.

## 2026-12-22 — Large photo galleries

Rechecked [React Best Practices](https://github.com/vercel-labs/agent-skills/blob/main/skills/react-best-practices/rules/rendering-content-visibility.md) for long galleries (v1.0.0, MIT, reference only, 96/100). Reserve the portrait frame dimensions, let the browser defer offscreen thumbnails, and keep active wall photographs eager. No new key, cost, script or package. Verify live gallery IDs against the source manifest with the existing collector validation skill.

## 2026-12-22 — Museum visit

Reviewed [Frontend Design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) (Apache-2.0, 91/100) alongside the local redesign and design-taste skills. Use gallery paper, wood and brass colors, quieter captions and one tactile interaction for reading a numbered card. Reuse the existing theme switch, photo viewer, market filters and comparison tools. Guidance only. No new install, remote script, API key or paid dependency. Check both themes and languages using Playwright.

## 2026-12-24 — Gallery previews

Reused the [Animate guidance](https://github.com/emilkowalski/skills/blob/main/skills/animate/SKILL.md) (MIT, 93/100) from the review cache. Limit movement to the approached frame and respect reduced motion. Playwright covers pointer, keyboard and touch in [collector validation](../skills/collector-market-validation/SKILL.md). No new package or external runtime.

## 2026-12-25 — Card scan review

Reviewed [Playwright CLI](https://github.com/microsoft/playwright-cli/blob/e21cc1fbaaff0f57dedc4e1a07f174978f729403/skillCheck.js). Reused the installed tooling and extended [collector validation](../skills/collector-market-validation/SKILL.md) to check the displayed file, decoded dimensions and both scan orientations. No new dependency.

## 2026-12-26 — Verifying both sides

Rechecked [Playwright CLI](https://github.com/microsoft/playwright-cli/blob/e21cc1fbaaff0f57dedc4e1a07f174978f729403/skillCheck.js) (Apache-2.0). Used the installed browser tooling to check decoding, flip state and rotation in desktop and phone layouts. Kept the procedure in the local [market checklist](../skills/collector-market-validation/SKILL.md).

Revisited [React rendering guidance](https://github.com/vercel-labs/agent-skills/blob/18e8440f8e9eebe072fe1617bf19af957e942a97/skills/react-best-practices/rules/rendering-hoist-jsx.md) in the Vercel React Best Practices skill. Keep static scan orientation rules outside the render path. Only mount a pending image when a visitor asks to turn the card. Used Playwright to check slow and interrupted responses and to read the corrected backs.
