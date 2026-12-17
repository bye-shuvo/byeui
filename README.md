# byeui

**byeui** is a monorepo of helpful and unique React components. Each component lives in its own package, named after the directory/folder it belongs to (e.g., `showcap`, `snowcap`, …). New packages are added regularly, all following the same naming style.

> **Open Source:** This project is open source. Feel free to use, modify, and distribute the code, but please give proper credit to the creator.

---

## 📦 Installation

All packages are published under the `byeui` scope on npm.

### Install a single package

```bash
# Showcase snowfall component (showcap)
npm i byeui/showcap
# or with pnpm
pnpm add byeui/showcap
# or with yarn
yarn add byeui/showcap
```

### Install the root (contains all current packages)

```bash
npm i byeui
# or
pnpm add byeui
# or
yarn add byeui
```

---

## 🚀 Quick Start

Import a specific component from its package:

```tsx
import { Snowfall } from 'byeui/showcap';

export function App() {
  return <Snowfall />;
}
```

Other packages follow the same pattern – just replace `showcap` with the desired component name (e.g., `snowcap`, `tooltip`, …).

---

## ✨ Features

- Each component is **stand‑alone** and has **zero runtime dependencies** (except React).
- **React 18 & 19** compatible, SSR‑safe (`"use client"`).
- **TypeScript** support out‑of‑the‑box.
- **Accessibility ready** – ARIA labels, keyboard navigation, `prefers‑reduced‑motion` respect.
- **Tree‑shakable** – only import what you use.
- **Dark‑mode friendly** – inherits the host’s color scheme.
- Follows a **consistent naming convention** matching the source folder.

---

## 🛠️ Usage & API

### `<Snowfall />` from `showcap`

```tsx
import { Snowfall } from 'byeui/showcap';

function Demo() {
  return <Snowfall intensity={0.8} wind={2} maxDepth={20} />;
}
```

> Every package exports its main component with the same folder name. Check the package's own `README` for its specific props and defaults.

---

## 📦 Building & Developing

```bash
# Install root dependencies
pnpm install

# Run the demo (if a demo directory exists)
pnpm dev

# Build a specific package (example: showcap)
pnpm --filter @byeui/showcap build

# Run tests for a package
pnpm --filter @byeui/showcap test
```

---

## 🤝 Contributing

Contributions are **welcome**! Please follow these steps:

1. Fork the repository.
2. Create a new branch (`git checkout -b feature/amazing-feature`).
3. Add your component in a new folder, following the existing structure.
4. Publish the package (`npm publish --access public` under the `byeui` scope).
5. Update this README if needed.
6. Open a Pull Request.

Please ensure your code passes the existing tests and follows the project's coding style (Prettier + ESLint).

---

## 📄 License

This project is licensed under the **MIT License**.

---

## 👤 Creator

- **GitHub:** [@bye-shuvo](https://github.com/bye-shuvo)
- **Portfolio:** https://byeshuvo.pages.dev

---

## 🙏 Acknowledgments

- Inspired by the need for modular, reusable React components.
- Special thanks to all contributors and users who provide feedback.