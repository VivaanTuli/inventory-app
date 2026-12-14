'use strict';

/*
 * Inventory Manager: a single-page app with no server.
 * All data lives in the browser's localStorage under STORAGE_KEY.
 */

const STORAGE_KEY = 'inventory-manager:v1';
const LOG_LIMIT = 50;
const FIELDS = ['name', 'sku', 'category', 'location', 'quantity', 'unit', 'price', 'reorderLevel'];

const $ = (selector) => document.querySelector(selector);

// ---------- Data ----------

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function sampleItems() {
  const rows = [
    ['Cordless Drill', 'TL-1001', 'Tools', 'Aisle 1', 24, 'pcs', 89.99, 10],
    ['Safety Gloves', 'SF-2040', 'Safety', 'Aisle 3', 6, 'pairs', 7.5, 20],
    ['Packing Tape', 'PK-3300', 'Packaging', 'Back room', 140, 'rolls', 2.25, 50],
    ['LED Work Light', 'EL-0420', 'Electrical', 'Aisle 2', 3, 'pcs', 34, 5],
    ['Cardboard Box (M)', 'PK-3101', 'Packaging', 'Back room', 310, 'pcs', 0.9, 100],
    ['Hard Hat', 'SF-2001', 'Safety', 'Aisle 3', 18, 'pcs', 15, 8],
  ];
  return rows.map(([name, sku, category, location, quantity, unit, price, reorderLevel]) => ({
    id: newId(), name, sku, category, location, quantity, unit, price, reorderLevel, updatedAt: Date.now(),
  }));
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.items)) {
      return { company: 'My Company', currency: 'USD', log: [], ...saved };
    }
  } catch (err) {
    console.warn('Saved data could not be read; starting with sample data.', err);
  }
  return { company: 'My Company', currency: 'USD', items: sampleItems(), log: [] };
}

const state = loadState();
const view = { search: '', category: '', lowOnly: false, sortKey: 'name', sortDir: 1, editingId: null };

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    alert('Could not save: browser storage is full or blocked. Export a CSV backup now.');
  }
}

function addLog(text, extra = {}) {
  state.log.unshift({ time: Date.now(), text, ...extra });
  if (state.log.length > LOG_LIMIT) state.log.length = LOG_LIMIT;
}

const isLow = (item) => item.quantity <= item.reorderLevel;
const findBySku = (sku) => state.items.find((i) => i.sku.toLowerCase() === sku.toLowerCase());

// ---------- Formatting ----------

function fmtMoney(n) {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: state.currency }).format(n);
  } catch {
    return n.toFixed(2);
  }
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

// ---------- Rendering ----------

function sortValue(item, key) {
  return key === 'value' ? item.quantity * item.price : item[key];
}

function compare(a, b) {
  const x = sortValue(a, view.sortKey);
  const y = sortValue(b, view.sortKey);
  if (typeof x === 'number' && typeof y === 'number') return x - y;
  return String(x ?? '').localeCompare(String(y ?? ''), undefined, { numeric: true, sensitivity: 'base' });
}

function rowHtml(item) {
  const low = isLow(item);
  return `
    <tr class="${low ? 'low' : ''}" data-id="${escapeHtml(item.id)}">
      <td><div class="item-name">${escapeHtml(item.name)}</div>${low ? '<span class="badge">Low stock: reorder</span>' : ''}</td>
      <td class="mono">${escapeHtml(item.sku)}</td>
      <td>${escapeHtml(item.category || '—')}</td>
      <td>${escapeHtml(item.location || '—')}</td>
      <td class="num">
        <div class="qty">
          <button type="button" class="icon" data-action="dec" aria-label="Remove one ${escapeHtml(item.name)}">−</button>
          <span>${item.quantity.toLocaleString()} <small>${escapeHtml(item.unit)}</small></span>
          <button type="button" class="icon" data-action="inc" aria-label="Add one ${escapeHtml(item.name)}">+</button>
        </div>
      </td>
      <td class="num">${fmtMoney(item.price)}</td>
      <td class="num">${fmtMoney(item.quantity * item.price)}</td>
      <td>
        <button type="button" class="link" data-action="edit">Edit</button>
        <button type="button" class="link danger" data-action="delete">Delete</button>
      </td>
    </tr>`;
}

