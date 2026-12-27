# Green15 rollout plan — soft launch

Date: 2026-12-27
Status: rollout preparation; not a public launch authorization.

## Product position

Green15 is a sports research and analytics product. Lead with research depth, historical audits, transparent evidence, and the ability to inspect how a projection was formed. Do not position it as a guaranteed-profit service, a sportsbook, or a source of "locks."

Core message:
> Research the board. Inspect the evidence. Track what holds up.

Supporting messages:
- Detailed player-prop breakdowns across supported sports.
- Recent form, matchup/H2H, role, injury context, opponent splits, and Clover checks.
- Evidence provenance and exact market-price history where available.
- Historical audits and shadow tests that keep experimental learners separate from live outputs.

## Historical result guardrail

The best match for the remembered "+45 units" is the current Dec. 27 `audit/modelcare/latest.json` `boxes.singles_all` record: Nov. 17–Dec. 26 (31 graded days), 602 straight-pick selections, 327 wins and 275 losses, +45.68 flat units, +7.59% ROI. The code identifies this as the S3 Top-20 singles selection policy. Its recorded settings are: 20 picks maximum per slate day; 3+ books; tested price range -150 to +120; model value capped at 6 percentage points above price break-even; no NHL player props; NBA player props limited to players ranked in their team's top 7 by minutes over the prior five games; NBA spreads allowed (one per game), while NBA totals and NHL/NFL spreads are excluded; one pick per player; candidates sorted by value, then chance. A Fanatics take/line guard also filters blocked or mismatched lines. The record's unit return is a retrospective ledger replay, not verified personal-account profit or proof every logged price was executable. The same artifact reports a separate 28-day Top-20 scorecard of 542 picks, 293–249, +38.32 units, +7.07% ROI; the older Dec. 20 report had 482 picks, 266–216, +44.38 units, +9.21% ROI. These are different windows/calculations and must not be blended. The S3 notes say the rule was chosen after a prior backtest and that earlier S1 versions lost money in each of the four weeks before the initial good week; the current scorecard's 7-day ROI was -0.74%. Do not use "+45.68 units", "+44.38 units", ROI, win-rate, CLV, "proven edge", "profitable", or similar claims in public ads or store listings unless a new, independently reproducible, timestamp-matched validation package supports the exact claim and required disclosures.

## Rollout gates

### Gate 0 — private owner validation
- Keep the app private while verifying the merged provenance panel against real board payloads.
- Confirm that existing recent-game, H2H, similar-matchup, role, injury, opponent-split, and Clover panels remain intact.
- Verify that missing source timestamps, price receipts, and holdout fields display as missing rather than inferred.
- Collect fresh quote history using the corrected retrieval-time capture; do not backdate historical records.
- Keep experimental learners in shadow. Do not alter production picks, grades, ranks, probabilities, stakes, or settlements.
- Complete a real iPhone/browser walkthrough with signed-in and signed-out accounts.

### Gate 1 — closed beta
- Invite a small group of adult testers only after privacy, account access, and data-source terms are reviewed.
- Use a feedback form for bugs, confusing explanations, stale data, and missing markets.
- Track app crashes, board load success, detail-panel load success, data freshness, and evidence coverage.
- Do not ask testers to place bets or promise financial outcomes.

### Gate 2 — limited public web release
- Publish a factual product page and clear product limitations.
- Add privacy policy, terms, contact/support route, data-source disclosures, age/territory restrictions where applicable, and responsible-gambling resources.
- Confirm the site and app do not facilitate wagering or redirect users in a way that violates platform, provider, or jurisdiction rules.
- Launch with organic product demos before paid acquisition.

### Gate 3 — app-store / wider launch
- Only proceed after confirming whether the current product qualifies under Apple and Google policies for sports betting/gambling-related apps in each target territory.
- Use actual in-app screenshots captured from the production build; never substitute AI-generated mock screens for product screenshots.
- Complete accessibility, security, privacy, analytics-consent, support, and release rollback checks.
- Public performance claims remain disabled until the disclosure standard is met.

## Website copy draft

### Hero
**See the research behind every projection.**
Green15 brings sports data, matchup context, market information, and multi-check analysis into one place—so you can inspect the evidence instead of relying on a headline.

Primary CTA: **Explore Green15**
Secondary CTA: **See how the breakdown works**

### Feature blocks
1. **Deep prop breakdowns** — recent performance, H2H, similar matchups, role, injury context, and opponent splits.
2. **Clover research** — a multi-check framework that makes supporting and missing evidence visible.
3. **Market context** — compare available prices and market movement while keeping accepted execution prices distinct.
4. **Historical audits** — review samples, model versions, holdout status, and what has or has not been validated.

### Trust note
Green15 is a research and analytics tool, not a sportsbook or financial service. Projections are uncertain. Historical results do not guarantee future outcomes. Some data fields and validation windows may be incomplete; the product labels missing evidence rather than filling gaps with assumptions.

## Social ad copy

**Version A — research-first**
"Don't stop at the pick. Open the breakdown. Green15 brings recent form, matchup context, role, injury information, market context, and Clover checks together so you can inspect the research behind a projection."

**Version B — transparency-first**
"Every model has to answer for its data. Green15 is building around source provenance, historical audits, and visible validation—not hype."

**Version C — product demo**
"One board. Deeper context. More of the evidence in view. Follow the Green15 rollout for product walkthroughs and research updates."

## Creative asset rules

- Use the generated arena/phone collage only as an atmospheric campaign concept or background, not as a literal screenshot of the current app.
- Before publishing a feature ad, replace any mock phone screen with a real, current screenshot captured from the app.
- Do not use AI-generated player likenesses, team marks, league marks, sportsbook logos, or app-store badges as endorsements.
- Keep creative focused on the product workflow, data inspection, and research transparency.
- Never add unsupported hit-rate, ROI, units, CLV, "guaranteed", "lock", "proven profit", or "beat the books" claims.

## Release checklist

- [ ] Confirm merged site and backend commits are present on main.
- [ ] Verify current public site URL and Pages build result.
- [ ] Test provenance UI on real board records, including records with missing fields.
- [ ] Confirm existing breakdown sections are unchanged.
- [ ] Obtain fresh, correctly timestamped quote archive; reach at least 30 days before price/CLV marketing claims.
- [ ] Capture accepted-price receipts before making bettor-CLV claims.
- [ ] Re-run chronological, timestamp-matched, game-grouped holdouts with uncertainty intervals and multiple-testing controls.
- [ ] Resolve outstanding NHL settlement discrepancies and unmatched player identities.
- [ ] Complete signed-in iPhone and desktop browser tests.
- [ ] Publish privacy, terms, support, data-source, age, territory, and responsible-play pages.
- [ ] Review Apple, Google, advertising-platform, data-provider, and applicable jurisdiction rules.
- [ ] Capture real app screenshots and create final store/social creative.
- [ ] Start with a private/closed beta; expand only after reliability and evidence gates pass.

## Rollout measurement

Track:
- successful first load / total sessions;
- successful board refresh / refresh attempts;
- prop-detail open success / attempts;
- evidence fields present / fields expected;
- quote freshness and exact-price coverage;
- crash-free sessions and support-reported defects;
- tester retention and qualitative usefulness.

Do not optimize the rollout around bet volume, deposits, losses, or users chasing a target return.
