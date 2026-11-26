# Sonai road network

The offline area covers selected mapped corridors around Sonai in Cachar, Assam, India. © OpenStreetMap contributors. The bundled geographic data and its derived planning graph are available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). [OpenStreetMap attribution](https://www.openstreetmap.org/copyright).

## Source and preparation

The original download used the [OSM map API](https://api.openstreetmap.org/api/0.6/map?bbox=92.84,24.69,93.03,24.78). The saved extract in dist/cachar.js includes its source XML SHA-256, geographic display bounds, source settlement node IDs, anchor offsets and constituent way IDs for each reporting section. Strip the global assignment and trailing semicolon to read the payload as JSON. Workspace exports carry the planning nodes, segment polylines, source way IDs, bounds and attribution.

To rebuild with Python 3, download the map XML to a local file and run:

    python3 scripts/build-cachar.py source.osm

The OSM API returns the current data, so later downloads may differ. The builder selects eight named OSM places. Each place attaches to the nearest eligible road node, within 150 metres of its OSM label in the shipped snapshot. The dashboard makes those offsets into explicit planning access points. A depot selection represents the operator’s chosen starting location.

The builder uses shared road-node IDs for topology. It selects short connecting corridors and available bounded detours between access points. It retains road curvature and splits at junctions, settlement access points and transitions to tagged bridges. The graph supports two-way travel. The builder excludes tagged one-way roads, roundabouts, several restricted access classes and several barrier types. It does not evaluate turn restrictions, all legal/vehicle constraints, water depth, bridge strength or current road conditions. Bidirectional connectivity is a simplified planning assumption. A missing or excluded alternative can affect which villages appear isolated. All operational labels refer to the selected network.

Thin reference roads and waterways provide visual context. Only the highlighted planning corridors participate in access calculations. Flood reports are entered by the coordinator. No outside service receives report contents to load or display this area.
