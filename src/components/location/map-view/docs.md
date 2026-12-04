# MapView

The base map of the location components (PlacePicker, EventMap, VenueCard and FloorPlan build on it): a slippy map in
Web Mercator with a fractional zoom. Points are `[lng, lat]` (GeoJSON order) or `{ lng, lat }`. March ships no map
service: tiles are a hook — a URL template, a function, or `renderTile` that draws each tile on a canvas (your vector
tiles; you decode them). Without tiles the map draws a calm grid in theme colours, so it never looks broken.

```tsx
<MapView bind:center={$center} bind:zoom={$zoom} label="Etkinlikler"
  tiles="https://{s}.tiles.example/{z}/{x}/{y}{r}.png" attribution="© Example contributors"
  markers={events} cluster bind:selected={$picked} onMarkerSelect={(m) => open(m.data)}
  routes={[{ id: "walk", path: walk, color: "brand-blue", moving: true }]}
  controls={["zoom", "locate", "home"]} api={(m) => map = m} />

map.flyTo([27.14, 38.42], 13)          // animated (a jump when motion is off)
map.fitBounds(events.map((e) => [e.lng, e.lat]), { padding: 48 })

// vector tiles you draw yourself (project gives tile pixels; color reads a theme token)
<MapView renderTile={(ctx, { project, color, size }) => { ctx.fillStyle = color("surface-2"); ctx.fillRect(0, 0, size, size); … }} />
```

The geo helpers are exported with it (`march/location`): `project`, `unproject`, `mercator`, `unmercator`,
`worldSize`, `fitBounds`, `boundsOf`, `distance` (metres), `metersPerPixel`, `destination`, `circle`, `lineLength`,
`tileBounds`, `tileUrl`, `toLngLat`, `clusterPoints`, `heatRamp`, `drawHeat`, `TILE_SIZE`, `MAX_LAT`.

## Props

| Prop | |
|---|---|
| `center` | The centre, `[lng, lat]` or `{ lng, lat }`; `bind:center` follows the map; a new value from outside flies there. Default `[0, 20]`. |
| `zoom` | Zoom level (fractional); `bind:zoom`. Default 2. |
| `minZoom` / `maxZoom` | Zoom limits. Default 1 and 19. |
| `maxBounds` | The centre stays inside this box `[[west, south], [east, north]]`. |
| `label` | Accessible name of the map. Default "Map". |
| `height` | px or a CSS length. Default 24rem. |
| `tiles` | Raster tiles: a URL template (`{z} {x} {y}`, `{s}` subdomain, `{r}` "@2x" on dense screens) or `(z, x, y) => url`. |
| `subdomains` | Values of `{s}`. Default a, b, c. |
| `tileSize` | Tile size in px. Default 256. |
| `maxTileZoom` | The highest zoom tiles exist for; above it they are scaled. Default 19. |
| `renderTile` | `(ctx, { z, x, y, size, project, bounds, color })`: draw a tile on a canvas (cached per tile; drawn again after a theme change or `api.redraw()`). Wins over `tiles`. |
| `attribution` | Text in the corner (your tile source's). |
| `markers` | `{ id, lng, lat, label, color?, selected?, render?, weight?, data? }[]`: buttons named by `label` (shown as a tag on hover, focus and selection). |
| `renderMarker` | `(m, { selected }) => node`: own content for every marker (a marker's `render` wins). |
| `selected` | The selected marker's id; `bind:selected`. |
| `onMarkerSelect` | A marker was chosen (click, Enter, Space). |
| `cluster` | `true` or `{ radius, maxZoom, render, color }`: close markers join a count bubble; a press zooms in. |
| `heat` | `true` (the markers by `weight`) or `{ points, radius, max, ramp, opacity }`: a density layer on a canvas; `ramp` is a list of theme tokens. |
| `routes` | `{ id, path, color?, width?, dash?, label?, moving? }[]`: lines that draw themselves in; `moving` runs a dot along. |
| `shapes` | Polygons (`path`), lines (`path`) and circles (`center`, `radius` in metres) with `color`, `fill`, `dash`, `width`. |
| `draw` | Drawing tool: "marker", "line", "polygon", "circle"; unset: none. |
| `onDraw` | The drawn shape as a GeoJSON Feature (a circle: a Point with `properties.radius` in metres). |
| `controls` | `true` (zoom), `false`, or a list of "zoom", "locate", "home". Default zoom. |
| `locate` | `() => Promise<point>` for "show my location". Default: the LocationManager's `locate()`. |
| `interactive` | Drag, wheel, pinch and keys move the map. Default true. |
| `onMove` | `({ center, zoom, bounds })` once the map stops moving. |
| `motion` | `false`, or `{ tiles, markers, clusters, routes, fly, inertia, heat, markerIn }` to turn parts off or give the marker entrance keyframes. |
| `labels` | Own texts: `hint`, `markers`, `controls`, `zoomIn`, `zoomOut`, `locate`, `home`, `cluster(n)`, `zoom(z)`, `center(c)`, `drawHint(tool)`, `drawn(tool)`, `located`, `locateFailed`. |
| `api` | Receives the controller: `flyTo`, `fitBounds`, `jumpTo`, `zoomIn`, `zoomOut`, `panBy`, `view`, `project`, `unproject`, `locate`, `redraw`, `cancelDraw`, `element`. |
| `class` | Extra classes on the root. |

Class hooks: `m-map`, `m-map-tiles`, `m-map-tile`, `m-map-heat`, `m-map-vec`, `m-map-route`, `m-map-shape`,
`m-map-items`, `m-map-item`, `m-map-marker`, `m-map-pin`, `m-map-tag`, `m-map-cluster`, `m-map-controls`, `m-map-attr`,
`m-map-drawhint`, `m-map-me`.

## Accessibility

- The map is `role="application"` with a name (`label`) and a key hint (`aria-describedby`): arrow keys pan (Shift: half
  a screen), + / − zoom, Home goes back to the start view.
- Markers are buttons named by their label, with `aria-pressed` for the selected one; they are one Tab stop with roving
  focus (arrow keys, Home / End go from west to east), Escape returns to the map. Clusters are buttons named "N places,
  zoom in".
- After a move the new zoom and centre are announced (AnnouncerManager), once the map stops.
- Drawing works without a pointer: Space adds a point at the map centre (a crosshair shows it), Enter finishes,
  Backspace removes the last point, Escape cancels.
- The focus ring is visible on the map and on each marker; the zoom buttons are IconButtons with names.

## Motion

Everything moves on the motion engine (global speed, pause and reduced motion apply): tiles fade in, markers drop in and
pop out, clusters split out of / merge into their bubble, routes draw themselves and moving dots run, the heat layer
fades, a flung drag glides on (engine clock), and `flyTo` / `fitBounds` / zoom buttons / keys glide (zooming out
mid-way on long flights). `motion={false}` or reduced motion makes each of these a jump; `motion={{ inertia: false }}`
and the other keys turn single parts off, `markerIn` replaces the marker entrance.
