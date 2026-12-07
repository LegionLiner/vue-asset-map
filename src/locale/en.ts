import type { LocaleMessages } from '../types/locale'

export const en: LocaleMessages = {
  'search.placeholder': 'Search: name, IP, domain, 10.38.24.0/24',
  'search.label': 'Search the map',
  'search.clear': 'Clear search',
  'search.results': 'Found: {count}',
  'search.empty': 'Nothing found',

  'view.label': 'View',
  'view.switch': 'Switch map view',

  'filter.label': 'Filters',
  'filter.types': 'Node types',
  'filter.statuses': 'Status',
  'filter.reset': 'Reset filters',
  'filter.empty': 'No values available',
  'filter.active': 'Active filters: {count}',
  'filter.search': 'Search filters',
  'filter.close': 'Close filters',

  'details.title': 'Details',
  'details.close': 'Close panel',
  'details.type': 'Type',
  'details.status': 'Status',
  'details.id': 'Identifier',
  'details.addresses': 'Addresses',
  'details.meta': 'Additional',
  'details.neighbors': 'Links',
  'details.tab.overview': 'Overview',
  'details.tab.links': 'Links',
  'details.empty': 'Select a node on the map',
  'details.collapseWindow': 'Collapse window',
  'details.expandWindow': 'Expand window',

  'window.close': 'Close window',
  'window.collapse': 'Collapse window',
  'window.expand': 'Expand window',
  'window.drag': 'Drag window',

  'group.label': '{bucket}',
  'group.expand': 'Expand group',
  'group.collapse': 'Collapse group',
  'group.members': 'Nodes in group: {count}',
  'group.internalLinks': 'Links inside group: {count}',
  'group.more': '{bucket}: {count} more',

  'link.aggregated': 'Links: {count}',
  'link.direction': 'Direction: {source} → {target}',
  'link.title': 'Connection',
  'link.from': 'From',
  'link.to': 'To',
  'link.type': 'Type',
  'link.speed': 'Speed',
  'link.layers': 'Layers',
  'link.meta': 'Additional',
  'link.untyped': 'Not set',

  'legend.label': 'Connections',

  'menu.openInNewWindow': 'Open in a new window',
  'menu.openDetails': 'Open details',
  'menu.delete': 'Delete',
  'menu.deleteLink': 'Delete connection',

  'confirm.deleteEntity.title': 'Delete node?',
  'confirm.deleteEntity.body': '“{label}” and every connection to it will be removed from the map.',
  'confirm.deleteLink.title': 'Delete connection?',
  'confirm.deleteLink.body': 'The connection between “{source}” and “{target}” will be removed.',
  'confirm.confirm': 'Delete',
  'confirm.cancel': 'Cancel',

  'edit.start': 'Edit',
  'edit.save': 'Save',
  'edit.cancel': 'Cancel editing',
  'edit.fields': 'Properties',
  'edit.empty': 'Nothing to edit here',

  'canvas.label': 'Network map',
  'canvas.empty': 'Nothing to display',
  'canvas.loading': 'Building the map…',
  'canvas.error': 'Failed to build the map',

  'controls.zoomIn': 'Zoom in',
  'controls.zoomOut': 'Zoom out',
  'controls.fitView': 'Fit the whole map',
  'controls.relayout': 'Rebuild layout',
  'controls.theme.light': 'Light theme',
  'controls.theme.dark': 'Dark theme',

  'minimap.label': 'Overview map',

  'marker.membership': 'Membership: {label}',
  'marker.count': '{count} {count|node|nodes}',
  'marker.clear': 'Clear highlight',
  'marker.pin': 'Click to pin the highlight',
  'marker.unpin': 'Click to clear the highlight',

  'node.status': 'Status: {status}',
  'node.badges': 'Badges: {count}',
  'node.hidden': 'Folded nodes: {count}',
  'node.expandBranch': 'Expand branch',
  'node.collapseBranch': 'Collapse branch',

  'legend.total': '{count} {count|node|nodes}',
  'legend.shown': 'Showing {visible} of {total} {total|node|nodes}',
  'legend.markers': 'Markers',
  'legend.collapsed': 'Folded branches: {count}',
  'legend.expandAll': 'Expand all',

  'ladder.label': 'Detail',
  'ladder.collapse': 'Collapse detail levels',
  'ladder.expand': 'Expand detail levels',

  'cluster.members': '{count} {count|node|nodes}',
  'cluster.hint': 'Click to expand',
  'cluster.matches': 'Matches inside: {count}',

  'tooltip.links': '{count} {count|connection|connections}',

  'search.inGroup': 'in “{label}”',

  'pill.close': 'Close',

  'timeline.label': 'Change timeline',
  'timeline.play': 'Play',
  'timeline.pause': 'Pause',
  'timeline.close': 'Close the timeline',
  'timeline.seek': 'Go to moment',
}