function render() {
  const { items } = state;

  document.title = `${state.company} · Inventory`;
  $('#company-name').textContent = state.company;

  // Summary cards
  $('#stat-products').textContent = items.length.toLocaleString();
  $('#stat-units').textContent = items.reduce((sum, i) => sum + i.quantity, 0).toLocaleString();
  $('#stat-value').textContent = fmtMoney(items.reduce((sum, i) => sum + i.quantity * i.price, 0));
  $('#stat-low').textContent = items.filter(isLow).length.toLocaleString();

  // Category filter and suggestions
  const categories = [...new Set(items.map((i) => i.category).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));
  if (view.category && !categories.includes(view.category)) view.category = '';
  const select = $('#filter-category');
  select.innerHTML = '<option value="">All categories</option>' +
    categories.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  select.value = view.category;
  $('#category-list').innerHTML = categories.map((c) => `<option value="${escapeHtml(c)}">`).join('');

  // Table
  const q = view.search.trim().toLowerCase();
  const visible = items
    .filter((i) => !view.category || i.category === view.category)
    .filter((i) => !view.lowOnly || isLow(i))
    .filter((i) => !q || [i.name, i.sku, i.category, i.location].some((f) => (f || '').toLowerCase().includes(q)))
    .sort((a, b) => compare(a, b) * view.sortDir);
  $('#rows').innerHTML = visible.map(rowHtml).join('');
  $('#empty').hidden = visible.length > 0;

  document.querySelectorAll('th[data-sort]').forEach((th) => {
    th.classList.toggle('sorted', th.dataset.sort === view.sortKey);
    th.dataset.dir = view.sortDir === 1 ? 'asc' : 'desc';
  });

  // Activity log
  $('#log').innerHTML = state.log.length
    ? state.log.map((e) => `<li><time>${new Date(e.time).toLocaleString()}</time>${escapeHtml(e.text)}</li>`).join('')
    : '<li class="muted">No activity yet.</li>';
}

// ---------- Stock changes ----------

function adjust(item, delta) {
  if (item.quantity + delta < 0) return;
  item.quantity += delta;
  item.updatedAt = Date.now();

  // Several quick +/− clicks on the same item become one log entry.
  const last = state.log[0];
  const text = (d) => `${item.name}: ${d > 0 ? '+' : ''}${d} ${item.unit} (now ${item.quantity})`;
  if (last && last.kind === 'adjust' && last.itemId === item.id && Date.now() - last.time < 60_000) {
    last.delta += delta;
    last.time = Date.now();
    last.text = text(last.delta);
  } else {
    addLog(text(delta), { kind: 'adjust', itemId: item.id, delta });
  }
  save();
  render();
}

$('#rows').addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const item = state.items.find((i) => i.id === button.closest('tr').dataset.id);
  if (!item) return;

  switch (button.dataset.action) {
    case 'inc': adjust(item, 1); break;
    case 'dec': adjust(item, -1); break;
    case 'edit': openItemDialog(item); break;
    case 'delete':
      if (confirm(`Delete "${item.name}" (${item.sku})? This can't be undone.`)) {
        state.items = state.items.filter((i) => i.id !== item.id);
        addLog(`Deleted ${item.name} (${item.sku})`);
        save();
        render();
      }
      break;
  }
});

// ---------- Add / edit dialog ----------

const itemDialog = $('#item-dialog');
const itemForm = $('#item-form');

function showFormError(message) {
  const el = $('#form-error');
  el.textContent = message;
  el.hidden = !message;
}

function openItemDialog(item = null) {
  view.editingId = item ? item.id : null;
  $('#dialog-title').textContent = item ? 'Edit item' : 'Add item';
  itemForm.reset();
  showFormError('');
  const values = item || { quantity: 0, price: 0, reorderLevel: 0, unit: 'pcs' };
  for (const field of FIELDS) itemForm.elements[field].value = values[field] ?? '';
  itemDialog.showModal();
  itemForm.elements.name.focus();
}

function readItemForm() {
  const f = itemForm.elements;
  const int = (el) => Math.max(0, parseInt(el.value, 10) || 0);
  return {
    name: f.name.value.trim(),
    sku: f.sku.value.trim(),
    category: f.category.value.trim(),
    location: f.location.value.trim(),
    quantity: int(f.quantity),
    unit: f.unit.value.trim() || 'pcs',
    price: Math.max(0, parseFloat(f.price.value) || 0),
    reorderLevel: int(f.reorderLevel),
  };
}

itemForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = readItemForm();
  if (!data.name || !data.sku) return showFormError('Name and SKU are required.');

  const duplicate = findBySku(data.sku);
  if (duplicate && duplicate.id !== view.editingId) {
    return showFormError(`SKU "${data.sku}" is already used by ${duplicate.name}.`);
  }

  const existing = state.items.find((i) => i.id === view.editingId);
  if (existing) {
    Object.assign(existing, data, { updatedAt: Date.now() });
    addLog(`Edited ${data.name} (${data.sku})`);
  } else {
    state.items.push({ id: newId(), ...data, updatedAt: Date.now() });
    addLog(`Added ${data.name}: ${data.quantity} ${data.unit}`);
  }
  save();
  render();
  itemDialog.close();
});

