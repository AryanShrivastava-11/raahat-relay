# Raahat Relay

An offline-capable flood-response planning prototype with a local team workspace and a separate training exercise. You coordinate a relief depot, eight villages and three verification calls. The website ranks which crossing to check next and explains what each possible answer would establish.

## Run the demo

Open `dist/index.html` in a modern browser. JavaScript, styles and map artwork are bundled locally. For a stable browser storage origin, run `python3 -m http.server 8000 --directory dist` in the project directory and open `http://localhost:8000`. The distributed single-file HTML release runs by double-clicking it. No API keys, sign-in or build step are needed.

## Open the preloaded Sonai area

On a fresh visit, **Team maps** opens the Sonai, Cachar road network. Choose a planning depot and three destinations from the village and hamlet access points. Select **Open field desk** to save a separate workspace with road geometry in place. Returning users can select **Open Sonai area** from an existing workspace.

The extract contains eight named locations, 75 road junctions and access points, and 92 reporting sections. Routes and classifications use only the selected corridors. Faint reference roads sit outside the planning graph. Select a road on the map or from the menu to record a report about that whole section. Every section starts unverified. The OSM origin, licence and preparation details are in [AREA-DATA.md](AREA-DATA.md).

## Use your own map

Choose **Team maps**, then **Create map**. Upload a local PNG, JPEG or WebP, or start with a blank sketch. Add the depot first, then villages and junctions. Connect the places with the relevant roads. Each connection starts unverified. An uploaded image is a backdrop and the coordinator supplies the road connections.

Record who observed each road, when it was observed and whether trucks could pass. The most recent observation for each road controls the analysis. A village with no mapped connection has its own label. The team desk has no three-call limit. Reports stay in browser storage. Export the workspace to hand over a snapshot, and import it as a separate copy on another device. Exports include the backdrop and report contents. Simultaneous devices do not synchronise.

A useful field test is to replay a previous shift with one coordinator. Time the map setup and compare how many correct village assessments they reach after the same three calls using their usual tools and this desk. Record cases where an omitted road or an old observation changed their conclusion.

Select **Team maps → Saved maps → Delete map** to remove one workspace, including its reports, from this browser. The dialog displays the map name before you confirm.

## One-minute walkthrough

1. Select **Overview** under **Training exercise**. Eight villages are tracked. Three are reachable, four uncertain, and one isolated.
2. Call the field volunteer at Market Bridge. The exercise report confirms a truck crossed it. Ujanpara, Kamaltola and Dhankandi become reachable.
3. Check Canal Road. It is closed. Rupnagar remains uncertain because an unverified detour exists.
4. Old Ford and Hill Pass now tie. Both are needed for the Rupnagar detour. Choosing Old Ford reveals its closure, which eliminates the detour. The desk now classifies all eight villages. Open Field log to inspect the evidence in order.
5. Undo the last call or restart the exercise. Try checking Hill Pass first and compare what you learned.

The scenario has fixed answers, so alternative call orders can be compared fairly. Calling a volunteer reveals an authored message. It never places a real call.

## How it works

The browser runs a deterministic graph engine. A breadth-first search over reported-open roads finds confirmed routes. A second search adds unverified roads, giving an upper bound on reachable villages. Villages in the second set only are uncertain. Villages outside both sets are isolated within the mapped exercise.

For each candidate crossing, the engine simulates one open and one closed report. It ranks by the smaller number of newly resolved villages first, then the sum across both outcomes, then a stable crossing ID. This is a one-step heuristic. Two uncertain roads in series can require two calls to reveal their full value. Real-world priorities would also depend on urgency, travel time and report reliability.

The cartography uses canvas, schematic road geometry and generated contours. Controls support zoom, dragging and fitting the map. The road selector and village table provide keyboard alternatives to map selection. Village details show an example path and the state of each road. In the training exercise, browser storage remembers the ordered crossing IDs on this device. The field log supports undo.

## Evidence and scope

The historical context comes from [NRSC’s 2022 Cachar flood assessment](https://www.nrsc.gov.in/nrscnew/assets/pdf/maps_dms/Cachar_Assam_2022_VAP.pdf). All village placements, roads, truck conditions and volunteer reports in the exercise are illustrative. The project has no live flood or traffic feed, multi-user dispatch backend or operational validation.

The project uses plain JavaScript, HTML and CSS so judges can run a complete exercise without installing software or relying on a map provider. Production code has no package dependencies. Node.js 22+ is used for tests and benchmarking.

## Verify

```sh
node --test tests/*.test.js
node scripts/benchmark.js
```

The benchmark enumerates all 24 distinct three-call orders for the same budget. On the fixed demo, following recommendations resolves 8 of 8 villages. Uniformly random call order averages 6.75. Across all 16 equally weighted open/closed assignments, the respective means are 7.5 and 6.75. These results describe this particular synthetic network.

## Source guide

| File | Role |
| --- | --- |
| dist/engine.js | Scenario, network search, saved-state validation and crossing ranking |
| dist/cartography.js | Map rendering, hit testing, zoom and pan |
| dist/app.js | Navigation, exercise flow, village routes, field log and state persistence |
| dist/index.html and dist/style.css | Responsive operations desk |
| tests/engine.test.js | Automated graph correctness and state regression checks |
| scripts/benchmark.js | Reproducible baseline evaluation |
| EVIDENCE.md | Codex lifecycle record and validation limits |
| .github/workflows/checks.yml | Test and benchmark workflow for a future GitHub repository |

## Submission description

Raahat Relay helps a flood-relief coordinator decide which road report to verify first. Judges play a three-call exercise, inspect the reasoning behind each recommendation, and see which villages have a confirmed truck route after each report.
