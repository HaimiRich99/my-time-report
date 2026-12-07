# My Time Report

Grid journaling for messy schedules: paint your days hour by hour, tag them with notes, and export the result as JSON.

**Live demo:** https://haimirich99.github.io/my-time-report/

![Screenshot](docs/screenshot.png)

## Features

- Two-week grid: one row per day (from 10 days ago to 3 days ahead, newest on top), one column per hour from 08:00 to 20:00
- Paint cells by click-and-drag with a color palette (work, break, transport, learning, urgent, other) plus an eraser
- Rename any category by clicking its label, which is editable in place
- Right-click a cell to attach a note. Cells with notes are marked and show the note on hover
- Export everything (labels, grid, notes) as a JSON file. "Clear All" resets the grid
- On first use the grid starts filled with "work", so you only paint the exceptions

## How it works

- **State model.** Each cell has a stable key `YYYY-MM-DD-h{hour}`, so the grid is a sparse map from cell key to category, stored in `localStorage` together with the label and note maps. Because the grid is rebuilt around today's date on every load, it moves forward day by day and existing entries stay in storage.
- **Painting.** `mousedown` starts a stroke and `mouseover` paints while the button is held. State is written to `localStorage` once, on `mouseup` (or when the pointer leaves the window), not on every cell.
- **Styling.** Categories map to CSS custom properties (`--color-work`, ...), and the number of columns is a CSS variable set from JS, so changing the hour range is a one-line edit.
- No backend and no account: data never leaves the browser unless you export it.

## Run locally

No build step. Open `index.html` in a browser, or:

```bash
git clone https://github.com/HaimiRich99/my-time-report.git
cd my-time-report
python -m http.server 8000
```

## Stack

Vanilla HTML, CSS and JavaScript. Hosted on GitHub Pages.

## Next steps

- Touch support (pointer events) for painting on phones and tablets
- Import from the exported JSON, and weekly totals per category
- Configurable day range and working hours

## License

MIT (see `LICENSE`).
