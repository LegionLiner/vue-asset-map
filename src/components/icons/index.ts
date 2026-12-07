import { h, type FunctionalComponent, type SVGAttributes } from 'vue'

/**
 * UI icons.
 *
 * Functional components rather than separate `.vue` files: an icon has neither
 * state nor styles, only a path.
 *
 * Every stroke and fill is `currentColor`. That is not a detail: an icon with a
 * baked-in `#4D6D9A` would ignore both a theme switch and a consumer's token
 * overrides, and color in this package may only come from tokens.
 */

type IconProps = SVGAttributes

const svg = (
  size: number,
  viewBox: string,
  children: ReturnType<typeof h>[],
): FunctionalComponent<IconProps> => {
  const Icon: FunctionalComponent<IconProps> = (_, { attrs }) =>
    h(
      'svg',
      {
        xmlns: 'http://www.w3.org/2000/svg',
        width: size,
        height: size,
        viewBox,
        fill: 'none',
        'aria-hidden': 'true',
        focusable: 'false',
        ...attrs,
      },
      children,
    )
  Icon.inheritAttrs = false
  return Icon
}

const stroke = (d: string, width = 1): ReturnType<typeof h> =>
  h('path', {
    d,
    stroke: 'currentColor',
    'stroke-width': width,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  })

/** Expand or collapse a node's subtree: four arrows out of the centre. */
export const IconExpand = svg(9, '0 0 9 9', [
  h('path', {
    'fill-rule': 'evenodd',
    'clip-rule': 'evenodd',
    fill: 'currentColor',
    d: 'M6 0.375C6 0.275544 6.03951 0.180161 6.10984 0.109835C6.18016 0.0395088 6.27554 0 6.375 0H8.625C8.72446 0 8.81984 0.0395088 8.89017 0.109835C8.96049 0.180161 9 0.275544 9 0.375V2.625C9 2.72446 8.96049 2.81984 8.89017 2.89016C8.81984 2.96049 8.72446 3 8.625 3C8.52554 3 8.43016 2.96049 8.35983 2.89016C8.28951 2.81984 8.25 2.72446 8.25 2.625V1.28L6.265 3.265C6.23067 3.30184 6.18927 3.33139 6.14327 3.35189C6.09727 3.37239 6.04761 3.38341 5.99726 3.3843C5.94691 3.38518 5.8969 3.37592 5.8502 3.35706C5.80351 3.3382 5.76109 3.31013 5.72548 3.27452C5.68987 3.23891 5.6618 3.19649 5.64294 3.1498C5.62408 3.1031 5.61482 3.05309 5.6157 3.00274C5.61659 2.95239 5.62761 2.90273 5.64811 2.85673C5.66861 2.81073 5.69816 2.76933 5.735 2.735L7.72 0.75H6.375C6.27554 0.75 6.18016 0.710491 6.10984 0.640165C6.03951 0.569839 6 0.474456 6 0.375ZM0 0.375C0 0.275544 0.0395088 0.180161 0.109835 0.109835C0.180161 0.0395088 0.275544 0 0.375 0H2.625C2.72446 0 2.81984 0.0395088 2.89016 0.109835C2.96049 0.180161 3 0.275544 3 0.375C3 0.474456 2.96049 0.569839 2.89016 0.640165C2.81984 0.710491 2.72446 0.75 2.625 0.75H1.28L3.265 2.735C3.33124 2.80609 3.3673 2.90011 3.36559 2.99726C3.36387 3.09441 3.32452 3.1871 3.25581 3.25581C3.1871 3.32452 3.09441 3.36387 2.99726 3.36559C2.90011 3.3673 2.80609 3.33124 2.735 3.265L0.75 1.28V2.625C0.75 2.72446 0.710491 2.81984 0.640165 2.89016C0.569839 2.96049 0.474456 3 0.375 3C0.275544 3 0.180161 2.96049 0.109835 2.89016C0.0395088 2.81984 0 2.72446 0 2.625V0.375ZM5.735 6.265C5.69816 6.23067 5.66861 6.18927 5.64811 6.14327C5.62761 6.09727 5.61659 6.04761 5.6157 5.99726C5.61482 5.94691 5.62408 5.8969 5.64294 5.8502C5.6618 5.80351 5.68987 5.76109 5.72548 5.72548C5.76109 5.68987 5.80351 5.6618 5.8502 5.64294C5.8969 5.62408 5.94691 5.61482 5.99726 5.6157C6.04761 5.61659 6.09727 5.62761 6.14327 5.64811C6.18927 5.66861 6.23067 5.69816 6.265 5.735L8.25 7.72V6.375C8.25 6.27554 8.28951 6.18016 8.35983 6.10984C8.43016 6.03951 8.52554 6 8.625 6C8.72446 6 8.81984 6.03951 8.89017 6.10984C8.96049 6.18016 9 6.27554 9 6.375V8.625C9 8.72446 8.96049 8.81984 8.89017 8.89017C8.81984 8.96049 8.72446 9 8.625 9H6.375C6.27554 9 6.18016 8.96049 6.10984 8.89017C6.03951 8.81984 6 8.72446 6 8.625C6 8.52554 6.03951 8.43016 6.10984 8.35983C6.18016 8.28951 6.27554 8.25 6.375 8.25H7.72L5.735 6.265ZM3.265 5.735C3.33523 5.80531 3.37467 5.90062 3.37467 6C3.37467 6.09938 3.33523 6.19469 3.265 6.265L1.28 8.25H2.625C2.72446 8.25 2.81984 8.28951 2.89016 8.35983C2.96049 8.43016 3 8.52554 3 8.625C3 8.72446 2.96049 8.81984 2.89016 8.89017C2.81984 8.96049 2.72446 9 2.625 9H0.375C0.275544 9 0.180161 8.96049 0.109835 8.89017C0.0395088 8.81984 0 8.72446 0 8.625V6.375C0 6.27554 0.0395088 6.18016 0.109835 6.10984C0.180161 6.03951 0.275544 6 0.375 6C0.474456 6 0.569839 6.03951 0.640165 6.10984C0.710491 6.18016 0.75 6.27554 0.75 6.375V7.72L2.735 5.735C2.80531 5.66477 2.90062 5.62533 3 5.62533C3.09938 5.62533 3.19469 5.66477 3.265 5.735Z',
  }),
])

