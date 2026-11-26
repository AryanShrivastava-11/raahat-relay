# Southern Cachar road networks

The offline area covers selected mapped corridors around Sonai in Cachar, Assam, India. © OpenStreetMap contributors. The bundled geographic data and its derived planning graph are available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). [OpenStreetMap attribution](https://www.openstreetmap.org/copyright).

## Source and preparation

The original download used the [OSM map API](https://api.openstreetmap.org/api/0.6/map?bbox=92.84,24.69,93.03,24.78). The saved extract in dist/cachar.js includes its source XML SHA-256, geographic display bounds, source settlement node IDs, anchor offsets and constituent way IDs for each reporting section. Strip the global assignment and trailing semicolon to read the payload as JSON. Workspace exports carry the planning nodes, segment polylines, source way IDs, bounds and attribution.

To rebuild with Python 3, download the map XML to a local file and run:

    python3 scripts/build-cachar.py source.osm

The OSM API returns the current data, so later downloads may differ. The builder selects eight named OSM places. Each place attaches to the nearest eligible road node, within 150 metres of its OSM label in the shipped snapshot. The dashboard makes those offsets into explicit planning access points. A depot selection represents the operator’s chosen starting location.

The builder uses shared road-node IDs for topology. It selects short connecting corridors and available bounded detours between access points. It retains road curvature and splits at junctions, settlement access points and transitions to tagged bridges. The graph supports two-way travel. The builder excludes tagged one-way roads, roundabouts, several restricted access classes and several barrier types. It does not evaluate turn restrictions, all legal/vehicle constraints, water depth, bridge strength or current road conditions. Bidirectional connectivity is a simplified planning assumption. A missing or excluded alternative can affect which villages appear isolated. All operational labels refer to the selected network.

Thin reference roads and waterways provide visual context. Only the highlighted planning corridors participate in access calculations. Flood reports are entered by the coordinator. No outside service receives report contents to load or display this area.


## Regional area picker

The same source XML supplies a second extract in `dist/regional.js`. Rebuild it with `python3 scripts/build-cachar.py source.osm --regional`. The bounding box spans 92.84–93.03° E and 24.69–24.78° N. The shipped regional graph has 14 named settlement access points, 128 junctions and access points in total, and 161 reporting sections. Each included access point lies within 150 metres of its source settlement label. Only source road segments wholly inside the bounding box enter the regional graph. The terrain, reference roads and waterways supply geographic context.

At selection time the browser tests the full geometry of each reporting section against the visible area. A depot needs three reachable village or hamlet access points inside that area. For each of the three trips, a length-weighted shortest-path search chooses a mapped corridor. The planner checks for an alternative by excluding one section at a time, working outwards from the middle of the trip. It retains the first alternate within 145% of the original length where one exists. Saved workspaces include the union of these roads, bounds, geometry, source way IDs and attribution. Conditions come from local reports. Other plausible roads may lie outside the selected corridors.

Leaflet 1.9.4 is bundled locally under its BSD 2-Clause licence. See `dist/vendor/leaflet/LICENSE`. The picker draws local vector geometry without contacting a tile service. Map data © OpenStreetMap contributors, ODbL 1.0.
