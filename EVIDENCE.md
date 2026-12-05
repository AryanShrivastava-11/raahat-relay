# Codex evidence pack

## Why I changed the first demo

When I tried the flood exercise, I could choose which road to check. But the villages and roads had already been chosen for me. My first question was how a relief coordinator could use this for their own area. I wanted someone to open Team maps, find a place they recognise, and choose their own depot and destinations. I kept the three-call exercise so a first-time visitor could learn what a road report changes.

I developed the concept with Codex, made the product decisions and tested the map myself. I asked Codex to propose technical approaches, implement the changes and check them. Three decisions show how we worked together.

| What I noticed or asked for | What Codex implemented and checked |
| --- | --- |
| Choosing an area on a familiar map felt easier than drawing roads or preparing JSON. I wanted to choose places beyond Sonai and reopen an example without creating a duplicate. | Codex built an area picker that turns OpenStreetMap roads into a local workspace. It checked area selection in Jaipur and Porto, then verified that reopening Sonai preserved a recorded closure. |
| In Brookefield I could see a cross street that the planner had skipped. I marked it in a screenshot. I also wanted to remove a road I had added by mistake. | Codex reproduced the missing section of 1st Main Road, revised the road selection and grouped sections by street. It also tested tracing the missing connection in an older workspace and deleting it after recording a report. |
| I asked what the coordinator could do when supplies might need to travel by air. | Codex added cargo requests linked to a destination’s road reports. In the Riverside exercise it checked that receiving 25 of 40 cartons left 15 outstanding, and that reopening a road prompted the coordinator to review the request. |

## Understand

The problem we chose was deciding which road report to request when a coordinator has limited calls and several villages to reach. The Cachar satellite flood assessment supplied historical context. The training roads and volunteer reports were simulated. Field interviews and operational validation are pending.

## Plan

The conversation established a depot, a road graph, two searches for reachability, and counterfactual ranking of potential calls. The release uses an eight-village scenario with a detour so a closed crossing does not automatically imply isolation. A single-device implementation keeps the exercise reproducible and works offline.

## Build

Codex implemented the graph, report ranking, browser persistence, interactive canvas map, responsive dashboard, route inspector, field log, and replay controls. The initial conversation proposed a server-backed stack. A browser-local implementation supports the requested portable demo with no installation. The separate engine is shared by the website and Node tests.

## Test

Nine Node tests cover network integrity, initial counts, rankings, detours, alternate paths, saved-state sanitisation, replay and final outcomes. The consistency test enumerates all 81 partial assignments against each compatible complete road configuration. The deterministic benchmark compares the policy with all 24 possible three-call orders across 16 possible worlds.

## Review

Browser checks observed the opening counts, Market Bridge report, three affected villages, the three-call finish, the field log, reload persistence and reset. Visual inspection identified a crowded brand treatment and a village label near the map overlay. Spacing and map padding were adjusted. Ranking is a greedy information-gain heuristic with equal village weights. It does not model medical urgency, observer errors, travel time or field safety.

## Document

README.md includes the problem, algorithm, demo script, file guide, scope, source citation and repeatable benchmark commands. AGENTS.md records the rules for preserving semantics and the offline release.

## Ship

