"""Build the offline Sonai planning extract from an OSM API map XML file.
Usage: python3 scripts/build-cachar.py /path/to/source.osm
See AREA-DATA.md for the download URL, scope and licence.
"""
import collections
import hashlib
import heapq
import itertools
import json
import math
import pathlib
import sys
import xml.etree.ElementTree as ET

SOURCE = pathlib.Path(sys.argv[1])
regional = "--regional" in sys.argv[2:]
root = ET.parse(SOURCE).getroot()
def tags(element):
    return {t.get("k"): t.get("v") for t in element.findall("tag")}

positions = {int(n.get("id")): (float(n.get("lon")),float(n.get("lat"))) for n in root.iter("node")}
node_tags = {int(n.get("id")): tags(n) for n in root.iter("node") if n.find("tag") is not None}
bounds = root.find("bounds")
west,south,east,north = [float(bounds.get(key)) for key in ("minlon","minlat","maxlon","maxlat")]
def in_coverage(i):
    lon,lat = positions[i]
    return west <= lon <= east and south <= lat <= north

cos_lat = math.cos(math.radians(24.73))
def metres(i,j):
    x,y = positions[i]
    a,b = positions[j]
    return math.hypot((x-a)*cos_lat,y-b)*111195

roads = collections.defaultdict(dict)
way_tags = {}
for way in root.iter("way"):
    t = tags(way)
    if t.get("highway") not in {"trunk","primary","secondary","tertiary","unclassified","residential"}:
        continue
    if t.get("oneway","no") not in {"no","0","false"} or t.get("junction")=="roundabout":
        continue
    if any(t.get(k) in {"no","private","agricultural","forestry","delivery","destination"} for k in ("hgv","motor_vehicle","motorcar","vehicle","access")):
        continue
    ids = [int(n.get("ref")) for n in way.findall("nd")]
    wid = int(way.get("id"))
    way_tags[wid] = t
    for a,b in zip(ids,ids[1:]):
        if a==b or any(n not in positions or node_tags.get(n,{}).get("barrier") in {"block","bollard","gate","lift_gate"} for n in (a,b)):
            continue
        if regional and not (in_coverage(a) and in_coverage(b)):
            continue
        roads[a][b] = roads[b][a] = (metres(a,b),wid)

def route(start,end,avoid=None):
    best={start:0}; previous={}; queue=[(0,start)]
    while queue:
        d,i=heapq.heappop(queue)
        if d!=best[i]:continue
        if i==end:
            path=[i]
            while path[-1]!=start:path.append(previous[path[-1]])
            return d, path[::-1]
        for j,(length,_) in roads[i].items():
            if avoid==tuple(sorted((i,j))):continue
            if d+length<best.get(j,math.inf):
                best[j]=d+length; previous[j]=i; heapq.heappush(queue,(d+length,j))
    return math.inf, []

# Each candidate is a named OSM place node. The depot is a coordinator choice.
place_ids=[6241309608,245725657,6247259728,12224115214,12224186293,12224186294,12224186902,12225705614]
if regional:
    place_ids += [12224186295,12224186904,12269558083,12269558084,12282771683,12375838501]
anchors={}
for i in place_ids:
    road_node=min(roads,key=lambda j:metres(i,j))
    assert metres(i,road_node)<150 and road_node not in anchors
    t=node_tags[i]
    anchors[road_node]={"name":t.get("name:en",t["name"]),"kind":t["place"],"placeId":str(i),"offset":round(metres(i,road_node))}

network=collections.defaultdict(set)
for a,b in itertools.combinations(anchors,2):
    length,path=route(a,b)
    if not path:raise ValueError("Disconnected place pair")
    paths=[path]
    # Include a bounded detour if one is mapped around the midpoint link.
    m=(len(path)-1)//2
    alternative,detour=route(a,b,tuple(sorted(path[m:m+2])))
    if alternative<=length*1.45:paths.append(detour)
    for course in paths:
        for i,j in zip(course,course[1:]):
            network[i].add(j);network[j].add(i)

# Collapse intermediate shape points but retain junctions, place access points
# and transitions into and out of mapped bridges.
ends=set(anchors)
def bridge(i,j):
    return way_tags[roads[i][j][1]].get("bridge","no")!="no"
for i,nexts in network.items():
    if len(nexts)!=2 or len({bridge(i,j) for j in nexts})>1:ends.add(i)

seen=set();segments=[]
for i in sorted(ends):
    for j in sorted(network[i]):
        if tuple(sorted((i,j))) in seen:continue
        path=[i,j]
        while path[-1] not in ends:
            path.append(next(iter(network[path[-1]]-{path[-2]})))
        seen.update(tuple(sorted(pair)) for pair in zip(path,path[1:]))
        if path[0]!=path[-1]:segments.append(path)
