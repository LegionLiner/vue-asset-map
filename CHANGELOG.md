# Changelog

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## 1.4.0

### Added

- **Hidden nodes.** `hiddenNodes` keeps entities in the data and in the layout but does not draw them — hidden by hand,
  or not yet existing at the moment a history view shows. The legend counts them in the total ("Showing 334 of 454
  nodes"), search does not find them, their connections hide with them, and region outlines and clusters leave them
  out. The layout keeps their place: a node that comes back lands where it was, and a replayed history does not jump.
- **`--vam-corner-height`** on the canvas: the height of the bottom right row (detail levels, zoom buttons), so a
  window docked to the right can end above it.

### Fixed

- **A tall window on the right no longer pushes the bottom right row aside.** The row moves left only for a window
  that actually reaches down to it; a window ending above it leaves the detail levels and the zoom buttons where they
  were.
- **The filter panel scrolls without a visible scrollbar.** A long list of groups still scrolls with the wheel, touch
  and keyboard.

## 1.3.1

### Fixed

- **A view switch with `autoFitView` no longer throws the map back to the overview later.** When both views showed the
  same nodes — the clusters of a far detail level, say — they were measured already, so the refit waited for the next
  change of the visible set and fired on the next rung of the ladder or the next unfolded branch. The refit now happens
  once the new layout is ready.
- **Moving the viewport on purpose cancels a pending auto-fit.** A rung of the ladder, a click on a cluster, the zoom
  buttons, a wheel or a drag have the last word over an auto-fit still waiting for its nodes to be measured.
- **Nodes no longer stay where VueFlow last saw them.** VueFlow ignores its `nodes` and `edges` props while it writes
  its own array back — a freshly mounted node reporting its size does that — and an update landing in that moment was
  lost. A cluster that came back while the layout was still running (the map history replayed past the branch's
  creation, say) stayed in the corner of the map, its region outline drawn where it belonged. The map now checks what
  VueFlow holds after every update and sets it again when an update went missing.

## 1.3.0

Everything the «Карта сети» mockups ask of a network map: a map of hundreds of assets that stays readable at any zoom.
Each feature is a prop or a slot; a map that sets none of them renders as before. See the new "Network map" guide and
the "Карта сети" variant of the playground (`?alfa`).

### Added

- **Detail levels.** `detailLevels` folds nodes into clusters by zoom — nodes, groups split into clumps by `radius`,
  groups, segments — through `clusterBy` per level. Positions never change and layout runs once: a cluster stands at
  the centre of its members (pushed off any node it landed on), links inside it vanish, links between the same two
  clusters become one edge, heavier with what it carries. A `ClusterNode` shows the count, a ring split by
  `clusterRing` (by status by default), the icon of the most common kind and an "open" chip; a click zooms in at least
  one rung and emits `cluster-click`. `v-model:detailLevel`, `setDetailLevel()`, `getClusters()`, and the draggable,
  foldable `DetailLadder` (`showDetailLadder`). Core: `clusterGraph`, `levelIndexForZoom`, `levelTargetZoom`,
  `clusterDiameter`.
- **Regions.** `regions: { of, padding, labelOf }` outlines the nodes of each region as a soft rounded hull under the
  map (`RegionLayer`), following drags and filters, and on the overview. Core: `buildRegions`, `regionOutline`,
  `convexHull`, `smoothPolygon`, `polygonPath`.
- **Threats and fading.** `threatened` draws assets in the danger colour with a pulse and dashed red connections, and
  never folds them into a cluster; a folded branch hiding one shows a red "+N". `faded` dims assets that are not the
  point right now.
- **Screen-sized nodes.** `nodeScaling: 'screen'` keeps circles, labels and line widths the same size on screen at any
  zoom. `nodeSize` sets a circle's diameter per entity; `labelMinZoom` the zoom from which its label shows, with labels
  placed without overlap by priority (core: `placeLabels`). `edgePath: 'straight'` draws lines centre to centre.
- **Networks as markers.** Markers can be pinned from their dot or the legend: `v-model:selectedMarker`, a pill on top
  with the marker's new `description`, links inside lit. `Sublabel` objects (`{ text, color, marker }`) colour address
  lines by network and dim the other networks' lines. `AssetView.showMarkers` hides the dots per view.
- **Legend.** One line: a caption (`AssetView.legendTitle`), the kinds of connection actually on the map, `legendItems`
  (dot, ring or line), the node count with "showing N of M" under a filter (`legendCount`), and "folded branches · expand
  all". `AssetView.legend: 'markers'` lists networks instead; `AssetView.linkTypes` gives a view kinds of its own.
  Hovering a kind lights its links up.
- **Search.** `searchMode: 'highlight'` dims instead of hiding; clusters show how many matches they hold.
  `searchResults` opens a list of matches under the field (arrows, Enter, "in «…»"); picking selects, opens and flies
  there, unfolding what hides it (`search-pick`).
- **Edge selection.** A clicked connection stays lit with its two ends while the rest dims.
- **Controls and slots.** `showZoomControls` (+ the `+`, `-`, `0` keys), `showTooltips` with a `#tooltip` slot,
  `#top-center` for pills (`MapPill`), `#bottom` for a bar (`MapTimeline`: events, play, seek). Open panels — filters,
  a docked window, a bottom bar — move the legend and corner controls aside, and fits and `focus` centre on the free
  part of the canvas. `zoomIn()`, `zoomOut()`, `toggleSubtree()`, `expandAllSubtrees()`, `minZoom`, `maxZoom`.
- **Details windows.** `detailsTabs` may be a function of the entity, and a tab may carry a `count`;
  `#details-footer` replaces the edit buttons with a row of your own; the default heading shows the kind's icon and the
  addresses. `themeConfig.kindLabels` and `statusLabels` name types and states in tooltips and headings.
- **Filters.** `FilterGroupOption.color` puts a dot before a value; `v-model:open` on `FilterMenu`; the panel runs the
  height of the map.
- Plural forms in locale strings: `{count|узел|узла|узлов}`; `pluralForm` is exported.

### Changed

- Theme tokens follow the «АльфаАктивы» design system: a `#f1f3f7` canvas with a 14 px dot grid, and a neutral dark
  theme (`#202226`) in place of the navy one. New tokens for nodes, labels, clusters, regions, danger and insets.
- A node's box is as wide as its label ceiling and as tall as its circle, with the label hanging below it: the circle
  sits exactly where layout put it, edges attach to the circle's centre, and the room beside a small circle belongs to
  the canvas. The subtree toggle moved to the top-left and shows "+N" while folded.
- Entity and connection windows share `maxDetailsWindows`: with a cap of one, the window just opened replaces the
  other kind.
- Escape, with no window open, clears the clicked connection, then the selection, then the pinned marker.

### Fixed

- Details windows covered the application's toolbar buttons when no custom window was open: `--vam-details-top` was
  resolved on the root, before the canvas overrode `--vam-windows-top`.
- Folding or unfolding a custom window did not re-measure the space it takes.

## 1.2.0

- Added opt-in neighbourhood link visibility, hover previews and a link filter that combines with the active view.
  `projection-change` and `getVisibleProjection()` provide the original ids for lists and counters.
- `focus(id, { reveal: true })` opens the enclosing subtrees and the pages needed to show the entity before centering.
- `edge-click` includes `sourceLinkIds` and `count` for the visible connections, including clicks on canvas lines.
- `autoPath` and `highlightPath` now trace a shortest visible path and highlight the individual links used.
  `path-result` reports node ids, link ids and the search outcome. The core exports `findShortestPath` and `neighborhood`.

## 1.1.0

Load testing at 10–100 thousand entities found the map doing work proportional to the whole dataset on every small
change. This release removes those paths.

### Added

- `virtualize` prop (`boolean | number`, default `300`): past that many nodes the map culls to the viewport by a
  spatial index of its own and hands Vue Flow only what is on screen plus a margin, and both ends of any edge crossing
  it. Vue Flow's `onlyRenderVisibleElements` is switched off meanwhile — it took an unmeasured node for 0×0 and
  therefore visible, so the first frame and every expanded group mounted everything. Maps below the threshold render
  exactly as before.
- `lodCanvas` prop (default `true`): below `lodThreshold`, a virtualized map draws nodes as dots and links as lines on
  one `<canvas>`, coloured by the same rules and tokens as the DOM nodes. Clicking a dot selects the node; a group's dot
  unfolds it.
- `CollapseRule.pageSize` (default `200`): an expanded group shows its members a page at a time, the rest waiting in a
  "more" node (`remainderOf`, `offset` on `CollapsedGroup`; id `<groupId>@more:<offset>`). Opening it reveals the next
  page; paging state lives in `v-model:expanded`. `pageIdFor` and `isPageIdOf` are exported from the core.
- `updateEntity(entity)` on the exposed API: replaces one record by id without a new `entities` array, with no relayout
  and no remount.
- `createWorkerLayout(name, createWorker)` and, on the new `vue-asset-map/layout-worker` subpath,
  `exposeLayoutEngine(engines)`: run any layout engine in a Web Worker. Aborting a run terminates the worker.
- `DagreLayoutOptions.maxNodes` (default `2000`): past it dagre throws `LayoutLimitError` instead of freezing the tab;
  the map reports it through `error` and lays out as a grid. `LayoutLimitError` and `isLayoutLimit` are exported.
- `SpatialIndex`, `intersects`, `unionRect` on the core subpath; `useVirtualization` among the composables.
- A "Large maps" guide.

### Changed

- **Layout re-runs only when the structure changes**: the node set, the link ends or the hierarchy. A new `entities`
  array with the same ids and parents in the same order reuses the graph's adjacency and hierarchy indexes, and the
  layout is kept. Previously any new array — a renamed or moved asset — rebuilt and re-laid out the whole map.
- `manual` lays out a roughly square grid (about √n columns, never fewer than 8) instead of a fixed 8 columns. Maps of
  up to 64 unpinned nodes are unchanged; an explicit `columns` still wins.
- Node and edge objects are built once per data or collapse change. Position and filter visibility are applied only to
  what goes to Vue Flow, so a drag or a keystroke no longer rebuilds every node, and on a virtualized map a node hidden
  by the filter is not sent at all rather than sent with `hidden`.
- `fitView` and `autoFitView` on a virtualized map fit the index's bounds, not whatever happens to be mounted.
- `MiniMap` draws one `<path>` per kind of node past 500 nodes instead of a `<rect>` each.

### Fixed

- Search parsed every address in every field on every keystroke: 160–260 ms per CIDR query on 100 000 entities. Fields
  and addresses are now prepared once per entity and the query is compiled once, so a repeated query takes ~25 ms.
- Arrow-key navigation to a node outside the mounted area did nothing; it now pans to it and focuses it.

## 1.0.8

### Added

- `link.sourceHandle` / `link.targetHandle`: which handle on each end a line attaches to. Only meaningful for a node
  component that draws more than one — ports on a switch, slots in a rack, objects inside a block — where the pair being
  joined is the whole content of the gesture and cannot be recovered from the two node ids afterwards. Carried through
  to Vue Flow, and set on the candidate that `link-create` reports.

### Fixed

- Drawing a link with `showDetailsPanel: false` (or `maxDetailsWindows: 0`) did nothing at all and reported nothing: the
  candidate waited for a save from a window that could never open. It is reported as drawn straight away now, so
  `editable` with windows switched off is a usable combination rather than a dead one.
- Saving a freshly drawn link without typing into its form discarded it. "Unchanged means unchanged" is right for
  editing a record that exists; for one that does not, saving is what brings it into being.

## 1.0.7

### Added

- `v-model:positions`: where nodes were moved by hand, keyed by entity id — the arrangement someone made, and the one
  thing worth persisting. Bind it, store what comes out, hand it back next time and the map opens as they left it. It
  holds only the deliberate moves, so a saved layout survives the data changing: an entity added later is laid out by
  the engine rather than landing wherever an old file remembered. A plain object because it is meant to be serialised —
  `JSON.stringify` turns a `Map` into `{}`.
- `node-move` event, fired per node once a drag finishes, with the entity alongside the id. Saving one moved asset is a
  different request from saving the whole layout, and this saves diffing two objects to find out which one moved.
- `getPositions()`: every visible node's position, engine output included — a snapshot for an export, as opposed to
  the arrangement. Keyed by node id, so a folded group reports under its own id. The result is a copy.
- `resetPositions()`: forgets every hand-placed position and hands the map back to the engine.
- `useLayout` takes an optional `manual` ref, so hand-placed positions can be owned by the caller instead of dying with
  the composable.

## 1.0.6

### Changed

- Switching views now clears the selection and any traced path. A node selected in one view need not exist in the next,
  and a selection you cannot see still dims everything around it.

### Fixed

- **`autoFitView` refitted the canvas every time the visible set changed**, so unfolding one node's children jumped the
  whole map and lost your place. It now fits when the map appears and when the view switches — a different graph, whose
  old viewport describes a layout that is gone — and leaves the viewport alone for collapse, expand and filtering.
- **An entity window had no Edit button unless `entityFields` was declared**, while a link window got one from
  `editable` alone. Entities now get the same default: `label`, plus `status` as a select over whatever the consumer
  named in `themeConfig.statusColors` (free text when they named none). Declaring `entityFields` still overrides it.
- Declaring `entityFields` or `linkFields` without `editable` used to show the Edit button anyway. Declaring fields
  describes a form; it does not ask for one.

## 1.0.5

### Added

- `linkTypes` prop: the kinds of connection the data uses, each with a colour, a dash and a name. One declaration drives
  the edge stroke, the legend and the type select when a link is edited, so the three can never disagree.
- `showLegend` prop: a legend of connection kinds bottom-left. Only kinds drawn differently appear in it, and each
  swatch draws the real line rather than an approximation of it.
- A window for connections, opened by clicking an edge: what it joins, its kind, its layers and its `meta`. Driven by
  `v-model:openLinks`, replaceable through the `#link-details` slot. Edges also gained a transparent hit area, so a 1px
  line is actually clickable.
- `showContextMenu` prop: a menu on right-click over nodes and edges — "open in a new window" for a node, "open details"
  for an edge, and "delete" for either while `editable`.
- `editable` prop plus `entityFields` / `linkFields` schemas: an edit button in details windows that turns the body into
  a form and back, connection handles for drawing new links, and the delete items in the context menus. The map never
  writes to `entities` or `links` — it reports through the new `entity-update`, `entity-delete`, `link-create`,
  `link-update` and `link-delete` events.
- `ConfirmDialog`, `ContextMenu`, `MapLegend`, `LinkDetailsPanel` and `EditableFields` are exported. Deleting is
  confirmed by the package's own dialog rather than `window.confirm` or a dialog dependency.
- Field helpers on the core subpath: `readField`, `writeField`, `applyFields`, `fieldLabel`, `fieldToInput`,
  `fieldFromInput`. `writeField` copies every level it touches and creates missing branches; `applyFields` returns the
  same object when nothing changed, so an untouched form is told from a real edit.
- `#details-edit` and `#link-edit` slots: replace the edit form with your own controls. Each receives the record, the
  declared fields, the draft, a writer for it and the save/cancel actions — nothing tied to the package's inputs.
- Hovering a node reveals four grab points, one per side of its circle, for drawing a link. Four rather than one because
  the direction of the drag says where the link should run. They are declared after the centre handles, so existing
  edges still anchor centre to centre, and group nodes get none.
- `--vam-window-border`, `--vam-window-shadow`, `--vam-window-caption-padding`, `--vam-menu-*`, `--vam-confirm-scrim`,
  `--vam-connector-size` and `--vam-legend-swatch-size` tokens, in both themes.

### Changed

- **A plain click on a node now replaces the open details window instead of opening another.** Clicking around the map
  reads one node at a time rather than burying it under windows. `detailsMode: 'stack'` restores the previous
  behaviour; "open in a new window" from the context menu stacks either way.
- Hovering a membership dot now dims the other dots along with the nodes. Leaving the whole row at full strength made
  it read as unaffected while the map behind it faded.
- A node's label plate is sized by its contents up to `--vam-node-label-max-width`, rather than always filling a fixed
  slab. Layout still reserves the ceiling for every node, so a shorter plate never lets a neighbour drift into its
  space. `--vam-node-label-width` is now `--vam-node-label-max-width`.
- A collapsed window shrinks to the width of its caption instead of holding a 480px box open, and windows are outlined
  as well as shadowed — over a busy canvas the shadow alone did not separate them from what was behind.
- Window title-bar buttons are 20px with a hover plate and a pressed state; at 16px with only a colour change it was
  hard to tell whether a click had landed.

### Fixed

- **Links could not be drawn at all.** Every node was built with `connectable: false`, which VueFlow reads after the
  graph-wide `nodesConnectable`, so the `editable` prop was silently defeated. Nodes now follow `editable`, groups stay
  unconnectable, and the connection mode is loose so a drag can end on any handle.
- The edit form was squeezed into the label column of the details section's two-column grid, leaving every control at
  roughly 40% of the window. Fields now span the full width, one per row with the label above.
- The edit form now replaces the window body even when `#details` is filled. It used to render only inside the fallback
  branch, so a consumer with a custom body got an Edit button that produced no inputs at all.

## 1.0.4 — 2026-07-26

### Added

- `autoPath` prop: with exactly two nodes selected, the map finds the route between them and highlights it on its own.
  The result leaves through the new `path-change` event, which also fires for the imperative `highlightPath`.
- `pathOptions` prop (`maxDepth`, `layers`) bounding a path search, plus a third argument on `highlightPath` overriding
  it per call.
- `showNodeStatus`, `showNodeToggle` and `showNodeLabel` props: remove the status dot, the subtree fold button and the
  label plate from the default node. `maxSublabels` caps the sublabel lines, `0` hiding them.
- `#node-status` and `#node-label` slots: replace the status indicator and the whole label plate without writing a node
  component. `#node-label` receives the sublabels already narrowed by the view and by `maxSublabels`.
- `detailsTitle`, `showDetailsHeading` and `detailsTabs` props, plus `#details-title` and `#details-tabs` slots:
  everything below a details window's title bar can now be replaced or removed, so nothing of the default design need
  survive but the bar itself. `detailsTabs: false` removes the tab strip; a custom array replaces the built-in tabs.
- `DetailsTabDef`, `PathOptions`, `DetailsTitleSlotProps` and `DetailsTabsSlotProps` are exported.

### Fixed

- `node-*` slots now receive `nodeId` as their public `NodeSlotProps` type promises. They were passed the raw attribute
  name `node-id`, so `nodeId` read as `undefined` in every custom node slot while TypeScript accepted it.

### Changed

- A modified click (Shift, Ctrl or Cmd) on a node now only builds up the selection and no longer opens a details
  window. Picking a second node to trace a path to used to bury the path under the windows it opened on the way. A
  plain click still opens one.
- The docs claimed a node draws "up to two sublabels". There has never been such a limit — a node draws every sublabel
  the entity carries, and the plate grows to fit.

### Removed

- The `Release` GitHub Actions workflow.

## 1.0.3 — 2026-07-26

### Added

- `sitemap.xml`, `robots.txt` and per-page canonical/Open Graph/Twitter Card meta tags on the docs site, so pages are
  indexable and share links render a title, description and preview image.
- IBM Plex Mono as the site-wide typeface, replacing the default theme font.
- The project logo in the docs header and as the browser favicon, and a hero image on the landing page — both
  switching with the site's light/dark theme.

### Fixed

- Example maps on the docs site now follow the site's own dark-mode toggle instead of always rendering in light
  theme.

## 1.0.2 — 2026-07-26

### Changed

- Reworked the Russian and English guide, API reference and examples pages for consistent terminology and a plainer,
  less editorialized tone. In Russian, `AssetView` is now called "представление" everywhere (including the sidebar
  and API tables), and "layout engine" is "алгоритм раскладки" instead of the calque "движок раскладки".
- Added a project logo and favicon to the docs site.

### Removed

- `DECISIONS.md`, an internal development log not part of the published docs.

## 1.0.1 — 2026-07-26

### Added

- `autoFitView` prop: fits the canvas to its content after the first layout and after anything that reshapes it (view
  switch, group collapse/expand, layout engine change).

### Fixed

- Shift-click is now the reliable additive-selection modifier for multi-selecting nodes. Ctrl+click still works where
  the OS allows it, but macOS treats Ctrl+click as a right-click and never delivers it as a `click` event.
- `vue-asset-map/core` and `vue-asset-map/layout-dagre` subpath imports type-check in the playground; `tsconfig.lib.json`
  was missing their path mappings, which only worked locally when `dist/` happened to already be built.

### Changed

- Diversified the example demos so each one exercises a different layout or view instead of all twelve sharing the
  same fixture, radial layout and physical view.

## 1.0.0 — 2026-07-25

First public release.

### Added

- Asset map on Vue Flow with switching between projections of one graph
- Group collapse for sets of same-type nodes, with edge aggregation and expand on click
- Subtree collapse from a button on the node itself
- Search by name, IPv4 wildcard and CIDR
- Facet filters with consumer-defined groups
- Membership markers derived from the graph connections
- Details panel in draggable windows, filled through slots
- Light and dark themes on CSS custom properties
- Pluggable layouts: `manual` and `radial` built in, `dagre` behind an optional subpath
- Framework-free core on the `vue-asset-map/core` subpath
