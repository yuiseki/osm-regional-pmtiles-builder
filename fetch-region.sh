#!/usr/bin/env bash
# Look up a region by name in Nominatim and write its boundary as GeoJSON.
set -euo pipefail

if [ $# -ne 2 ] || [ -z "$1" ]; then
  echo "usage: $0 <region name> <output.geojson>" >&2
  exit 1
fi
name=$1
output=$2

response=$(
  curl --silent --show-error --fail --location \
    --retry 3 --retry-delay 10 --max-time 120 \
    --user-agent "osm-regional-pmtiles-builder (https://github.com/yuiseki/osm-regional-pmtiles-builder)" \
    --get \
    --data format=jsonv2 \
    --data polygon_geojson=1 \
    --data limit=10 \
    --data-urlencode "q=$name" \
    https://nominatim.openstreetmap.org/search
)

# Only an area can be extracted, so ignore points and lines. Among the areas,
# prefer a boundary: a hotel may carry the same name as a country.
geojson=$(
  jq -c '
    map(select(.geojson.type == "Polygon" or .geojson.type == "MultiPolygon"))
    | (map(select(.category == "boundary")) + .)[0] // empty
    | {
        type: "FeatureCollection",
        features: [{
          type: "Feature",
          id: "\(.osm_type)/\(.osm_id)",
          properties: {name, display_name, category, type},
          geometry: .geojson
        }]
      }
  ' <<<"$response"
)

if [ -z "$geojson" ]; then
  echo "error: no area named \"$name\" was found in OpenStreetMap" >&2
  exit 1
fi

mkdir -p "$(dirname "$output")"
printf '%s\n' "$geojson" > "$output"
jq -r '.features[0] | "Found: \(.properties.display_name) (\(.id))"' "$output" >&2
