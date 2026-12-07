/**
 * Flat dictionary of every UI string. Keys are fixed; values are plain strings
 * or templates with `{name}` placeholders.
 */
export interface LocaleMessages {
  'search.placeholder': string
  'search.label': string
  'search.clear': string
  'search.results': string
  'search.empty': string

  'view.label': string
  'view.switch': string

  'filter.label': string
  'filter.types': string
  'filter.statuses': string
  'filter.reset': string
  'filter.empty': string
  'filter.active': string
  'filter.search': string
  'filter.close': string

  'details.title': string
  'details.close': string
  'details.type': string
  'details.status': string
  'details.id': string
  'details.addresses': string
  'details.meta': string
  'details.neighbors': string
  'details.tab.overview': string
  'details.tab.links': string
  'details.empty': string
  'details.collapseWindow': string
  'details.expandWindow': string

  'window.close': string
  'window.collapse': string
  'window.expand': string
  'window.drag': string

  'group.label': string
  'group.expand': string
  'group.collapse': string
  'group.members': string
  'group.internalLinks': string
  /** Caption of a "more" node holding the rest of an expanded group. */
  'group.more': string

  'link.aggregated': string
  'link.direction': string
  'link.title': string
  'link.from': string
  'link.to': string
  'link.type': string
  'link.speed': string
  'link.layers': string
  'link.meta': string
  'link.untyped': string

  'legend.label': string

  'menu.openInNewWindow': string
  'menu.openDetails': string
  'menu.delete': string
  'menu.deleteLink': string

  'confirm.deleteEntity.title': string
  'confirm.deleteEntity.body': string
  'confirm.deleteLink.title': string
  'confirm.deleteLink.body': string
  'confirm.confirm': string
  'confirm.cancel': string

  'edit.start': string
  'edit.save': string
  'edit.cancel': string
  'edit.fields': string
  'edit.empty': string

  'canvas.label': string
  'canvas.empty': string
  'canvas.loading': string
  'canvas.error': string

  'controls.zoomIn': string
  'controls.zoomOut': string
  'controls.fitView': string
  'controls.relayout': string
  'controls.theme.light': string
  'controls.theme.dark': string

  'minimap.label': string

  'marker.membership': string
  /** Members of a marker, with a plural form: `{count} {count|узел|узла|узлов}`. */
  'marker.count': string
  'marker.clear': string
  'marker.pin': string
  'marker.unpin': string

  'node.status': string
  'node.badges': string
  /** On the "+N" badge of a node whose branch is folded. */
  'node.hidden': string
  'node.expandBranch': string
  'node.collapseBranch': string

  /** Total in the legend: `{count} {count|узел|узла|узлов}`. */
  'legend.total': string
  /** Legend while a filter hides part of the map: `{visible}` of `{total}`. */
  'legend.shown': string
  /** Default title of a legend of markers. */
  'legend.markers': string
  'legend.collapsed': string
  'legend.expandAll': string

  'ladder.label': string
  'ladder.collapse': string
  'ladder.expand': string

  'cluster.members': string
  'cluster.hint': string
  'cluster.matches': string

  'tooltip.links': string

  'search.inGroup': string

  'pill.close': string

  'timeline.label': string
  'timeline.play': string
  'timeline.pause': string
  'timeline.close': string
  'timeline.seek': string
}

export type LocaleKey = keyof LocaleMessages

/** Override dictionary: missing keys fall back to the built-in locale. */
export type PartialLocaleMessages = Partial<LocaleMessages>

/** Looks up a key and substitutes `{name}` placeholders from `params`. */
export type Translate = (key: LocaleKey, params?: Record<string, string | number>) => string
