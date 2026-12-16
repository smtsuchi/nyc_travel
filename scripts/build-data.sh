#!/usr/bin/env bash
# Rebuilds public/data/*.json from public sources.
#   needs: node/npm, python3 with shapely + numpy (pip install shapely numpy)
#   TRIP_DATES=20261220,20261221,20261222 npm run data
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p .work && cd .work
echo "Downloading MTA static GTFS (npm: mta-gtfs-static, refreshed daily)…"
rm -f mta-gtfs-static-*.tgz && npm pack mta-gtfs-static --silent >/dev/null
mkdir -p gtfs && tar xzf mta-gtfs-static-*.tgz -C gtfs
unzip -q -o gtfs/package/gtfs_json.zip 'gtfs_json/subway_supplemented/*' 'gtfs_json/bus_m/shapes.json' 'gtfs_json/bus_bk/shapes.json' -d .
echo "Downloading borough outlines and county shapes…"
curl -sSfL -o boroughs.geojson https://raw.githubusercontent.com/dwillis/nyc-maps/master/boroughs.geojson
rm -f us-atlas-*.tgz && npm pack us-atlas@3 --silent >/dev/null && mkdir -p usatlas && tar xzf us-atlas-*.tgz -C usatlas
[ -f package.json ] || echo "{\"private\":true}" > package.json
[ -d node_modules/topojson-client ] || npm install --no-save --silent topojson-client@3
cd ..
python3 build_subway.py 2>/dev/null
python3 build_base.py
echo "Done. (plan.json is hand-written: edit build_plan.py and run python3 scripts/build_plan.py)"
