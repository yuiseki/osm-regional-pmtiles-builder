# osm-regional-pmtiles-builder

Create your own regional [PMTiles](https://docs.protomaps.com/pmtiles/) from OpenStreetMap by giving the name of a place.

Demo: https://yuiseki.github.io/osm-regional-pmtiles-builder/

## Dependencies

- Node.js 22 or later
- [go-pmtiles](https://github.com/protomaps/go-pmtiles/releases) (the `pmtiles` command)
- GNU make
- curl
- jq

## Usage

```bash
make region 東京都北区
make start
```

Then open http://localhost:8080/ .

Use `OSM_REGION` for a name that contains spaces:

```bash
make region OSM_REGION="New York City"
```

Asking for another region rebuilds everything that depends on it. `make clean` removes the output.

## How it works

1. `fetch-region.sh` looks the name up in [Nominatim](https://nominatim.org/) and writes the boundary to `docs/region.geojson`. An administrative boundary is preferred over other areas with the same name.
2. `pmtiles extract` downloads only that area from a planet PMTiles file to `docs/region.pmtiles`.
3. [charites](https://github.com/unvt/charites) builds `docs/style.json` from `style.yml` and `layers/`.

`docs/` is a static site: publish it anywhere that supports HTTP range requests, such as GitHub Pages.

The planet file is `https://tile.openstreetmap.jp/static/planet.pmtiles` in the OpenMapTiles schema. Set `PLANET_PMTILES` to use another one with the same schema.

## Which builder should I use?

- This repository cuts out a region from ready-made tiles. It takes seconds and needs no Docker.
- [vector-tile-builder](https://github.com/yuiseki/vector-tile-builder) makes the tiles themselves from OpenStreetMap data, so you can change what goes into them.

## Development

```bash
npm ci
npm test
```

## License

The code is under the [MIT License](./LICENSE). The map data is © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the ODbL.