$('#btn-add').addEventListener('click', () => openItemDialog());

document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => btn.closest('dialog').close());
});

// ---------- Settings ----------

const settingsDialog = $('#settings-dialog');
const settingsForm = $('#settings-form');

$('#btn-settings').addEventListener('click', () => {
  settingsForm.elements.company.value = state.company;
  settingsForm.elements.currency.value = state.currency;
  settingsDialog.showModal();
});

settingsForm.addEventListener('submit', (event) => {
  event.preventDefault();
  state.company = settingsForm.elements.company.value.trim() || 'My Company';
  state.currency = settingsForm.elements.currency.value;
  save();
  render();
  settingsDialog.close();
});

$('#btn-reset').addEventListener('click', () => {
  if (!confirm('Delete ALL items and activity? Export a CSV first if you want a backup.')) return;
  state.items = [];
  state.log = [];
  addLog('Started fresh: all items removed');
  save();
  render();
  settingsDialog.close();
});

// ---------- Search, filter, sort ----------

$('#search').addEventListener('input', (e) => { view.search = e.target.value; render(); });
$('#filter-category').addEventListener('change', (e) => { view.category = e.target.value; render(); });
$('#filter-low').addEventListener('change', (e) => { view.lowOnly = e.target.checked; render(); });

document.querySelectorAll('th[data-sort]').forEach((th) => {
  th.addEventListener('click', () => {
    const key = th.dataset.sort;
    if (view.sortKey === key) view.sortDir *= -1;
    else { view.sortKey = key; view.sortDir = 1; }
    render();
  });
});

// ---------- CSV export / import ----------

const TEXT_FIELDS = ['name', 'sku', 'category', 'location', 'unit'];

function csvCell(value, isText) {
  let s = String(value ?? '');
  // Stop spreadsheet apps from treating text like "=SUM(...)" as a formula.
  if (isText && /^[=+\-@]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv() {
  const lines = [FIELDS.join(',')];
  for (const item of state.items) {
    lines.push(FIELDS.map((f) => csvCell(item[f], TEXT_FIELDS.includes(f))).join(','));
  }
  return lines.join('\r\n');
}

$('#btn-export').addEventListener('click', () => {
  const blob = new Blob(['﻿' + toCsv()], { type: 'text/csv;charset=utf-8' });
  const slug = state.company.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'inventory';
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${slug}-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
});

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else field += c;
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field); field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row);
      row = []; field = '';
    } else {
      field += c;
    }
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim() !== ''));
}

function importCsv(text) {
  const rows = parseCsv(text.replace(/^﻿/, ''));
  if (rows.length < 2) throw new Error('The file has no data rows.');

  const header = rows[0].map((h) => h.trim().toLowerCase());
  const col = Object.fromEntries(FIELDS.map((f) => [f, header.indexOf(f.toLowerCase())]));
  if (col.name < 0 || col.sku < 0) throw new Error('The file needs at least "name" and "sku" columns.');

  const counts = { added: 0, updated: 0, skipped: 0 };
  for (const r of rows.slice(1)) {
    const get = (f) => (col[f] >= 0 ? (r[col[f]] ?? '').trim() : '');
    const text = (f) => get(f).replace(/^'(?=[=+\-@])/, '');
    const num = (f, whole) => {
      const v = whole ? parseInt(get(f), 10) : parseFloat(get(f));
      return Number.isFinite(v) && v >= 0 ? v : 0;
    };

    const name = text('name');
    const sku = text('sku');
    if (!name || !sku) { counts.skipped++; continue; }

    // Only columns present in the file are changed on existing items.
    const data = { name, sku };
    for (const f of ['category', 'location', 'unit']) if (col[f] >= 0) data[f] = text(f);
    for (const f of ['quantity', 'reorderLevel']) if (col[f] >= 0) data[f] = num(f, true);
    if (col.price >= 0) data.price = num('price', false);
    if (data.unit === '') data.unit = 'pcs';

    const existing = findBySku(sku);
    if (existing) {
      Object.assign(existing, data, { updatedAt: Date.now() });
      counts.updated++;
    } else {
      state.items.push({
        id: newId(), category: '', location: '', unit: 'pcs', quantity: 0, price: 0, reorderLevel: 0,
        ...data, updatedAt: Date.now(),
      });
      counts.added++;
    }
  }
  return counts;
}

$('#file-import').addEventListener('change', async (event) => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    const { added, updated, skipped } = importCsv(await file.text());
    addLog(`Imported ${file.name}: ${added} added, ${updated} updated`);
    save();
    render();
    alert(`Import finished.\n${added} added, ${updated} updated${skipped ? `, ${skipped} skipped (missing name or SKU)` : ''}.`);
  } catch (err) {
    alert(`Import failed: ${err.message}`);
  }
});

render();
