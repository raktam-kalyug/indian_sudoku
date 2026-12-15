# सुडोकू — Indian Miniature Painting Sudoku

A Sudoku web game styled like a gallery of Indian miniature paintings. As you solve each puzzle, the chosen painting awakens from monochrome shadow into full color.

## Features

- **Six switchable realms:** *Vana* (वन), *Udyan* (उद्यान), *Ratri* (रात्रि), *Shakti* (शक्ति), *Tandava* (ताण्डव), and *Surya* (सूर्य), each with its own painting, palette, lore caption, and realm-specific canvas atmosphere (fireflies, falling petals, starlight, rising embers, wind motes, and solar dust).
- **Progressive 3×3 awakening & keepsakes:** Each solved 3×3 box lifts the veil over its matching painting region; winning awards an awakened realm seal and a keepsake victory card.
- **Four difficulty levels:** Easy, Medium, Hard, and Expert, backed by a deterministic logical solver/grader (`engine.js`) and off-main-thread Web Worker generation (`worker.js`).
- **Daily puzzle & shareable codes:** Play today's seeded puzzle or share/replay any exact puzzle using compact codes (e.g., `m1a2b3`).
- **Gameplay tools:** Pencil notes, smart auto-notes (optional), logical step-by-step hints, error checking, undo history, pause mode, and `localStorage` autosave/stats.
- **Accessibility & customization:** Keyboard navigation, ARIA grid semantics, modal focus management, optional Devanagari numerals (`१ २ ३`), warm *wasli* parchment (light) theme, color-blind friendly palette, ambient music/SFX toggles, and `prefers-reduced-motion` support.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `ArrowUp` / `ArrowDown` / `ArrowLeft` / `ArrowRight` | Move selection across cells |
| `1`–`9` | Place digit (or toggle pencil note in Notes mode) |
| `0`, `Backspace`, `Delete` | Erase cell / clear notes |
| `N` | Toggle Notes mode |
| `Z` | Undo last move |
| `H` | Show hint (press twice to fill) |
| `P` | Pause / Resume |
| `Esc` | Close open dialog / gallery |

## Project Structure

- `index.html` — Page markup and dialogs
- `styles.css` — Layout, realm theming, and responsive/accessibility styles
- `engine.js` — Pure Sudoku generator, uniqueness solver, logical grader, hint finder, and code codec
- `worker.js` — Web Worker wrapper for non-blocking puzzle generation
- `app.js` — UI state, audio/SFX, canvas particles, keyboard controls, and persistence
- `assets/` — Extracted JPEG paintings and MP3 background loop
- `tests/engine.test.js` — Unit tests using Node's built-in test runner

## Running Locally & Testing

Any static file server works (or open `index.html` directly in a browser; note that browsers restrict Web Workers over `file://`, so the app automatically falls back to async chunked generation):

```sh
python3 -m http.server 8000
```

Run unit tests (requires Node.js 20+):

```sh
node --test tests/engine.test.js
```

## License

Code is licensed under the [Apache License 2.0](LICENSE). Note: please verify or add attribution for the artwork and audio files in `assets/` if redistributing media separately.
