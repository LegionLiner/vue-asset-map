# Network map: levels, regions, threats

A map of hundreds of assets, zoomed all the way out, is a fog of dots. Version 1.3 adds what keeps such a map readable
at any zoom: detail levels, region outlines, assets under threat, networks as markers, a legend with a node count, and
corner controls. Each is a prop; a map that sets none of them renders as before.

The full example is the "Карта сети" variant of the playground (`pnpm dev`, then `?alfa` in the address): a 454-node
network built after the «АльфаАктивы» mockups, with every slot and event wired.

## Detail levels

`detailLevels` is a ladder from close to far. Each rung says at what zoom it is shown and how nodes are gathered into
clusters:

```ts
const detailLevels: DetailLevel[] = [
  { id: 'nodes', label: 'Nodes', minZoom: 0.8, zoom: 1.1 },
  // A group fanned around its switch reads better as clumps of 128 px than as one ball.
  {
    id: 'parts',
    label: 'Nodes and groups',
    minZoom: 0.5,
    clusterBy: (e) => e.meta.group,
    radius: 128,
    showLabels: false,
  },
  {
    id: 'groups',
    label: 'Groups',
    minZoom: 0.26,
    clusterBy: (e) => e.meta.group,
    labelOf: (key) => groups[key].name,
  },
  {
    id: 'segments',
    label: 'Segments',
    minZoom: 0,
    clusterBy: (e) => e.meta.segment,
    labelOf: (key) => segments[key].name,
  },
]
```

- `clusterBy` returns an entity's bucket; `null` keeps the node as itself. A cluster of one is not made.
- Positions never change: a cluster stands at the centre of its members, pushed off any node it landed on. Layout runs
  once; zoom only changes how much of it is gathered up.
- Links inside a cluster are not drawn; links between the same two clusters become one edge, heavier the more it
  carries. A link with both ends standing on their own stays itself — clickable and editable.
- While levels are set, `lodThreshold` and the canvas of dots are not used.
- `v-model:detailLevel` follows the level on screen; writing it flies there. `setDetailLevel(id)` does the same.
- A click on a cluster zooms in at least one rung; `cluster-click` reports it.
- `clusterRing` splits a cluster's ring into arcs; by `status` in the `statusColors` by default.

The "Detail" ladder appears bottom-right by itself (`showDetailLadder`); it can be dragged by its grip and folded.

## Screen-sized nodes

`node-scaling="screen"` keeps circles, labels and line widths the same size on screen at any zoom — only positions
spread and gather. With detail levels this is the way to go: zoomed out, clusters stay legible.

`nodeSize` sets the circle diameter per entity, `labelMinZoom` the zoom from which a label shows. With `labelMinZoom`
labels are placed without overlap: the selected, hovered, threatened and matched nodes are always labelled, the rest by
importance (an earlier threshold is more important), and a label with no room is not drawn.

## Regions

```ts
const regions: RegionOptions = { of: (e) => e.meta.segment, padding: 115 }
```

A soft outline around the nodes of each region — an office, a data centre — under the nodes, never clickable. Drawn
around the nodes as laid out (not the clusters), it follows drags, shrinks with a filter and shows on the overview.

## Threats and fading

`threatened` marks assets under threat: a red circle with a pulse, a red label, dashed connections. Such a node never
folds into a cluster. When a threat hides inside a folded branch, the "+N" badge on that branch turns red.

`faded` marks assets that exist but are not the point right now — not yet created at the moment a history view shows.

`hiddenNodes` keeps assets in the data and in the layout but does not draw them: hidden by hand, or not yet existing at
the moment a history view shows. The legend counts them in the total — "Showing 334 of 454 nodes" — search does not find
them, and their connections hide with them. The layout keeps their place, so a node that comes back lands where it was
and the map does not jump while history plays.

## Networks as markers

Markers can now be pinned: a click on a dot under a label or on a legend row sets `v-model:selectedMarker`. The pinned
network lights its nodes and links up, and a pill "Network · CIDR · N nodes ×" appears on top (the marker's
`description`). Address lines can belong to a network and take its colour:

```ts
sublabels: [{ text: '10.12.4.11', color: '#9a5bd8', marker: 'srv' }]
```

`AssetView.showMarkers: false` hides the dots in a view that does not need them; pinning from the legend still works.

## Legend

One line, bottom-left: a caption (`legendTitle`), the kinds of connection on the map, `legendItems` ("Online", "Under
threat"), the node count ("454 nodes" or "Showing 345 of 454 nodes"), and "Folded branches: N · Expand all". A view with
`legend: 'markers'` lists networks instead, and a click pins one. Hovering a kind of connection lights those links up.
Each view may carry its own `linkTypes`: a logical view colours lines by network, a physical one by cable.

## Search

`search-mode="highlight"` hides nothing — it dims everything but the matches; filter facets still hide. A cluster with
matches inside shows how many. `:search-results="8"` opens a list of matches under the field: arrows, Enter, "in «…»"
for folded ones. Picking selects the node, opens its window and flies there, unfolding whatever hides it.

## Windows, controls, slots

- Details window: `detailsTabs` may be a function of the entity, for tabs with counts ("Links 17"); `#details-footer`
  is a row of actions of your own under the body.
- Entity and connection windows share one cap: with `maxDetailsWindows: 1` a connection clicked after a node replaces
  its window.
- Clicking a connection lights it and its two ends up and dims the rest.
- `showZoomControls` adds "+", "−" and "fit" (and the `+`, `-`, `0` keys); `showMinimap` draws regions and dots;
  `showTooltips` describes what is under the pointer (`#tooltip` for your own).
- `#top-center` holds pills (the ready-made `<MapPill>`), `#bottom` a bar (the ready-made `<MapTimeline>`).
- Open panels — filters on the left, a docked window on the right, a bar at the bottom — move the legend and the corner
  controls, and "fit" and `focus` centre on the free part of the canvas.
