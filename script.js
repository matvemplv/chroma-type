/* ==========================================================
   CHROMA / TYPE — логика приложения
   ========================================================== */
(() => {
  'use strict';

  /* ---------- Утилиты ---------- */

  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const rand = (min, max) => Math.random() * (max - min) + min;
  const wrapHue = (h) => ((h % 360) + 360) % 360;

  /* ---------- Цветовая математика ---------- */

  function hslToRgb(h, s, l) {
    s /= 100;
    l /= 100;
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
  }

  function rgbToHex([r, g, b]) {
    return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
  }

  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgbToHsl([r, g, b]) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;
    if (d !== 0) {
      s = d / (1 - Math.abs(2 * l - 1));
      if (max === r) h = ((g - b) / d) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h: wrapHue(h), s: s * 100, l: l * 100 };
  }

  /* WCAG 2.x: относительная яркость и коэффициент контраста */
  function luminance([r, g, b]) {
    const lin = [r, g, b].map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  }

  function contrastRatio(rgb1, rgb2) {
    const l1 = luminance(rgb1);
    const l2 = luminance(rgb2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  /* Выбирает чёрный или белый — тот, у которого контраст выше */
  function readableOn(rgb) {
    const white = contrastRatio(rgb, [255, 255, 255]);
    const black = contrastRatio(rgb, [0, 0, 0]);
    return white >= black
      ? { color: '#FFFFFF', ratio: white, label: 'белый' }
      : { color: '#000000', ratio: black, label: 'чёрный' };
  }

  /* ---------- Название оттенка ---------- */

  const HUE_NAMES = [
    [15, 'Красный'], [40, 'Оранжевый'], [65, 'Жёлтый'], [95, 'Лаймовый'],
    [150, 'Зелёный'], [175, 'Изумрудный'], [200, 'Бирюзовый'], [225, 'Голубой'],
    [255, 'Синий'], [280, 'Индиго'], [315, 'Фиолетовый'], [345, 'Пурпурный'],
    [361, 'Красный'],
  ];

  function describeColor(hex) {
    const { h, s, l } = rgbToHsl(hexToRgb(hex));
    if (l < 8) return 'Почти чёрный';
    if (l > 94) return 'Почти белый';
    if (s < 9) return l < 35 ? 'Тёмно-серый' : l > 70 ? 'Светло-серый' : 'Серый';
    const base = HUE_NAMES.find(([limit]) => h < limit)[1];
    const tone = l < 28 ? 'Тёмный' : l > 74 ? 'Светлый' : s > 78 ? 'Насыщенный' : s < 35 ? 'Приглушённый' : '';
    if (!tone) return base;
    return tone + ' ' + base.toLowerCase();
  }

  /* ---------- Гармонии ---------- */

  /* Каждая гармония возвращает 5 цветов, отсортированных по светлоте/позиции */
  const HARMONIES = {
    mono() {
      const h = rand(0, 360);
      const s = rand(35, 80);
      const lights = [14, 32, 52, 72, 90].map((l) => l + rand(-4, 4));
      return lights.map((l, i) => ({ h: h + rand(-4, 4), s: clamp(s - i * 3 + rand(-6, 6), 15, 95), l }));
    },

    contrast() {
      const base = rand(0, 360);
      const comp = base + 180;
      const split = rand(20, 35);
      return [
        { h: base, s: rand(60, 90), l: rand(38, 52) },
        { h: base + rand(-12, 12), s: rand(30, 55), l: rand(12, 22) },
        { h: comp, s: rand(60, 90), l: rand(48, 62) },
        { h: comp + split, s: rand(55, 85), l: rand(68, 82) },
        { h: base + 180 + rand(-8, 8), s: rand(10, 25), l: rand(92, 96) },
      ];
    },

    analogous() {
      const base = rand(0, 360);
      const step = rand(14, 28);
      return [-2, -1, 0, 1, 2].map((n, i) => ({
        h: base + n * step,
        s: rand(55, 88),
        l: [28, 42, 54, 66, 78][i] + rand(-5, 5),
      }));
    },

    random() {
      return Array.from({ length: 5 }, () => ({ h: rand(0, 360), s: rand(40, 90), l: rand(22, 82) }));
    },
  };

  function hslToHex({ h, s, l }) {
    return rgbToHex(hslToRgb(wrapHue(h), clamp(s, 0, 100), clamp(l, 0, 100)));
  }

  /* ---------- Шрифтовые пары ---------- */

  const FONT_PAIRS = [
    { id: 'grotesk', heading: 'Space Grotesk', body: 'Inter', weight: 700, fallback: 'sans-serif' },
    { id: 'editorial', heading: 'Playfair Display', body: 'Inter', weight: 700, fallback: 'serif' },
    { id: 'bold', heading: 'Montserrat', body: 'Roboto', weight: 800, fallback: 'sans-serif' },
    { id: 'condensed', heading: 'Oswald', body: 'Roboto', weight: 600, fallback: 'sans-serif' },
    { id: 'tech', heading: 'JetBrains Mono', body: 'Inter', weight: 700, fallback: 'monospace' },
    { id: 'classic', heading: 'Playfair Display', body: 'Montserrat', weight: 600, fallback: 'serif' },
  ];

  /* ---------- Состояние ---------- */

  const COUNT = 5;
  const state = {
    colors: [],
    locked: new Array(COUNT).fill(false),
    fontIndex: 0,
  };

  /* ---------- DOM ---------- */

  const $ = (id) => document.getElementById(id);
  const els = {
    palette: $('palette'),
    template: $('swatchTemplate'),
    generate: $('generateBtn'),
    harmony: $('harmonySelect'),
    exportBtn: $('exportBtn'),
    dialog: $('exportDialog'),
    cssOutput: $('cssOutput'),
    copyCss: $('copyCssBtn'),
    closeDialog: [$('closeDialogBtn'), $('dialogCloseBtn')],
    preview: $('preview'),
    fontTiles: $('fontTiles'),
    statSurface: $('statSurface'),
    statAccent: $('statAccent'),
    toast: $('toast'),
    toastMsg: $('toastMsg'),
    toastDetail: $('toastDetail'),
  };

  let swatchEls = [];
  let toastTimer = 0;

  /* ---------- Генерация ---------- */

  function wcagGrade(ratio) {
    if (ratio >= 7) return 'AAA';
    if (ratio >= 4.5) return 'AA';
    if (ratio >= 3) return 'AA Large';
    return 'Низкий';
  }

  function generatePalette() {
    const harmony = els.harmony.value;
    const fresh = HARMONIES[harmony]().map(hslToHex);
    const changed = [];
    state.colors = Array.from({ length: COUNT }, (_, i) => {
      if (state.locked[i] && state.colors[i]) return state.colors[i];
      changed.push(i);
      return fresh[i];
    });
    return changed;
  }

  /* ---------- Отрисовка колонок ---------- */

  function buildSwatches() {
    const frag = document.createDocumentFragment();
    swatchEls = Array.from({ length: COUNT }, (_, i) => {
      const node = els.template.content.firstElementChild.cloneNode(true);
      node.style.setProperty('--i', i);
      node.dataset.index = i;
      frag.appendChild(node);
      return node;
    });
    els.palette.replaceChildren(frag);
  }

  function renderSwatches(changedIndexes) {
    swatchEls.forEach((node, i) => {
      const hex = state.colors[i];
      const rgb = hexToRgb(hex);
      const text = readableOn(rgb);

      node.style.setProperty('--sw-bg', hex);
      node.style.setProperty('--sw-fg', text.color);
      node.querySelector('.swatch__hex').textContent = hex;
      node.querySelector('.swatch__name').textContent = describeColor(hex);
      node.querySelector('.swatch__contrast').textContent =
        `${text.label} текст · ${text.ratio.toFixed(1)}:1 ${wcagGrade(text.ratio)}`;

      const lockBtn = node.querySelector('[data-action="lock"]');
      lockBtn.setAttribute('aria-pressed', String(state.locked[i]));
      lockBtn.setAttribute('aria-label', state.locked[i] ? 'Открепить цвет ' + hex : 'Закрепить цвет ' + hex);
      node.querySelector('[data-action="copy"]').setAttribute('aria-label', 'Копировать HEX ' + hex);

      if (changedIndexes && changedIndexes.includes(i)) {
        node.classList.remove('is-changing');
        void node.offsetWidth; // перезапуск анимации
        node.classList.add('is-changing');
      }
    });
  }

  /* ---------- Роли цветов и превью ---------- */

  function assignRoles(colors) {
    const items = colors
      .map((hex) => {
        const rgb = hexToRgb(hex);
        return { hex, rgb, lum: luminance(rgb), sat: rgbToHsl(rgb).s };
      })
      .sort((a, b) => a.lum - b.lum);

    const bg = items[0];
    const surface = items[items.length - 1];
    const middle = items.slice(1, -1).sort((a, b) => b.sat - a.sat);
    const accent = middle[0];
    return { bg, surface, accent, sec1: middle[1], sec2: middle[2] };
  }

  function renderPreview() {
    const r = assignRoles(state.colors);
    const pv = els.preview.style;
    const bgText = readableOn(r.bg.rgb);
    const surfaceText = readableOn(r.surface.rgb);
    const accentText = readableOn(r.accent.rgb);
    const sec1Text = readableOn(r.sec1.rgb);

    pv.setProperty('--pv-bg', r.bg.hex);
    pv.setProperty('--pv-bg-text', bgText.color);
    pv.setProperty('--pv-surface', r.surface.hex);
    pv.setProperty('--pv-surface-text', surfaceText.color);
    pv.setProperty('--pv-accent', r.accent.hex);
    pv.setProperty('--pv-accent-text', accentText.color);
    pv.setProperty('--pv-sec-1', r.sec1.hex);
    pv.setProperty('--pv-sec-1-text', sec1Text.color);
    pv.setProperty('--pv-sec-2', r.sec2.hex);

    els.statSurface.textContent = surfaceText.ratio.toFixed(1) + ':1';
    els.statAccent.textContent = accentText.ratio.toFixed(1) + ':1';

    [['bg', r.bg], ['surface', r.surface], ['accent', r.accent]].forEach(([role, item]) => {
      document.querySelector(`[data-role-dot="${role}"]`).style.backgroundColor = item.hex;
      document.querySelector(`[data-role-hex="${role}"]`).textContent = item.hex;
    });

    return r;
  }

  /* ---------- Шрифты ---------- */

  function buildFontTiles() {
    const frag = document.createDocumentFragment();
    FONT_PAIRS.forEach((pair, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'font-tile';
      btn.dataset.index = i;
      btn.innerHTML = '<span class="font-tile__aa">Aa</span><span class="font-tile__name"></span>';
      const aa = btn.querySelector('.font-tile__aa');
      aa.style.fontFamily = `'${pair.heading}', ${pair.fallback}`;
      aa.style.fontWeight = pair.weight;
      btn.querySelector('.font-tile__name').textContent = `${pair.heading} + ${pair.body}`;
      frag.appendChild(btn);
    });
    els.fontTiles.replaceChildren(frag);
  }

  function renderFonts() {
    const pair = FONT_PAIRS[state.fontIndex];
    els.preview.style.setProperty('--pv-heading', `'${pair.heading}', ${pair.fallback}`);
    els.preview.style.setProperty('--pv-body', `'${pair.body}', sans-serif`);
    els.preview.style.setProperty('--pv-heading-weight', pair.weight);
    Array.from(els.fontTiles.children).forEach((btn, i) => {
      btn.setAttribute('aria-pressed', String(i === state.fontIndex));
    });
  }

  /* ---------- Экспорт CSS ---------- */

  function buildCss() {
    const r = assignRoles(state.colors);
    const pair = FONT_PAIRS[state.fontIndex];
    const palette = state.colors.map((hex, i) => `  --color-${i + 1}: ${hex};`).join('\n');
    return [
      ':root {',
      '  /* Палитра */',
      palette,
      '',
      '  /* Роли */',
      `  --color-bg: ${r.bg.hex};`,
      `  --color-surface: ${r.surface.hex};`,
      `  --color-accent: ${r.accent.hex};`,
      `  --color-on-bg: ${readableOn(r.bg.rgb).color};`,
      `  --color-on-surface: ${readableOn(r.surface.rgb).color};`,
      `  --color-on-accent: ${readableOn(r.accent.rgb).color};`,
      '',
      '  /* Типографика */',
      `  --font-heading: '${pair.heading}', ${pair.fallback};`,
      `  --font-body: '${pair.body}', sans-serif;`,
      '}',
    ].join('\n');
  }

  function openExport() {
    els.cssOutput.textContent = buildCss();
    if (typeof els.dialog.showModal === 'function') {
      els.dialog.showModal();
    } else {
      els.dialog.setAttribute('open', '');
    }
  }

  function closeExport() {
    if (typeof els.dialog.close === 'function') els.dialog.close();
    else els.dialog.removeAttribute('open');
  }

  /* ---------- Буфер обмена и уведомления ---------- */

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {
      /* переходим к запасному варианту */
    }
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
    (els.dialog.open ? els.dialog : document.body).appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (_) {
      ok = false;
    }
    area.remove();
    return ok;
  }

  function showToast(message, detail = '') {
    els.toastMsg.textContent = message;
    els.toastDetail.textContent = detail;
    els.toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('is-visible'), 1800);
  }

  async function copyWithToast(text, detail) {
    const ok = await copyText(text);
    if (ok) showToast('Скопировано!', detail);
    else showToast('Не удалось скопировать');
  }

  /* ---------- Действия ---------- */

  function refresh(changed) {
    renderSwatches(changed);
    renderPreview();
  }

  function regenerate() {
    refresh(generatePalette());
  }

  function toggleLock(index) {
    state.locked[index] = !state.locked[index];
    renderSwatches();
  }

  /* ---------- События ---------- */

  els.generate.addEventListener('click', regenerate);
  els.harmony.addEventListener('change', () => {
    regenerate();
    els.harmony.blur(); // чтобы Пробел снова запускал генерацию, а не открывал список
  });
  els.exportBtn.addEventListener('click', openExport);
  els.closeDialog.forEach((btn) => btn.addEventListener('click', closeExport));
  els.copyCss.addEventListener('click', () => copyWithToast(els.cssOutput.textContent, 'CSS'));

  /* Клик по фону диалога (за пределами контента) закрывает его */
  els.dialog.addEventListener('click', (e) => {
    if (e.target === els.dialog) closeExport();
  });

  els.palette.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const index = Number(btn.closest('.swatch').dataset.index);
    if (btn.dataset.action === 'copy') copyWithToast(state.colors[index], state.colors[index]);
    else toggleLock(index);
  });

  els.fontTiles.addEventListener('click', (e) => {
    const tile = e.target.closest('.font-tile');
    if (!tile) return;
    state.fontIndex = Number(tile.dataset.index);
    renderFonts();
  });

  /* Пробел — новая палитра (кроме случаев, когда фокус на интерактивном элементе) */
  document.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || e.repeat) return;
    if (els.dialog.open) return;
    // Интерактивные элементы сохраняют штатное поведение Пробела
    if (e.target.closest('button, select, input, textarea, a, [contenteditable]')) return;
    e.preventDefault();
    regenerate();
  });

  /* ---------- Инициализация ---------- */

  function init() {
    buildSwatches();
    buildFontTiles();
    renderFonts();
    refresh(generatePalette());
    // Включаем плавные переходы только после первой отрисовки
    requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('is-ready')));
  }

  init();
})();

