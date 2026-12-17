# React AwesomeTooltip

**React AwesomeTooltip** is a helpful and unique tooltip component for React projects. It provides highly customizable, accessible, and performant tooltips that work out‑of‑the‑box with any React application. Whether you need simple text tooltips, rich HTML content, or complex animations, this component has you covered.

> **Note:** This project is open source. Feel free to use, modify, and distribute the code, but please give proper credit to the creator.

---

## 📦 Installation

Install the package via npm, pnpm, or yarn:

```bash
npm install react-awesome-tooltip
# or
pnpm add react-awesome-tooltip
# or
yarn add react-awesome-tooltip
```

---

## 🚀 Quick Start

```tsx
import { Tooltip } from 'react-awesome-tooltip';
import 'react-awesome-tooltip/dist/index.css';

export function App() {
  return (
    <Tooltip
      content="This is a custom tooltip"
      placement="top"
    >
      <button>Hover over me</button>
    </Tooltip>
  );
}
```

---

## ✨ Features

- **Fully customizable** – control placement, animation, and style via props.
- **HTML‑safe content** – render any HTML inside the tooltip.
- **Accessibility ready** – proper `aria‑describedby`, keyboard navigation, and `prefers‑reduced‑motion` support.
- **Zero dependencies** (except React) – lightweight and fast.
- **TypeScript support** – built‑in type definitions.
- **Responsive** – automatically adjusts width/height based on container.
- **Dark mode friendly** – inherits the host’s color scheme.

---

## 🛠️ Usage & API

### `<Tooltip />` component

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `content` | `string` / `ReactNode` | — | Tooltip content (text or HTML). |
| `placement` | `'top'` \| `'bottom'` \| `'left'` \| `'right'` | `'top'` | Position of the tooltip relative to the trigger. |
| `trigger` | `'hover'` \| `'focus'` \| `'click'` | `'hover'` | How the tooltip is shown. |
| `delay` | `number` | `0` | Milliseconds before showing/hiding the tooltip. |
| `offset` | `number` | `8` | Pixel offset from the trigger element. |
| `className` | `string` | `''` | Additional CSS class for styling. |
| `style` | `React.CSSProperties` | `{}` | Inline styles. |
| `children` | `ReactElement` | — | The element that triggers the tooltip. |

### Example with HTML content

```tsx
<Tooltip
  content={<strong>Important!</strong> This is HTML content>
  placement="right"
  trigger="click"
>
  <a href="#">Link</a>
</Tooltip>
```

### Programmatic control (using `useTooltip` hook)

```tsx
import { useTooltip } from 'react-awesome-tooltip';

function Demo() {
  const { show, hide } = useTooltip();

  return (
    <>
      <button onClick={show}>Show tooltip</button>
      <button onClick={hide}>Hide tooltip</button>
    </>
  );
}
```

---

## 📦 Building & Developing

```bash
# Install dev dependencies
pnpm install

# Run the documentation site locally
pnpm dev

# Build the library
pnpm build

# Run tests
pnpm test
```

---

## 🤝 Contributing

Contributions are **welcome**! Please follow these steps:

1. Fork the repository.
2. Create a new branch (`git checkout -b feature/amazing-feature`).
3. Make your changes and commit (`git commit -m 'Add some amazing feature'`).
4. Push to the branch (`git push origin feature/amazing-feature`).
5. Open a Pull Request.

Please ensure your code passes the existing tests and follows the project's coding style (Prettier + ESLint).

---

## 📄 License

This project is licensed under the **MIT License**.

---

## 👤 Creator

- **GitHub:** [@your-username](https://github.com/your-username)
- **Email:** your.email@example.com

---

## 🙏 Acknowledgments

- Inspired by various tooltip libraries and the need for a lightweight, accessible solution.
- Special thanks to all contributors and users who provide feedback.