if not regional:
    assert len(ends)<=120 and len(segments)<=240

coords={i:(positions[i][0]*cos_lat,-positions[i][1]) for i in network}
xs,ys=zip(*coords.values());x0,x1=min(xs),max(xs);y0,y1=min(ys),max(ys)
pad=.065*max(x1-x0,y1-y0);x0-=pad;x1+=pad;y0-=pad;y1+=pad
if regional:
    x0,x1,y0,y1 = west*cos_lat,east*cos_lat,-north,-south
def xy(i):
    x,y=coords[i];return [round((x-x0)/(x1-x0),6),round((y-y0)/(y1-y0),6)]
def short(i):return "p"+str(i)
names={n:a["name"] for n,a in anchors.items()}
for index,i in enumerate(sorted(ends-set(anchors)),1):names[i]="J"+str(index)
nodes=[{"id":short(i),"name":names[i],"x":xy(i)[0],"y":xy(i)[1],"type":"junction"} for i in sorted(ends)]
edges=[]
for index,path in enumerate(segments,1):
    ways=list(dict.fromkeys(roads[i][j][1] for i,j in zip(path,path[1:])))
    name=next((way_tags[w].get("ref") or way_tags[w].get("name:en") or way_tags[w].get("name") for w in ways if "ref" in way_tags[w] or "name" in way_tags[w]),None)
    desc=names[path[0]]+" – "+names[path[-1]]
    prefix=(name[:30] if name else "Bridge" if bridge(*path[:2]) else "Road")
    edges.append({"id":"s"+str(index),"name":prefix+" · "+desc,"a":short(path[0]),"b":short(path[-1]),"shape":[xy(i) for i in path[1:-1]],"ways":[str(w) for w in ways]})
data={"id":"sonai-cachar-v1","area":"Sonai, Cachar","ratio":round((x1-x0)/(y1-y0),6),"nodes":nodes,"edges":edges,"places":[dict(id=short(i),**a) for i,a in anchors.items()],"sourceSha256":hashlib.sha256(SOURCE.read_bytes()).hexdigest(),"bounds":[x0/cos_lat,-y1,x1/cos_lat,-y0],"license":"ODbL-1.0","attribution":"© OpenStreetMap contributors"}
# Thin context lines reproduce nearby mapped roads and rivers. They do not
# enter the planning graph. Keep their density low at local-map scale.
if regional:
    data.update(id="cachar-window-v1",area="Southern Cachar",bounds=[west,south,east,north])
context={"roads":[],"water":[]}
for way in root.iter("way"):
    t=tags(way)
    group="water" if t.get("waterway") in {"river","stream","canal"} else "roads" if int(way.get("id")) in way_tags else None
    if group is None:continue
    points=[]
    for ref in way.findall("nd"):
        n=int(ref.get("ref"))
        if n not in positions:continue
        lon,lat=positions[n];x=(lon*cos_lat-x0)/(x1-x0);y=(-lat-y0)/(y1-y0)
        margin = 0 if regional else .05
        if -margin<=x<=1+margin and -margin<=y<=1+margin:
            if not points or math.hypot((x-points[-1][0])*data["ratio"],y-points[-1][1])>.004:
                points.append([round(x,4),round(y,4)])
        else:
            if len(points)>1:context[group].append(points)
            points=[]
    if len(points)>1:context[group].append(points)
if regional:
    context["terrain"] = []
    for way in root.iter("way"):
        t = tags(way)
        kind = t.get("natural") or t.get("landuse")
        if kind not in {"wood","orchard","water","wetland","residential"}:
            continue
        ring = [int(n.get("ref")) for n in way.findall("nd")]
        if len(ring)<4 or ring[0]!=ring[-1] or not all(i in positions and in_coverage(i) for i in ring):
            continue
        points = [[round((positions[i][0]-west)/(east-west),5),round((north-positions[i][1])/(north-south),5)] for i in ring]
        context["terrain"].append([kind,points])
data["context"]=context
out=pathlib.Path(__file__).resolve().parents[1]/"dist"/("regional.js" if regional else "cachar.js")
out.write_text(("globalThis.RegionalArea = " if regional else "globalThis.CacharArea = ")+json.dumps(data,ensure_ascii=False,separators=(",",":"))+";\n")
print(len(nodes),"junctions and access points,",len(edges),"road sections,",len(anchors),"named places,",out.stat().st_size,"bytes")
