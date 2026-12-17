'use strict';
const Charts = (() => {
  let pending = [];
  const fmt = (x) =>
    Math.abs(x) >= 100000
      ? x.toExponential(2)
      : x.toLocaleString('en-US', { maximumFractionDigits: 4 });
  const axis = (x) =>
    Math.abs(x) >= 1e6
      ? (x / 1e6).toFixed(1) + 'M'
      : Math.abs(x) >= 10000
        ? (x / 1e3).toFixed(1) + 'k'
        : Number(x.toPrecision(5)).toString();
  const tip = document.querySelector('#tip');
  function show(e, html) {
    tip.innerHTML = html;
    tip.hidden = false;
    tip.style.left = Math.max(3, Math.min(e.clientX + 15, innerWidth - tip.offsetWidth - 8)) + 'px';
    tip.style.top =
      Math.max(
        4,
        Math.min(e.clientY - tip.offsetHeight - 12, innerHeight - tip.offsetHeight - 10),
      ) + 'px';
  }
  function hide() {
    tip.hidden = true;
  }
  function ticks(lo, hi, n) {
    const width = (hi - lo) / n,
      base = 10 ** Math.floor(Math.log10(width));
    const step = [1, 2, 2.5, 5, 10].find((x) => x * base >= width) * base || 10 * base;
    const vals = [];
    for (let i = Math.ceil(lo / step); i <= Math.floor(hi / step) && vals.length < 16; i++)
      vals.push(i * step);
    return vals;
  }
  const label = (x, y, t, anchor = 'middle', c = '#aaa') =>
    '<text x="' +
    x +
    '" y="' +
    y +
    '" text-anchor="' +
    anchor +
    '" font-size="11.5" fill="' +
    c +
    '">' +
    t +
    '</text>';
  const line = (x, y, u, v, col = '#303030', dash = '') =>
    '<line x1="' +
    x +
    '" x2="' +
    u +
    '" y1="' +
    y +
    '" y2="' +
    v +
    '" stroke="' +
    col +
    '" stroke-dasharray="' +
    dash +
    '"/>';
  function chart(series, opt = {}) {
    const id = pending.length;
    pending.push({ series, opt });
    return (
      '<div class="chart" id="plot' + id + '" role="img" aria-label="' + opt.x + ' chart"></div>'
    );
  }
  function replay({ automatic = false } = {}) {
    const plot = pending.find((item) => item.seek);
    if (!plot || (automatic && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches))
      return false;
    if (plot.frame != null) cancelAnimationFrame(plot.frame);
    plot.seek(0);
    let start;
    function advance(now) {
      start ??= now;
      const progress = Math.min(1, (now - start) / 3000);
      plot.seek(progress);
      plot.frame = progress < 1 ? requestAnimationFrame(advance) : null;
    }
    plot.frame = requestAnimationFrame(advance);
    return true;
  }
  function paint(plot, id) {
    const { series, opt } = plot;
    const box = document.getElementById('plot' + id);
    if (!box || !box.clientWidth) return;
    const W = Math.max(200, box.clientWidth),
      H = opt.height || Math.min(360, Math.max(224, Math.round((innerHeight * 0.28) / 8) * 8));
    const all = series.flatMap((s) => s.data).filter((a) => a.every(Number.isFinite));
    if (!all.length) {
      box.textContent = 'No points in this range.';
      return;
    }
    let xmin = Infinity,
      xmax = -Infinity,
      ymin = Infinity,
      ymax = -Infinity;
    for (const [x, y] of all) {
      xmin = Math.min(xmin, x);
      xmax = Math.max(xmax, x);
      ymin = Math.min(ymin, y);
      ymax = Math.max(ymax, y);
    }
    if (opt.zero) {
      ymin = Math.min(0, ymin);
      ymax = Math.max(0, ymax);
    }
    if (xmin === xmax) xmax = xmin + 1;
    const pad = (ymax - ymin || Math.max(0.01, Math.abs(ymax) * 0.15)) * 0.11;
    ymax += pad;
    ymin -= opt.bars ? 0 : pad;
    const yt = ticks(ymin, ymax, 5),
      xt = ticks(xmin, xmax, Math.max(2, W / 74));
    const L = Math.max(34, ...yt.map((v) => axis(v).length * 7.1 + 11)),
      T = opt.animate ? 22 : 16,
      R = W - 18,
      B = H - 30;
    const x = (a) => L + ((a - xmin) * (R - L)) / (xmax - xmin),
      y = (b) => B - ((b - ymin) * (B - T)) / (ymax - ymin);
    let html = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">';
    for (const v of yt)
      html +=
        line(L, y(v), R, y(v), v === 0 ? '#636363' : '#303030') +
        label(L - 9, y(v) + 4, axis(v), 'end');
    for (const v of xt)
      html +=
        line(x(v), T, x(v), B, '#272727', '3 4') +
        label(x(v), B + 21, axis(v), x(v) > R - 8 ? 'end' : 'middle');
    for (const [v, s, col] of opt.markers || [])
      if (v > xmin && v < xmax) {
        html +=
          line(x(v), T + 10, x(v), B, col, '4 5') +
          label(Math.max(L + 30, Math.min(R - 25, x(v))), T, s, 'middle', col);
      }
    // One clip advances every sample path to the same time, regardless of its length.
    let fixedLines = '';
    if (opt.animate)
      html +=
        `<defs><clipPath id="reveal${id}"><rect width="${W}" height="${H}"/></clipPath></defs>` +
        `<g class="sample-paths" clip-path="url(#reveal${id})">`;
    series.forEach((s, j) => {
      const points = s.data.filter((a) => a.every(Number.isFinite));
      if (!points.length) return;
      const pos = points.map(([u, v]) => [x(u).toFixed(2), y(v).toFixed(2)]);
      const d = 'M' + pos.map((a) => a.join(' ')).join('L');
      if (opt.bars) {
        const bw = (R - L) / (points.length - 1);
        for (const [a, b] of pos)
          html +=
            '<rect x="' +
            (a - bw * 0.42) +
            '" y="' +
            b +
            '" height="' +
            Math.max(0, B - b) +
            '" width="' +
            bw * 0.84 +
            '" fill="' +
            s.color +
            '" rx="1.5"/>';
        return;
      }
      if (s.fill) {
        const uid = 'area' + id + '-' + j,
          base = opt.zero ? y(0) : B;
        const grad = s.negativeColor
          ? '<stop stop-color="' +
            s.color +
            '" stop-opacity=".27"/><stop offset="' +
            (base - T) / (B - T) +
            '" stop-color="' +
            s.color +
            '" stop-opacity=".08"/><stop offset="' +
            (base - T) / (B - T) +
            '" stop-color="' +
            s.negativeColor +
            '" stop-opacity=".09"/><stop offset="1" stop-color="' +
            s.negativeColor +
            '" stop-opacity=".28"/>'
          : '<stop stop-color="' +
            s.color +
            '" stop-opacity=".26"/><stop offset="1" stop-color="' +
            s.color +
            '" stop-opacity=".01"/>';
        html +=
          '<defs><linearGradient id="' +
          uid +
          '" gradientUnits="userSpaceOnUse" x1="0" y1="' +
          T +
          '" x2="0" y2="' +
          B +
          '">' +
          grad +
          '</linearGradient></defs><path d="' +
          d +
          'L' +
          pos.at(-1)[0] +
          ' ' +
          base +
          'L' +
          pos[0][0] +
          ' ' +
          base +
          'Z" fill="url(#' +
          uid +
          ')"/>';
      }
      if (s.negativeColor)
        html +=
          '<defs><linearGradient id="sign' +
          id +
          '" gradientUnits="userSpaceOnUse" x1="0" y1="' +
          (y(0) - 0.5) +
          '" x2="0" y2="' +
          (y(0) + 0.5) +
          '"><stop stop-color="' +
          s.color +
          '"/><stop offset="1" stop-color="' +
          s.negativeColor +
          '"/></linearGradient></defs>';
      const stroke = s.negativeColor ? 'url(#sign' + id + ')' : s.color;
      const path =
        '<path d="' +
        d +
        '" stroke="' +
        stroke +
        '" stroke-width="' +
        (s.width || 2) +
        '" stroke-linejoin="round" stroke-linecap="round" opacity="' +
        (s.opacity || 1) +
        '" fill="none" ' +
        (s.dash === 'dot' ? 'stroke-dasharray="1 5"' : s.dash ? 'stroke-dasharray="6 5"' : '') +
        '/>';
      if (opt.animate && s.dash) fixedLines += path;
      else html += path;
      if (s.points || pos.length === 1)
        for (const [a, b] of pos)
          html +=
            '<circle cx="' +
            a +
            '" cy="' +
            b +
            '" r="3" fill="' +
            s.color +
            '" stroke="#191919" stroke-width="1.1"/>';
    });
    if (opt.animate)
      html +=
        `</g>${fixedLines}<g class="playhead" visibility="hidden" pointer-events="none" fill="#f5f5f5">` +
        `<g><line y1="${T}" y2="${B}" stroke="#f5f5f5" stroke-width="1.5"/>` +
        `<path d="M-4 ${T - 1}h8l-4 5z"/></g>` +
        `<text x="${R}" y="13" text-anchor="end" font-size="11.5"></text></g>`;
    box.innerHTML = html + '<g class="cross"></g></svg>';
    const cross = box.querySelector('.cross');
    if (opt.animate) {
      const clip = box.querySelector('clipPath rect');
      const head = box.querySelector('.playhead');
      const cursor = head.querySelector('g');
      const step = head.querySelector('text');
      plot.seek = (progress) => {
        plot.progress = progress;
        if (progress === 0) {
          cross.innerHTML = '';
          hide();
        }
        const edge = L + progress * (R - L);
        clip.setAttribute('width', progress === 1 ? W : edge);
        head.setAttribute('visibility', progress === 1 ? 'hidden' : 'visible');
        if (progress < 1) {
          cursor.setAttribute('transform', `translate(${edge} 0)`);
          step.textContent = `Step ${Math.floor(xmin + progress * (xmax - xmin))} / ${xmax}`;
        }
      };
      // A resize replaces the SVG. Continue at the current point in the same replay.
      plot.seek(plot.progress ?? 1);
    }
    box.onpointerleave = () => {
      cross.innerHTML = '';
      hide();
    };
    box.onpointermove = (e) => {
      if (plot.progress < 1) return;
      const mx = e.clientX - box.getBoundingClientRect().left;
      if (mx < L - 6 || mx > R + 7) {
        box.onpointerleave();
        return;
      }
      const value = xmin + ((mx - L) / (R - L)) * (xmax - xmin);
      const matched = series
        .filter((s) => s.data.length && !s.silent)
        .slice(0, 5)
        .map((s) => {
          const found =
            s.data.length === 2 && s.data[0][1] === s.data[1][1]
              ? [value, s.data[0][1]]
              : s.data.reduce((a, b) => (Math.abs(a[0] - value) < Math.abs(b[0] - value) ? a : b));
          const color = s.negativeColor && found[1] < 0 ? s.negativeColor : s.color;
          return { ...s, found, color };
        });
      if (!matched.length) return;
      const cur = matched[0].found[0];
      cross.innerHTML =
        line(x(cur), T, x(cur), B, '#bfbfbf', '3 4') +
        matched
          .map(
            (s) =>
              '<circle cx="' +
              x(s.found[0]) +
              '" cy="' +
              y(s.found[1]) +
              '" r="4" fill="' +
              s.color +
              '" stroke="#111"/>',
          )
          .join('');
      show(
        e,
        opt.x +
          ' <b>' +
          fmt(cur) +
          '</b>' +
          matched
            .map(
              (s) =>
                '<br><i class="dot" style="--ink:' +
                s.color +
                '"></i>' +
                s.name +
                ' <b>' +
                fmt(s.found[1]) +
                '</b>',
            )
            .join(''),
      );
    };
  }
  let timer;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => pending.forEach(paint), 100);
    hide();
  });
  window.addEventListener('scroll', hide, true);
  // Heatmap cells and mesh faces use the same low-to-high price scale.
  const stops = [
    [27, 52, 92],
    [39, 101, 163],
    [37, 164, 180],
    [104, 204, 165],
    [255, 199, 101],
  ];
  const shade = (f) => {
    const index = Math.max(0, Math.min(1, f)) * (stops.length - 1);
    const i = Math.min(Math.floor(index), stops.length - 2);
    const rgb = stops[i].map((v, j) => Math.round(v + (stops[i + 1][j] - v) * (index - i)));
    const [r, g, b] = rgb.map((v) => {
      const channel = v / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return { fill: 'rgb(' + rgb.join(',') + ')', text: luminance > 0.179 ? '#000' : '#fff' };
  };
  function surface(el, xx, yy, zz, angle = 0.57) {
    const arr = zz.flat().filter(Number.isFinite),
      lo = Math.min(...arr),
      hi = Math.max(...arr);
    function draw() {
      const co = Math.cos(angle),
        si = Math.sin(angle);
      function project(x, y, z) {
        return [375 + 196 * (co * x - si * y), 307 + 74 * (si * x + co * y) - 169 * z];
      }
      let polys = [],
        svg = '<svg viewBox="0 0 750 462" aria-label="Drag to rotate the price surface">';
      for (let t = -1; t < 1.001; t += 0.25) {
        svg += line(...project(-1, t, 0), ...project(1, t, 0), '#383838');
        svg += line(...project(t, -1, 0), ...project(t, 1, 0), '#383838');
      }
      const P = (i, j) =>
        project(
          (2 * i) / (xx.length - 1) - 1,
          (2 * j) / (yy.length - 1) - 1,
          (zz[j][i] - lo) / (hi - lo || 1),
        );
      for (let j = 0; j < yy.length - 1; j++)
        for (let i = 0; i < xx.length - 1; i++) {
          // Leave a gap wherever a tree could not be priced. Missing prices are not zero.
          if (![zz[j][i], zz[j][i + 1], zz[j + 1][i], zz[j + 1][i + 1]].every(Number.isFinite))
            continue;
          const points = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)];
          const f = (zz[j][i] - lo) / (hi - lo || 1);
          const { fill } = shade(f);
          polys.push([
            i * si + j * co,
            '<polygon data-idx="' +
              i +
              ',' +
              j +
              '" points="' +
              points.map((a) => a.join(',')).join(' ') +
              '" stroke="#101b2c" stroke-width=".85" fill="' +
              fill +
              '"/>',
          ]);
        }
      svg += polys
        .sort((a, b) => a[0] - b[0])
        .map((a) => a[1])
        .join('');
      const a = project(0, 1.22, 0),
        b = project(1.22, 0, 0);
      svg +=
        label(a[0], a[1] + 15, 'Spot', 'middle', '#d4d4d4') +
        label(b[0], b[1] + 15, 'Volatility', 'middle', '#d4d4d4');
      el.innerHTML = svg + '</svg>';
    }
    let start = null;
    el.onpointerdown = (e) => {
      start = [angle, e.clientX];
      el.setPointerCapture(e.pointerId);
    };
    el.onpointerup = el.onpointercancel = () => (start = null);
    el.onpointerleave = hide;
    el.onpointermove = (e) => {
      if (start) {
        angle = start[0] + (e.clientX - start[1]) * 0.012;
        draw();
        hide();
        return;
      }
      const idx = e.target.dataset.idx;
      if (!idx) {
        hide();
        return;
      }
      const [i, j] = idx.split(',').map(Number);
      show(
        e,
        'Spot <b>' +
          fmt(xx[i]) +
          '</b><br>Volatility <b>' +
          fmt(yy[j] * 100) +
          '%</b><br>Value <b>' +
          fmt(zz[j][i]) +
          '</b>',
      );
    };
    el.onkeydown = (e) => {
      if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        angle += e.key === 'ArrowLeft' ? -0.12 : 0.12;
        draw();
      }
    };
    draw();
  }
  return {
    shade,
    chart,
    replay,
    surface,
    clear() {
      for (const plot of pending) if (plot.frame != null) cancelAnimationFrame(plot.frame);
      pending = [];
      hide();
    },
    render() {
      pending.forEach(paint);
    },
  };
})();
