# Inventory Manager

A simple web app for tracking a company's stock: what you have, where it is, what it's worth,
and what needs reordering.

## Features
- Add, edit and delete items (name, SKU, category, location, quantity, unit, price, reorder level)
- Quick **+ / −** buttons to adjust stock
- Summary cards: product count, units in stock, total stock value, low-stock count
- **Low-stock alerts:** an item is highlighted when its quantity is at or below its reorder level
- Search, filter by category, show low-stock items only, and sort by any column
- Recent activity log
- Company name and currency settings
- **Export / import CSV** for backups and for editing in Excel or Google Sheets

## How it works
It's a static site: plain HTML, CSS and JavaScript, with no server and no build step.
Data is saved in the browser's `localStorage`. That means:
- Each browser on each computer has its own separate copy of the data.
- Clearing the browser's site data erases it, so **export a CSV regularly** as a backup.

## Run it locally
Open `index.html` in a browser.

## Files
| File | What it does |
|---|---|
| `index.html` | Page layout |
| `style.css` | Look and feel |
| `app.js` | All the logic: storage, table, dialogs, CSV |