/** Close a window. */
export const IconClose = svg(9, '0 0 9 9', [stroke('M0.5 8.5L8.5 0.5M0.5 0.5L8.5 8.5')])

/**
 * Window drag handle: two columns of dots.
 *
 * Needed by windows without a caption — there is nothing there for the eye to
 * grab, and without an explicit handle it is not obvious the window moves.
 */
export const IconDragHandle: FunctionalComponent<IconProps> = (_, { attrs }) =>
  h(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      width: 9,
      height: 14,
      viewBox: '0 0 9 14',
      fill: 'none',
      'aria-hidden': 'true',
      focusable: 'false',
      ...attrs,
    },
    [
      h('path', {
        fill: 'currentColor',
        d: 'M1.66667 13.3333C1.20833 13.3333 0.815972 13.1701 0.489583 12.8437C0.163194 12.5174 0 12.125 0 11.6667C0 11.2083 0.163194 10.816 0.489583 10.4896C0.815972 10.1632 1.20833 10 1.66667 10C2.125 10 2.51736 10.1632 2.84375 10.4896C3.17014 10.816 3.33333 11.2083 3.33333 11.6667C3.33333 12.125 3.17014 12.5174 2.84375 12.8437C2.51736 13.1701 2.125 13.3333 1.66667 13.3333ZM6.66667 13.3333C6.20833 13.3333 5.81597 13.1701 5.48958 12.8437C5.16319 12.5174 5 12.125 5 11.6667C5 11.2083 5.16319 10.816 5.48958 10.4896C5.81597 10.1632 6.20833 10 6.66667 10C7.125 10 7.51736 10.1632 7.84375 10.4896C8.17014 10.816 8.33333 11.2083 8.33333 11.6667C8.33333 12.125 8.17014 12.5174 7.84375 12.8437C7.51736 13.1701 7.125 13.3333 6.66667 13.3333ZM1.66667 8.33333C1.20833 8.33333 0.815972 8.17014 0.489583 7.84375C0.163194 7.51736 0 7.125 0 6.66667C0 6.20833 0.163194 5.81597 0.489583 5.48958C0.815972 5.16319 1.20833 5 1.66667 5C2.125 5 2.51736 5.16319 2.84375 5.48958C3.17014 5.81597 3.33333 6.20833 3.33333 6.66667C3.33333 7.125 3.17014 7.51736 2.84375 7.84375C2.51736 8.17014 2.125 8.33333 1.66667 8.33333ZM6.66667 8.33333C6.20833 8.33333 5.81597 8.17014 5.48958 7.84375C5.16319 7.51736 5 7.125 5 6.66667C5 6.20833 5.16319 5.81597 5.48958 5.48958C5.81597 5.16319 6.20833 5 6.66667 5C7.125 5 7.51736 5.16319 7.84375 5.48958C8.17014 5.81597 8.33333 6.20833 8.33333 6.66667C8.33333 7.125 8.17014 7.51736 7.84375 7.84375C7.51736 8.17014 7.125 8.33333 6.66667 8.33333ZM1.66667 3.33333C1.20833 3.33333 0.815972 3.17014 0.489583 2.84375C0.163194 2.51736 0 2.125 0 1.66667C0 1.20833 0.163194 0.815972 0.489583 0.489583C0.815972 0.163194 1.20833 0 1.66667 0C2.125 0 2.51736 0.163194 2.84375 0.489583C3.17014 0.815972 3.33333 1.20833 3.33333 1.66667C3.33333 2.125 3.17014 2.51736 2.84375 2.84375C2.51736 3.17014 2.125 3.33333 1.66667 3.33333ZM6.66667 3.33333C6.20833 3.33333 5.81597 3.17014 5.48958 2.84375C5.16319 2.51736 5 2.125 5 1.66667C5 1.20833 5.16319 0.815972 5.48958 0.489583C5.81597 0.163194 6.20833 0 6.66667 0C7.125 0 7.51736 0.163194 7.84375 0.489583C8.17014 0.815972 8.33333 1.20833 8.33333 1.66667C8.33333 2.125 8.17014 2.51736 7.84375 2.84375C7.51736 3.17014 7.125 3.33333 6.66667 3.33333Z',
      }),
    ],
  )
