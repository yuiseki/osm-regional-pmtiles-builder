PLANET_PMTILES ?= https://tile.openstreetmap.jp/static/planet.pmtiles

# The region is either OSM_REGION or the words after `make region`.
ifeq ($(firstword $(MAKECMDGOALS)),region)
OSM_REGION := $(or $(OSM_REGION),$(wordlist 2,$(words $(MAKECMDGOALS)),$(MAKECMDGOALS)))
ifeq ($(strip $(OSM_REGION)),)
$(error Specify a region: `make region 東京都北区` or `make region OSM_REGION="New York City"`)
endif
endif

.DELETE_ON_ERROR:

.PHONY: region
region: docs/region.pmtiles docs/style.json

.PHONY: clean
clean:
	rm -f tmp/region.name docs/region.geojson docs/region.pmtiles docs/style.json

.PHONY: start
start: node_modules
	npx http-server docs

.PHONY: test
test:
	npm test

.PHONY: FORCE
FORCE:

node_modules: package.json package-lock.json
	npm ci
	touch node_modules

# Changes only when another region is asked for, so that everything is rebuilt then.
tmp/region.name: FORCE
	@mkdir -p tmp
	@echo "$(OSM_REGION)" | cmp -s - $@ || echo "$(OSM_REGION)" > $@

docs/region.geojson: tmp/region.name fetch-region.sh
	./fetch-region.sh "$(OSM_REGION)" $@

docs/region.pmtiles: docs/region.geojson
	pmtiles extract $(PLANET_PMTILES) $@ --region=$<

docs/style.json: style.yml $(wildcard layers/*.yml) | node_modules
	npx charites build style.yml $@

# Swallow the words after `make region`.
ifeq ($(firstword $(MAKECMDGOALS)),region)
%:
	@:
endif
