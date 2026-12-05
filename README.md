# Raahat Relay

![Raahat Relay flood response desk with the fictional Barak Valley road network](docs/images/relay-cover.svg)

A flood-relief coordinator has three calls to figure out which villages a supply truck can reach. **Which crossing should they ask about first?** Raahat Relay shows what an open or closed report would establish, names the villages affected, and updates the map when a volunteer calls back.

**[Open the live desk](https://raahat-relay-fielddesk.gauzyhouse2.chatgpt.site)** · **[Play the three-call exercise](https://raahat-relay-fielddesk.gauzyhouse2.chatgpt.site/#overview)** · **[Read the Codex evidence pack](EVIDENCE.md)**

## Try it in one minute

1. Open the three-call exercise. Eight villages are on the map and four have uncertain truck access.
2. Call the volunteer at **Market Bridge**. A truck has crossed. Three villages now have a reported route from the depot.
3. Check **Canal Road**. Its closure still leaves a possible detour. Inspect the next recommendation to see exactly what another call could settle.

## Use it for a team map

Choose a service area, mark the depot and up to three initial destinations, then open the field desk. Select a road to see which villages depend on it. A coordinator can record the source and time of a field report, trace a missing connection, or attach a shelter to an existing street.

![Brookefield area picker showing local streets and the depot and destination controls](docs/images/area-picker.png)

If supplies are outstanding, the coordinator can prepare an air-support request and record partial deliveries. If a road reopens, the desk flags the request for review. The Riverside exercise lets you test this with 40 cartons of drinking water.

Workspaces save in the current browser. Export a JSON copy for another shift or device. Downloading a new area needs internet. Saved maps and bundled examples work offline in the standalone release. [Field guide](FIELD-GUIDE.md) · [Map sources and coverage](AREA-DATA.md)

## Why the desk recommends a crossing

For each unverified crossing, the engine tries both possible reports and counts how many uncertain village assessments each would resolve. It ranks the crossing by the smaller of those two counts first, then by their sum. Equally informative checks are marked as tied.

On the fixed training scenario, the recommended three calls resolve **8 of 8 villages**. Random call order averages **6.75 of 8** across all 24 orders. This benchmark measures a fictional network. Field effectiveness still needs a coordinator trial. [Benchmark code](scripts/benchmark.js)

## Run locally

From the repository root, serve the bundled site with Python 3.

```sh
python3 -m http.server 8000 --directory dist
```

Open [localhost:8000](http://localhost:8000). The app uses plain JavaScript, Canvas and bundled Leaflet. To generate the double-clickable HTML demo and source ZIP, run `python3 scripts/release.py release`.

## Verify the build

With Node.js 22 or newer, run the same checks as the GitHub Actions workflow.

```sh
node --test tests/*.test.js
node scripts/benchmark.js
```

The [Codex evidence pack](EVIDENCE.md) records the eight lifecycle stages, design decisions, user-reported bugs and verification results. [Agent instructions](AGENTS.md) · [Automated checks](.github/workflows/checks.yml)
