# Raahat Relay

An offline-capable flood-response planning prototype with a local team workspace and a separate training exercise. In the training exercise, you coordinate a relief depot, eight villages and three verification calls. The website ranks which crossing to check next and explains what each possible answer would establish.

## Run the demo

Open `dist/index.html` in a modern browser. JavaScript, styles and map artwork are bundled locally. For a stable browser storage origin, run `python3 -m http.server 8000 --directory dist` in the project directory and open `http://localhost:8000`. The distributed single-file HTML release runs by double-clicking it. No API keys, sign-in or build step are needed.

## Choose a service area

A first visit opens **Team maps**. **Find my area** focuses the world map search. **Try the three-call exercise** starts a separate practice shift. Search for a town or village, enter latitude and longitude, or pan and zoom. Frame a local area up to 25 km², then select **Choose map area** to download its OpenStreetMap roads. Tap a highlighted road for the depot, then one to three destinations. Name the stops and select **Open field desk** to save the workspace. Returning users can select **Choose map area** from their active workspace.

In the saved **Network** view, the selected road determines the open and closed scenarios shown beside the map. Ringed villages and highlighted rows identify which destinations could change status. After saving a field report, the desk lists the villages whose access actually changed.

The highlighted green corridors connect the chosen stops through eligible two-way roads inside the frame. The planner also looks for detours and nearby streets that reconnect two points on the selected routes. All road conditions start unverified. In areas with incomplete coverage, few eligible roads or disconnected stops, try moving a stop or adjusting the frame. The field desk supports adding places and connections manually.

Discovering new roads requires internet access. Once saved, the field workspace includes geographic bounds, road geometry, reference roads, source way IDs and reports. It works offline in the downloaded release. The hosted site and localhost preview also display online street tiles while browsing. Opening the single HTML file directly uses a bundled world outline and the downloaded road overlay.

For the bundled offline example, open **How it works → Can I explore a map offline? → Open Sonai demo**. Once you have a workspace, the **Saved maps** dropdown lets you reopen it, try the other example, or select **Choose a map area** to return to the world map. Reopening an example keeps its reports. **Explore Cachar** opens the regional picker with 14 named access points. Data sources and selection limits are in [AREA-DATA.md](AREA-DATA.md).

## Edit roads and places

A street can have several reporting sections because junctions, stops and bridge boundaries can change which routes a truck can use. Select a street by name and then the section by its two endpoints. A field report applies to the selected section. A tap on a highlighted section selects it directly.

To add a missing connection on a saved map, choose **Trace road**. Tap its start on a reporting road or place, then optional bends and its end on another reporting road or place. Review the blue preview and save the name. New junctions are inserted where the endpoints land. Only those endpoints connect to the existing network. The coordinator supplies the geometry and confirms that the intersections join. Use **Connect places** when a straight line between two existing places describes the connection.

**Add place** places a depot on an empty map, a tracked destination such as a school shelter, or a junction. Placing it on an existing reporting section connects it there. For an off-road place, add a connection separately. To remove a mistake, select the road and use **Delete section**. Reports for a split or removed section stay in **Report history** and in the workspace export. New sections start unverified.

## Coordinate an air-support request

In a saved field desk, open **Network → Village access → Request air support** beside the destination. Enter the supplies, quantity, unit, total weight, deadline and receiving team. The request retains the village’s road access at creation and a relevant field observation when one is available. **Air support** lists requests by open status, need for review and deadline.

When road access changes, the desk flags the outstanding request. A coordinator can keep it open or close it with a reason. **Record delivery** captures the quantity received, the time and who confirmed it. Closing a request preserves any undelivered balance. **Export brief** downloads a printable HTML handover with the latest balance. Open the file in a browser to print or save it as a PDF. A workspace JSON export includes the full request and receipt history. The coordinator shares the brief with the relief control room and the aviation operator handles feasibility and approval.

**Try the offline exercise:** In **How it works → How do air requests and deliveries work?**, select **Try air-support example**. Riverside shelter has requested 40 cartons. Record delivery of 25, then go to **Network → Record field report**, select **East bypass**, and report it open. Shelter lane is already reported open, so this establishes an alternate truck route. Open **Review air requests** to see the road evidence and the 15 cartons still outstanding. Reopening the example restores its saved state.

