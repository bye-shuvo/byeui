# react-snowcap

Snowfall overlay for React where snowflakes fall from the top of the page and realistically accumulate into 3D-shaded snow caps with subtle drips on UI elements.

- **Zero runtime dependencies** (~8 KB min+gzip)
- **React 18 & 19** compatible, SSR-safe (`"use client"`)
- **Canvas 2D** custom snowflake sprites (`U+2744`, `U+2745`, `U+2746` styles) and 4 px heightmap accumulation with angle-of-repose smoothing
- **Non-intrusive**: `pointer-events: none`, `aria-hidden="true"`, never mutates user elements, zero page overflow
- **Accessible & performant**: pauses on hidden tab, renders nothing under `prefers-reduced-motion: reduce)`, DPR capped at 2

---

## Installation

```bash
npm install react-snowcap
# or
pnpm add react-snowcap
# or
yarn add react-snowcap
```

---

## Usage

### `<Snowfall />` Component

The main component that renders the snowfall overlay. Accepts all configuration as props.

```tsx
import { Snowfall } from 'react-snowcap';

export function App() {
  return <Snowfall />;
}
```

### `useSnowfall()` Hook

Control any active `<Snowfall />` overlay globally, without needing a Provider. Works anywhere.

```tsx
import { useSnowfall } from 'react-snowcap';

export function App() {
  const { pause, resume, clear } = useSnowfall();

  return (
    <>
      <button onClick={pause}>Pause</button>
      <button onClick={resume}>Resume</button>
      <button onClick={clear}>Clear Snow</button>
      <Snowfall />
    </>
  );
}
```

---

## `<Snowfall />` Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `enabled` | `boolean` | `true` | Enable or disable snowfall simulation and rendering |
| `intensity` | `number` | `0.5` | Snowflake density from `0` to `1` (up to ~300 flakes). Higher values generate more flakes. |
| `wind` | `number` | `0` | Horizontal wind velocity in `px/s`. Positive values drift flakes right, negative drifts left. |
| `maxDepth` | `number` | `18` | Maximum snow cap height in `px`. Controls how thick accumulated snow gets. |
| `drips` | `boolean` | `true` | Render hanging snow drips on accumulated caps (`≤ 8 px` tall). Set to `false` to disable. |
| `selector` | `string` | `'button, input, textarea, select, img, [data-snow]'` | CSS selector matching elements that should collect snow. Customize if your UI uses different elements. |
| `autoDetect` | `boolean` | `true` | Automatically detect UI boxes with visible `background`, `border`, or `box-shadow`, with a minimum size of `40×16 px`. Disable if you only want snow on elements with `data-snow`. |
| `zIndex` | `number` | `9999` | CSS `z-index` for the snowfall overlay layers. Increase if your UI has higher z-index layers that should appear above snow. |

---

## Element Attributes

### `data-snow`

Force an element to collect snow, even if it doesn't match the default auto-detection criteria.

```html
<div data-snow>This box will collect snow</div>
```

### `data-snow="off"`

Exclude an element and all of its descendants from collecting snow. This takes precedence over `data-snow`.

```html
<div data-snow="off">
  <button>This button will NOT collect snow</button>
</div>
```

---

## `useSnowfall` Controller

The hook returns three control functions that affect **all** `<Snowfall />` instances on the page:

| Method | Description |
| --- | --- |
| `pause()` | Pause the snowfall animation globally |
| `resume()` | Resume the snowfall animation globally |
| `clear()` | Clear all accumulated snow and reset flakes |

```tsx
const { pause, resume, clear } = useSnowfall();

return (
  <div>
    <button onClick={pause}>Pause</button>
    <button onClick={resume}>Resume</button>
    <button onClick={clear}>Clear Snow</button>
  </div>
);
```

---

## Advanced: Custom Selector & Auto-Detect

### Custom Selector

If your UI components aren't covered by the default selector, provide a custom CSS selector:

```tsx
<Snowfall selector=".my-card, .my-button" />
```

### Disable Auto-Detect

If you only want snow on elements explicitly marked with `data-snow`, disable auto-detection:

```tsx
<Snowfall autoDetect={false} />
```

---

## Configuration via Context (Experimental)

For programmatic control without the hook, you can refactor the component's config reference. The `Snowfall` component internally maintains a `useRef` config object that can be extended for advanced use cases.

---

## Responsive & Performance

- The snowfall automatically pauses when the tab is hidden (`document.visibilitychange`)
- Respects `prefers-reduced-motion` — snowfall stops entirely under reduced-motion settings
- DPR is capped to prevent high-resolution devices from generating excessive flakes
- All snowflakes have `pointer-events: none` — never interferes with UI interactions
- Snow accumulates on elements via canvas overlay — original DOM elements remain untouched

---

## License

MIT

---

## Demo

The `demo/` directory contains a full-featured demonstration with:

- Live intensity, wind, and max depth sliders
- Toggle controls for drips and auto-detection
- `data-snow` and `data-snow="off"` attribute examples
- Dynamic element add/remove
- Nested scroll containers
- Modal overlay interactions

To run the demo:

```bash
cd demo
pnpm install
pnpm run dev
```