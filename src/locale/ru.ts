import type { LocaleMessages } from '../types/locale'

export const ru: LocaleMessages = {
  'search.placeholder': 'Поиск: имя, IP, домен, 10.38.24.0/24',
  'search.label': 'Поиск по карте',
  'search.clear': 'Очистить поиск',
  'search.results': 'Найдено: {count}',
  'search.empty': 'Ничего не найдено',

  'view.label': 'Вид',
  'view.switch': 'Переключить вид карты',

  'filter.label': 'Фильтры',
  'filter.types': 'Типы узлов',
  'filter.statuses': 'Состояние',
  'filter.reset': 'Сбросить фильтры',
  'filter.empty': 'Нет доступных значений',
  'filter.active': 'Активных фильтров: {count}',
  'filter.search': 'Поиск по фильтрам',
  'filter.close': 'Закрыть фильтры',

  'details.title': 'Сведения',
  'details.close': 'Закрыть панель',
  'details.type': 'Тип',
  'details.status': 'Состояние',
  'details.id': 'Идентификатор',
  'details.addresses': 'Адреса',
  'details.meta': 'Дополнительно',
  'details.neighbors': 'Связи',
  'details.tab.overview': 'Обзор',
  'details.tab.links': 'Связи',
  'details.empty': 'Выберите узел на карте',
  'details.collapseWindow': 'Свернуть окно',
  'details.expandWindow': 'Развернуть окно',

  'window.close': 'Закрыть окно',
  'window.collapse': 'Свернуть окно',
  'window.expand': 'Развернуть окно',
  'window.drag': 'Перетащить окно',

  'group.label': '{bucket}',
  'group.expand': 'Раскрыть группу',
  'group.collapse': 'Свернуть группу',
  'group.members': 'Узлов в группе: {count}',
  'group.internalLinks': 'Связей внутри группы: {count}',
  'group.more': '{bucket}: ещё {count}',

  'link.aggregated': 'Связей: {count}',
  'link.direction': 'Направление: {source} → {target}',
  'link.title': 'Соединение',
  'link.from': 'Откуда',
  'link.to': 'Куда',
  'link.type': 'Тип',
  'link.speed': 'Скорость',
  'link.layers': 'Слои',
  'link.meta': 'Дополнительно',
  'link.untyped': 'Не задан',

  'legend.label': 'Соединения',

  'menu.openInNewWindow': 'Открыть в новом окне',
  'menu.openDetails': 'Открыть подробности',
  'menu.delete': 'Удалить',
  'menu.deleteLink': 'Удалить соединение',

  'confirm.deleteEntity.title': 'Удалить узел?',
  'confirm.deleteEntity.body': '«{label}» и все его связи будут удалены с карты.',
  'confirm.deleteLink.title': 'Удалить соединение?',
  'confirm.deleteLink.body': 'Соединение между «{source}» и «{target}» будет удалено.',
  'confirm.confirm': 'Удалить',
  'confirm.cancel': 'Отмена',

  'edit.start': 'Редактировать',
  'edit.save': 'Сохранить',
  'edit.cancel': 'Отменить редактирование',
  'edit.fields': 'Свойства',
  'edit.empty': 'Здесь нечего редактировать',

  'canvas.label': 'Карта сети',
  'canvas.empty': 'Нет данных для отображения',
  'canvas.loading': 'Построение карты…',
  'canvas.error': 'Не удалось построить карту',

  'controls.zoomIn': 'Приблизить',
  'controls.zoomOut': 'Отдалить',
  'controls.fitView': 'Показать всю карту',
  'controls.relayout': 'Перестроить раскладку',
  'controls.theme.light': 'Светлая тема',
  'controls.theme.dark': 'Тёмная тема',

  'minimap.label': 'Обзорная карта',

  'marker.membership': 'Принадлежность: {label}',
  'marker.count': '{count} {count|узел|узла|узлов}',
  'marker.clear': 'Снять выделение',
  'marker.pin': 'Нажмите, чтобы закрепить подсветку',
  'marker.unpin': 'Нажмите, чтобы снять выделение',

  'node.status': 'Состояние: {status}',
  'node.badges': 'Метки: {count}',
  'node.hidden': 'Свёрнуто узлов: {count}',
  'node.expandBranch': 'Развернуть ветку',
  'node.collapseBranch': 'Свернуть ветку',

  'legend.total': '{count} {count|узел|узла|узлов}',
  'legend.shown': 'Показано {visible} из {total} {total|узла|узлов|узлов}',
  'legend.markers': 'Обозначения',
  'legend.collapsed': 'Свёрнуто веток: {count}',
  'legend.expandAll': 'Раскрыть все',

  'ladder.label': 'Детализация',
  'ladder.collapse': 'Свернуть детализацию',
  'ladder.expand': 'Развернуть детализацию',

  'cluster.members': '{count} {count|узел|узла|узлов}',
  'cluster.hint': 'Нажмите, чтобы раскрыть',
  'cluster.matches': 'Совпадений внутри: {count}',

  'tooltip.links': '{count} {count|связь|связи|связей}',

  'search.inGroup': 'в группе «{label}»',

  'pill.close': 'Закрыть',

  'timeline.label': 'Таймлайн изменений',
  'timeline.play': 'Воспроизвести',
  'timeline.pause': 'Пауза',
  'timeline.close': 'Закрыть таймлайн',
  'timeline.seek': 'Перейти к моменту',
}
