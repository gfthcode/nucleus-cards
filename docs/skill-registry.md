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