IconDragHandle.inheritAttrs = false

/** Collapse a window to the height of its title bar. */
export const IconCollapseWindow = svg(10, '0 0 10 11', [
  stroke('M9.5 0.5L4.5 5.5L9.5 10.5M5.5 0.5L0.5 5.5L5.5 10.5'),
])

/** Filters. */
export const IconFilter = svg(20, '0 0 20 20', [
  h('path', {
    fill: 'currentColor',
    d: 'M7.5 14.1667C7.5 14.6269 7.8731 15 8.33333 15H11.6667C12.1269 15 12.5 14.6269 12.5 14.1667C12.5 13.7064 12.1269 13.3333 11.6667 13.3333H8.33333C7.8731 13.3333 7.5 13.7064 7.5 14.1667ZM3.33333 5C2.8731 5 2.5 5.3731 2.5 5.83333C2.5 6.29357 2.8731 6.66667 3.33333 6.66667H16.6667C17.1269 6.66667 17.5 6.29357 17.5 5.83333C17.5 5.3731 17.1269 5 16.6667 5H3.33333ZM5 10C5 10.4602 5.3731 10.8333 5.83333 10.8333H14.1667C14.6269 10.8333 15 10.4602 15 10C15 9.53976 14.6269 9.16667 14.1667 9.16667H5.83333C5.3731 9.16667 5 9.53976 5 10Z',
  }),
])

/** Search. */
export const IconSearch = svg(20, '0 0 20 20', [
  h('circle', { cx: 9, cy: 9, r: 5.5, stroke: 'currentColor', 'stroke-width': 1.8 }),
  stroke('M13.5 13.5L17 17', 1.8),
])

/** Expand or collapse a list: a chevron pointing down. */
export const IconChevron = svg(20, '0 0 20 20', [stroke('M5.66667 8.83333L9.83333 13L14 8.83333', 1.8)])

/** Unchecked checkbox. */
export const IconCheckbox = svg(20, '0 0 20 20', [
  h('rect', {
    x: 1,
    y: 1,
    width: 18,
    height: 18,
    rx: 3,
    stroke: 'currentColor',
    'stroke-width': 2,
  }),
])

/**
 * Checked checkbox.
 *
 * The fill is `currentColor` and the tick is `--vam-accent-fg`: on a dark fill
 * the tick has to stay legible, and which color that takes is the theme's call.
 */
export const IconCheckboxChecked = svg(20, '0 0 20 20', [
  h('rect', { width: 20, height: 20, rx: 4, fill: 'currentColor' }),
  h('path', {
    d: 'M14.9699 7L9.07701 13L6.39844 10.2727',
    stroke: 'var(--vam-accent-fg)',
    'stroke-width': 2,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  }),
])

/* Heroicons outline geometry, 24×24, drawn at 1.5: the set the product's own
   screens use, so the map's chrome matches the buttons around it. */
const outline = (d: string): ReturnType<typeof h> => stroke(d, 1.5)

/** Zoom in. */
export const IconPlus = svg(18, '0 0 24 24', [outline('M12 4.5v15m7.5-7.5h-15')])

/** Zoom out. */
export const IconMinus = svg(18, '0 0 24 24', [outline('M5 12h14')])

/** Fit the whole map: four arrows pointing out. */
export const IconFit = svg(18, '0 0 24 24', [
  outline(
    'M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15',
  ),
])

/** Fold a branch: four arrows pointing in. */
export const IconShrink = svg(12, '0 0 24 24', [
  outline(
    'M9 9V4.5M9 9H4.5M9 9 3.75 3.75M9 15v4.5M9 15H4.5M9 15l-5.25 5.25M15 9h4.5M15 9V4.5M15 9l5.25-5.25M15 15h4.5M15 15v4.5m0-4.5 5.25 5.25',
  ),
])

/** Open a cluster: four arrows pointing out, small. */
export const IconOpen = svg(11, '0 0 24 24', [
  outline(
    'M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15',
  ),
])

/** A chevron pointing right: "go on", or a collapsed control that opens. */
export const IconChevronRight = svg(16, '0 0 24 24', [outline('m8.25 4.5 7.5 7.5-7.5 7.5')])

/** Close, at the size of the other controls. */
export const IconCross = svg(16, '0 0 24 24', [outline('M6 18 18 6M6 6l12 12')])

/** Play. */
export const IconPlay = svg(14, '0 0 24 24', [
  h('path', { fill: 'currentColor', d: 'M8.25 6v12l8.25-6-8.25-6Z' }),
])

/** Pause. */
export const IconPause = svg(14, '0 0 24 24', [
  h('rect', { x: 6.5, y: 5.5, width: 4, height: 13, rx: 1.2, fill: 'currentColor' }),
  h('rect', { x: 13.5, y: 5.5, width: 4, height: 13, rx: 1.2, fill: 'currentColor' }),
])