The release includes a browser-openable single-file demo and the full source project. The local preview was served over HTTP and exercised in the in-app browser. The [public source repository](https://github.com/AryanShrivastava-11/raahat-relay) and [live field desk](https://raahat-relay-fielddesk.gauzyhouse2.chatgpt.site) are available for review.

## Automate

The included GitHub Actions workflow checks every push and pull request once installed in a GitHub repository. Local tests and the benchmark ran during development. A hosted GitHub Actions run has not been performed.

## Model and reasoning record

The implementation used the GPT-6-based Codex assistant identified in this chat. Work included source research, algorithm design, local implementation, automated testing, browser interaction and release packaging. The trace specifies no independently verifiable reasoning-effort tier or per-stage model switches. Decisions that need exact correctness, including road access and the call budget, use deterministic code at runtime. The product requires no model API or paid inference.

## Custom-map iteration

User feedback identified the fixed scenario and map interaction problems. The revised team desk accepts a local image or blank sketch, named depots, villages, junctions, road connections and time-stamped field observations. The original training exercise remains available. Both use the same graph analysis. The team workspace distinguishes an unmapped village from an observed closure.

The training renderer formerly drew three overlapping copies of the terrain. It now draws one, tests road segments for taps, and tracks the initiating pointer during a drag. Browser testing created a new blank map, placed a depot and village, connected a road, recorded an open report, reloaded the map, checked report history and exercised the zoom and fit controls. Additional automated checks cover custom networks, incomplete mapping, delayed reports, snapshot roundtrips and import validation. Field usefulness remains unverified.

## Tie explanation and map deletion

I questioned the last call after Market Bridge and Canal Road. Simulating both outcomes for Old Ford and Hill Pass gives identical scores. Each closure rules out the Rupnagar detour. Each open result leaves its other crossing unknown. Charpara's embankment is already closed. The queue now identifies tied recommendations and names the villages affected by each possible answer. A regression test covers both choices.

Browser checks replayed the first two calls and verified both options display “tied first”. A separate test workspace held two disposable custom maps. Cancelling a deletion preserved the selection. Confirming deletion removed the named map after a reload and preserved the other map. All 15 automated tests passed; the synthetic benchmark results were unchanged.

## Offline real-area setup

The build retrieved an OpenStreetMap extract for southern Cachar and selected connected corridors around Sonai. The reproducible area builder preserves junction topology, road curvature, mapped bridge boundaries and OSM source IDs. Teams choose a depot and three village or hamlet access points before creating a new workspace. Fields for observations begin empty. See AREA-DATA.md for attribution, selection criteria and omitted routing constraints.

Four new automated tests check connectivity and source provenance, all supported depot/destination combinations, invalid selections and independent workspaces, snapshot roundtrips, and picking roads along their bends. All 19 tests passed. The unchanged synthetic benchmark remains specific to the training graph. Browser testing used the single-file release, changed the depot to Binnakandi, selected three destinations, observed all three as unverified, recorded a test closure, reloaded the document and recovered the report history. The real-area planning model has not been field validated.


## Viewport-based area picker

The coordinator asked to choose a real area on a familiar map. The regional release adds a bundled Leaflet map, a larger southern Cachar extract and a picker for one depot and three destinations. The selected viewport and road connectivity determine the available trips. The map previews the saved roads before the coordinator opens a local workspace. The Sonai shortcut and custom-map workflows remain available.

Three additional automated tests cover viewport clipping, disconnected places, choice-dependent routes, provenance, report persistence and invalid selections. All 22 tests passed. Browser testing of the standalone release verified that a zoom changed the offering from 14 named places to 10. Selecting Sonai, Kalagram, Machhkhal and Bhuban Hills produced a 63-section workspace. A recorded test closure survived reload. Direct clicks on Sonai, Sonaimukh, Amjurghat and Binnakandi produced a different 59-section preview. The one-click Sonai demo opened with 92 roads and empty history. These are functional checks. Suitability for flood operations still needs coordinator trials.


## Worldwide selection and saved example reuse

The first-visit Team maps screen now opens a world map with place search and coordinate entry. A bounded download builds the road graph on demand. The coordinator can tap roads between existing junctions, name the stops and save a field workspace. The offline Cachar example moved into the map guide. A stable demo identifier and recognition of earlier saved examples allow repeated visits to reuse reports.

Browser testing on a clean origin exercised the standalone release over local HTTP. A name search for Jaipur, Rajasthan produced a working three-section field map. Coordinate entry in Porto produced a two-section map. Reloading recovered its saved name and its named destination, Bolhão access. In the same browser, a test closure in Sonai survived switching to the Jaipur workspace, reopening Sonai through the guide, and reloading. The saved list still contained a single Sonai example. During testing, saving immediately after editing a stop label exposed a stale preview name. The save action now reads the current form values and the Porto test verified the fix.

Additional automated tests exercise geographic bounds, coordinate entry without a geocoder, source road restrictions, disconnected stops, alternate routes, snaps inside a shared road segment, import roundtrips and older saved example recognition. No relief-team field trial has been conducted.


## Air requests and road changes

The field desk now supports local cargo requests from village rows and mapped destinations. Requests capture the cargo, quantity, total weight, deadline, receiver and a snapshot of road access. The current village classification is compared with the last reviewed classification. An open request stays available for the coordinator to retain or close. Receipts track quantities independently of the transport decision.

In a browser on an isolated local origin, the offline Riverside exercise began with a request for 40 cartons. A receipt of 25 left 15 outstanding. Reporting the East bypass open established an alternate truck route. The network showed a review alert, and the request kept its original bridge-closure evidence. Keeping the request open and reloading preserved both the decision and the receipt. Closing it later retained the outstanding balance. A second request for blankets was created from the village row. The printable HTML brief downloaded successfully and its contents included the original road report, updated access, receiving team and partial balance.

Six new tests exercise backward compatibility, relevant evidence, alternative routes and stale reports, review decisions, partial and full receipt, closure, import validation and JSON roundtrips. All 33 tests passed. The Riverside exercise uses fictional field reports. Live dispatch and field effectiveness have not been tested.

## First map and workspace switching

Two fresh browser origins reproduced the dropdown snapping back to the first example. After the fix, opening Sonai first and choosing **Choose a map area** returned to the world map. Selecting Sonai again reopened the same workspace, and selecting the air-support example opened Riverside. On the other origin, Riverside was the first map. A receipt for 25 of 40 cartons survived switching through the area picker, opening Sonai, returning to Riverside and reloading the page. Each example appeared once in the list. A custom map created in a second tab appeared in the first tab's dropdown without a reload.

## First visit, selected-road explanations and training navigation

During the first-visit redesign, we reviewed how the desk explains the effect of checking an unfamiliar road. The previous team card described the first ranked road even after selecting a different one. The updated card, map rings and village table all follow the selected road. The existing ranking policy still determines the suggested check. The first visit offers an area search and a separate three-call exercise. Training now has one navigation entry, with village routes and field history available on the same screen.

On a fresh browser origin, Find my area focused the search field. In training, calling Market Bridge updated three villages, expanding the field log showed the observation, and undo restored the call. Opening the guide from training exposed its practice instructions. Its offline-map shortcut opened Sonai. The initial road named Amjurghat and Binnakandi under the closure outcome. Selecting the J3–J37 road removed those names, and returning to the suggestion restored them. Recording the suggested closure changed those same two villages to Mapped routes blocked. The air-support guide opened the Riverside example with its original 40 cartons outstanding. At a 390-pixel viewport, the network and scrollable guide fitted the screen. These browser checks used fictional observations on a local origin. No participant usability trial has been conducted.

## Missing Brookefield cross street and section editing

I supplied screenshots of a depot, three destinations and a missing cross street near 12.962, 77.713. Approximate stop positions on a downloaded Brookefield OpenStreetMap extract reproduced the previous 14 section labels in sequence. The old algorithm omitted the stretch of 1st Main Road on OSM way 29457689 between 2nd Cross Road and Arvind Avenue. The updated planner included that stretch, producing 20 unverified reporting sections under nine street entries. The coordinates were reconstructed from the screenshots.

The standalone browser release imported the previous workspace JSON. Its 14 sections appeared under eight street entries. A trace connected two existing road interiors along the missing cross street, a field report was recorded on it, and cancelling a deletion kept it selected. Confirming deletion and reloading preserved the tagged historical observation. In the regenerated map, placing a school shelter directly on the cross street gave it a mapped connection requiring verification. Tests exercise street grouping, automatic cross streets, stored geometry, splitting, saved observations and removal.