## Use your own map

Choose **Team maps**, then **Create map**. Upload a local PNG, JPEG or WebP, or start with a blank sketch. Add the depot first, then villages and junctions. Connect the places with the relevant roads. Each connection starts unverified. An uploaded image is a backdrop and the coordinator supplies the road connections.

Record who observed each road, when it was observed and whether trucks could pass. The most recent observation for each road controls the analysis. A village with no mapped connection has its own label. The team desk has no three-call limit.

**Saved in this browser** means the map, road reports, air requests and receipts are stored automatically in this site's local storage. Reopening the same site in the same browser profile restores them. Clearing site data removes those copies. Use **Export workspace** to download a JSON backup and **Import workspace** to restore it or hand it over to another device. If the browser cannot save a change, the sidebar says **Changes only in this tab**. Export before closing the tab.

A useful field test is to replay a previous shift with one coordinator. Time the map setup and compare how many correct village assessments they reach after the same three calls using their usual tools and this desk. Record cases where an omitted road or an old observation changed their conclusion.

Select **Team maps → Saved maps → Delete map** to remove one workspace, including its reports, from this browser. The dialog displays the map name before you confirm.

## One-minute walkthrough

1. Open **Training exercise**. Eight villages are tracked. Three are reachable, four uncertain, and one isolated.
2. Call the field volunteer at Market Bridge. The exercise report confirms a truck crossed it. Ujanpara, Kamaltola and Dhankandi become reachable.
3. Check Canal Road. It is closed. Rupnagar remains uncertain because an unverified detour exists.
4. Old Ford and Hill Pass now tie. Both are needed for the Rupnagar detour. Choosing Old Ford reveals its closure, which eliminates the detour. The desk now classifies all eight villages. Expand **Field log** below the map to inspect the evidence in order.
5. Undo the last call or restart the exercise. Try checking Hill Pass first and compare what you learned.

The scenario has fixed answers, so alternative call orders can be compared fairly. Calling a volunteer reveals an authored message. It never places a real call.

## How it works

The browser runs a deterministic graph engine. A breadth-first search over reported-open roads finds confirmed routes. A second search adds unverified roads, giving an upper bound on reachable villages. Villages in the second set only are uncertain. Villages outside both sets are isolated within the mapped exercise.

For each candidate crossing, the engine simulates one open and one closed report. It ranks by the smaller number of newly resolved villages first, then the sum across both outcomes, then a stable crossing ID. This is a one-step heuristic. Two uncertain roads in series can require two calls to reveal their full value. Real-world priorities would also depend on urgency, travel time and report reliability.

The cartography uses canvas, schematic road geometry and generated contours. Controls support zoom, dragging and fitting the map. The road selector and village table provide keyboard alternatives to map selection. Village details show an example path and the state of each road. In the training exercise, browser storage remembers the ordered crossing IDs on this device. The field log supports undo.

## Evidence and scope

The historical context comes from [NRSC’s 2022 Cachar flood assessment](https://www.nrsc.gov.in/nrscnew/assets/pdf/maps_dms/Cachar_Assam_2022_VAP.pdf). All village placements, roads, truck conditions and volunteer reports in the exercise are illustrative. The project has no live flood or traffic feed, multi-user dispatch backend or operational validation.

The project uses plain JavaScript, HTML and CSS with a vendored copy of Leaflet. Judges can run it without installing packages or connecting to a map provider. Node.js 22+ is used for tests and benchmarking.

## Verify

```sh
node --test tests/*.test.js
node scripts/benchmark.js
```

The benchmark enumerates all 24 distinct three-call orders for the same budget. On the fixed demo, following recommendations resolves 8 of 8 villages. Uniformly random call order averages 6.75. Across all 16 equally weighted open/closed assignments, the respective means are 7.5 and 6.75. These results describe this particular synthetic network.

## Source guide

| File | Role |
| --- | --- |
| dist/world-picker.js, dist/world-services.js and dist/world-roads.js | Worldwide area selection, on-demand map data and offline workspace generation |
| dist/picker.js and dist/picker-model.js | Offline map interaction, viewport selection and routing between chosen stops |
| scripts/release.py | Build the single-file demo and source ZIP into a directory |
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
