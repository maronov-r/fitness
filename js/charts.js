/* Minimal SVG bar chart used across the app.
   Single-series bars, rounded data-end, hairline grid, selective labels. */

const Charts = (() => {
  function niceCeil(v) {
    if (v <= 0) return 1;
    const exp = Math.floor(Math.log10(v));
    const base = Math.pow(10, exp);
    for (const m of [1, 2, 2.5, 5, 10]) {
      if (m * base >= v) return m * base;
    }
    return 10 * base;
  }

  const fmtCompact = (v) => {
    if (v >= 10000) return `${Math.round(v / 1000)}k`;
    if (v >= 1000) return `${(v / 1000).toFixed(1).replace(/\.0$/, "")}k`;
    if (v < 10 && !Number.isInteger(v)) return v.toFixed(1);
    return `${Math.round(v)}`;
  };

  /**
   * bars(el, opts)
   *   values: [{ label, value }]  — one bar per entry
   *   color:  CSS color for bars
   *   goal:   optional reference line
   *   fmt:    value formatter (default compact)
   *   emphasizeLast: bolder label on the final bar (default true)
   */
  function bars(el, opts) {
    const { values, color, goal, fmt = fmtCompact, emphasizeLast = true } = opts;
    const W = Math.max(el.clientWidth || 320, 240);
    const H = 150;
    const padL = 34, padR = 6, padT = 14, padB = 20;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const n = values.length;

    const dataMax = Math.max(...values.map((v) => v.value), goal || 0, 1);
    const yMax = niceCeil(dataMax);
    const y = (v) => padT + plotH - (v / yMax) * plotH;

    const slot = plotW / n;
    const bw = Math.min(24, slot * 0.58);

    let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;

    // gridlines + ticks (0, half, max)
    const ticks = [0, yMax / 2, yMax];
    for (const t of ticks) {
      const ty = y(t);
      s += `<line class="${t === 0 ? "axis-line" : "grid-line"}" x1="${padL}" y1="${ty}" x2="${W - padR}" y2="${ty}"/>`;
      if (t > 0) s += `<text class="tick-label" x="${padL - 5}" y="${ty + 3}" text-anchor="end">${fmtCompact(t)}</text>`;
    }

    // goal line
    if (goal && goal <= yMax) {
      const gy = y(goal);
      s += `<line class="goal-line" x1="${padL}" y1="${gy}" x2="${W - padR}" y2="${gy}"/>`;
      s += `<text class="goal-label" x="${W - padR}" y="${gy - 3}" text-anchor="end">goal</text>`;
    }

    // bars
    const maxIdx = values.reduce((mi, v, i) => (v.value > values[mi].value ? i : mi), 0);
    values.forEach((v, i) => {
      const cx = padL + slot * i + slot / 2;
      const bx = cx - bw / 2;
      const by = y(v.value);
      const bh = padT + plotH - by;
      if (v.value > 0) {
        const r = Math.min(4, bh);
        s += `<path d="M ${bx} ${padT + plotH} V ${by + r} Q ${bx} ${by} ${bx + r} ${by} H ${bx + bw - r} Q ${bx + bw} ${by} ${bx + bw} ${by + r} V ${padT + plotH} Z" fill="${color}">` +
             `<title>${v.label}: ${fmt(v.value)}</title></path>`;
      } else {
        s += `<rect x="${bx}" y="${padT + plotH - 1.5}" width="${bw}" height="1.5" rx="0.75" fill="${color}" opacity="0.35"/>`;
      }
      // selective direct labels: the max bar and the last bar
      const isLast = i === n - 1;
      if ((i === maxIdx && v.value > 0) || (isLast && emphasizeLast && v.value > 0 && i !== maxIdx)) {
        s += `<text class="bar-label" x="${cx}" y="${by - 4}" text-anchor="middle">${fmt(v.value)}</text>`;
      }
      s += `<text class="tick-label" x="${cx}" y="${H - 6}" text-anchor="middle">${v.label}</text>`;
    });

    s += `</svg>`;
    el.innerHTML = s;
  }

  return { bars, fmtCompact };
})();
