/* Interactive body map.
   Builds stylized SVG figures (male/female × front/back) from parameterized
   path templates. Side muscles are authored for one side and mirrored.
   Adjacent sub-regions (e.g. chest_upper/chest_lower) share a hand-picked
   seam curve so they tile without gaps; single-piece muscles (biceps, lats,
   quads...) get an internal "definition line" drawn in the muscle-line
   color so the rest-state figure reads as sculpted, not flat. */

const BodyMap = (() => {
  const CX = 110;               // centerline of the 220 × 460 viewBox
  const VB = "0 0 220 460";

  const DIMS = {
    male:   { sh: 53, deltR: 18, chest: 43, waist: 33, hip: 36, neck: 14,  headRx: 16.5, headRy: 19.5, armW: 13, foreW: 9.5, thighW: 22, calfW: 11.5 },
    female: { sh: 44, deltR: 14.5, chest: 36, waist: 26, hip: 39, neck: 11.5, headRx: 15, headRy: 19, armW: 11, foreW: 8, thighW: 22.5, calfW: 10 },
  };

  const r1 = (n) => Math.round(n * 10) / 10;
  const pt = (x, y) => `${r1(x)} ${r1(y)}`;

  /* Organic capsule between two points with end caps and a mid bulge. */
  function capsule(x1, y1, x2, y2, w1, w2, bulge = 0) {
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const px = -uy, py = ux;
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const wm = (w1 + w2) / 2 + bulge;
    return [
      `M ${pt(x1 + px * w1, y1 + py * w1)}`,
      `Q ${pt(mx + px * wm, my + py * wm)} ${pt(x2 + px * w2, y2 + py * w2)}`,
      `Q ${pt(x2 + ux * w2 * 1.2, y2 + uy * w2 * 1.2)} ${pt(x2 - px * w2, y2 - py * w2)}`,
      `Q ${pt(mx - px * wm, my - py * wm)} ${pt(x1 - px * w1, y1 - py * w1)}`,
      `Q ${pt(x1 - ux * w1 * 1.2, y1 - uy * w1 * 1.2)} ${pt(x1 + px * w1, y1 + py * w1)}`,
      "Z",
    ].join(" ");
  }

  /* A straight internal line from t0 to t1 along a capsule's axis, offset
     sideways by `off` (perpendicular units) — used as a separator/definition
     line inside single-piece limb muscles. */
  function axisLine(x1, y1, x2, y2, t0, t1, off) {
    const dx = x2 - x1, dy = y2 - y1;
    const ux = dx, uy = dy;
    const px = -uy / Math.hypot(dx, dy) || 0, py = ux / Math.hypot(dx, dy) || 0;
    const ax = x1 + dx * t0 + px * off, ay = y1 + dy * t0 + py * off;
    const bx = x1 + dx * t1 + px * off, by = y1 + dy * t1 + py * off;
    const mx = (ax + bx) / 2 + px * off * 0.4, my = (ay + by) / 2 + py * off * 0.4;
    return `M ${pt(ax, ay)} Q ${pt(mx, my)} ${pt(bx, by)}`;
  }

  /* Shared landmark points derived from the dims. */
  function landmarks(d) {
    const sx = CX + d.sh;                    // shoulder joint x
    return {
      S: [sx, 92],                           // shoulder joint
      E: [sx + 8, 166],                      // elbow
      W: [sx + 13, 233],                     // wrist
      H: [sx + 15, 255],                     // hand end
      thighX: CX + d.hip * 0.5,              // thigh axis at top
    };
  }

  /* ---------- silhouette (one per sex; same for front & back) ---------- */
  function silhouette(d) {
    const { S, E, W, H, thighX } = landmarks(d);
    const parts = [];
    // torso half — shorter neck, fuller chest/shoulders than v1
    parts.push([
      `M ${pt(CX, 56)}`,
      `L ${pt(CX + d.neck - 1, 58)}`,
      `L ${pt(CX + d.neck + 1, 68)}`,
      `C ${pt(CX + d.neck + 6, 76)} ${pt(CX + d.sh - 16, 78)} ${pt(CX + d.sh - 6, 83)}`,
      `C ${pt(CX + d.sh + 7, 85)} ${pt(CX + d.sh + d.deltR, 92)} ${pt(CX + d.sh + d.deltR - 1, 103)}`,
      `C ${pt(CX + d.sh + 4, 113)} ${pt(CX + d.chest + 3, 112)} ${pt(CX + d.chest, 122)}`,
      `C ${pt(CX + d.chest - 2, 146)} ${pt(CX + d.waist + 4, 158)} ${pt(CX + d.waist, 176)}`,
      `C ${pt(CX + d.waist, 188)} ${pt(CX + d.hip, 192)} ${pt(CX + d.hip, 204)}`,
      `C ${pt(CX + d.hip, 212)} ${pt(CX + 9, 214)} ${pt(CX + 2, 220)}`,
      `L ${pt(CX, 220)} Z`,
    ].join(" "));
    // limbs — thicker throughout
    parts.push(capsule(S[0], S[1], E[0], E[1], d.armW, d.armW * 0.72, 1.5));         // upper arm
    parts.push(capsule(E[0], E[1], W[0], W[1], d.foreW, d.foreW * 0.62, 1.3));       // forearm
    parts.push(capsule(W[0], W[1], H[0], H[1], d.foreW * 0.62, d.foreW * 0.78, 0.5)); // hand
    parts.push(capsule(thighX, 210, CX + 16, 304, d.thighW, 10.5, 0));               // thigh
    parts.push(capsule(CX + 15.5, 306, CX + 14, 408, d.calfW, 5.2, 2.2));            // lower leg
    parts.push(capsule(CX + 14, 410, CX + 21, 427, 5, 7.8, 0));                      // foot
    return parts;
  }

  /* ================= FRONT ================= */
  function musclesFront(d, sex) {
    const S = landmarks(d).S, E = landmarks(d).E, W = landmarks(d).W;
    const s0 = S[0];
    const mirrored = {};
    const center = {};

    // traps — small wedge at the neck/shoulder junction
    mirrored.traps = {
      d: [
        `M ${pt(CX + 6, 68)}`,
        `Q ${pt(CX + d.sh * 0.55, 71)} ${pt(CX + d.sh - 9, 82)}`,
        `L ${pt(CX + d.sh - 15, 87)}`,
        `Q ${pt(CX + 12, 78)} ${pt(CX + 6, 72)}`,
        "Z",
      ].join(" "),
    };

    // deltoid cap split into front (medial) / side (lateral) wedges
    const dTop = [s0 - 12, 84], dSeamTop = [s0 - 3, 81], dOut = [s0 + d.deltR + 1, 98],
          dBot = [s0 + 1, 113], dSeamBot = [s0 - 2, 110];
    mirrored.delts_front = {
      d: [
        `M ${pt(...dTop)}`,
        `Q ${pt(s0 - 5, 79)} ${pt(...dSeamTop)}`,
        `Q ${pt(s0 - 4, 96)} ${pt(...dSeamBot)}`,
        `Q ${pt(s0 - 9, 102)} ${pt(...dBot)}`,
        `Q ${pt(s0 - 11, 99)} ${pt(...dTop)}`,
        "Z",
      ].join(" "),
    };
    mirrored.delts_side = {
      d: [
        `M ${pt(...dSeamTop)}`,
        `Q ${pt(s0 + 6, 78)} ${pt(...dOut)}`,
        `Q ${pt(s0 + d.deltR + 3, 106)} ${pt(...dBot)}`,
        `Q ${pt(s0 + 3, 113)} ${pt(...dSeamBot)}`,
        `Q ${pt(s0 - 3, 95)} ${pt(...dSeamTop)}`,
        "Z",
      ].join(" "),
      lines: `M ${pt(s0 + 5, 88)} Q ${pt(s0 + d.deltR - 3, 92)} ${pt(s0 + d.deltR - 5, 102)}`,
    };

    // chest split upper / lower — seam reused verbatim on both sides
    const seamOut = [CX + d.chest - 3, 108], seamIn = [CX + 9, 110], seamCtl = [CX + 20, 104];
    mirrored.chest_upper = {
      d: [
        `M ${pt(CX + 3, 86)}`,
        `L ${pt(CX + d.sh - 11, 85)}`,
        `C ${pt(CX + d.chest - 3, 92)} ${pt(CX + d.chest - 1, 100)} ${pt(...seamOut)}`,
        `Q ${pt(...seamCtl)} ${pt(...seamIn)}`,
        `C ${pt(CX + 5, 98)} ${pt(CX + 3, 92)} ${pt(CX + 3, 86)}`,
        "Z",
      ].join(" "),
    };
    mirrored.chest_lower = {
      d: [
        `M ${pt(...seamIn)}`,
        `Q ${pt(...seamCtl)} ${pt(...seamOut)}`,
        `C ${pt(CX + d.chest - 6, 120)} ${pt(CX + d.chest - 11, 132)} ${pt(CX + d.chest - 18, 140)}`,
        `C ${pt(CX + 17, 145)} ${pt(CX + 6, 138)} ${pt(CX + 2, 122)}`,
        `C ${pt(CX + 3, 116)} ${pt(CX + 5, 112)} ${pt(...seamIn)}`,
        "Z",
      ].join(" "),
      lines: `M ${pt(CX + d.chest - 20, 132)} Q ${pt(CX + 10, 128)} ${pt(CX + 3, 118)}`,
    };

    // serratus — 3 interdigitating fingers along the ribcage, cascading
    // down toward the obliques (they overlap slightly, same as real anatomy)
    const c = CX + d.chest;
    mirrored.serratus = {
      d: [
        `M ${pt(c - 21, 133)} L ${pt(c - 13, 137)} L ${pt(c - 17, 147)} L ${pt(c - 25, 143)} Z`,
        `M ${pt(c - 25, 142)} L ${pt(c - 17, 146)} L ${pt(c - 21, 156)} L ${pt(c - 29, 152)} Z`,
        `M ${pt(c - 29, 151)} L ${pt(c - 21, 155)} L ${pt(c - 25, 165)} L ${pt(c - 33, 161)} Z`,
      ].join(" "),
    };

    mirrored.biceps = {
      d: capsule(S[0] - 1, 110, E[0] - 1, 160, d.armW * 0.56, d.armW * 0.44, 2.6),
      lines: axisLine(S[0] - 1, 112, E[0] - 1, 158, 0.12, 0.85, -2),
    };
    mirrored.forearms = {
      d: capsule(E[0] + 1, 170, W[0], 231, d.foreW * 0.82, d.foreW * 0.5, 1.2),
    };

    mirrored.obliques = {
      d: [
        `M ${pt(CX + 16, 140)}`,
        `L ${pt(CX + d.chest - 18, 137)}`,
        `C ${pt(CX + d.chest - 12, 152)} ${pt(CX + d.waist + 3, 162)} ${pt(CX + d.waist, 176)}`,
        `C ${pt(CX + d.hip - 2, 186)} ${pt(CX + d.hip - 2, 194)} ${pt(CX + d.hip - 4, 201)}`,
        `L ${pt(CX + 15, 197)}`,
        `C ${pt(CX + 17, 178)} ${pt(CX + 17, 158)} ${pt(CX + 16, 140)}`,
        "Z",
      ].join(" "),
    };

    mirrored.quads = {
      d: capsule(landmarks(d).thighX, 216, CX + 16.5, 300, d.thighW * 0.94, 9.5, 2),
      lines: [
        axisLine(landmarks(d).thighX - 3, 220, CX + 11, 297, 0.08, 0.92, -6),
        axisLine(landmarks(d).thighX + 3, 218, CX + 20, 298, 0.08, 0.92, 5.5),
      ].join(" "),
    };
    mirrored.calves = {
      d: capsule(CX + 15.5, 318, CX + 13.5, 402, d.calfW * 0.72, 4.4, 1.6),
    };

    // center pieces (single shape, not mirrored)
    center.abs_upper = {
      d: [
        `M ${pt(CX - 14, 137)}`,
        `Q ${pt(CX, 133)} ${pt(CX + 14, 137)}`,
        `C ${pt(CX + 15.5, 150)} ${pt(CX + 15, 161)} ${pt(CX + 13.5, 170)}`,
        `Q ${pt(CX, 174)} ${pt(CX - 13.5, 170)}`,
        `C ${pt(CX - 15, 161)} ${pt(CX - 15.5, 150)} ${pt(CX - 14, 137)}`,
        "Z",
      ].join(" "),
      lines: [
        `M ${pt(CX, 136)} L ${pt(CX, 172)}`,
        `M ${pt(CX - 13, 150)} Q ${pt(CX, 147)} ${pt(CX + 13, 150)}`,
        `M ${pt(CX - 13.5, 162)} Q ${pt(CX, 159)} ${pt(CX + 13.5, 162)}`,
      ].join(" "),
    };
    center.abs_lower = {
      d: [
        `M ${pt(CX - 13.5, 170)}`,
        `Q ${pt(CX, 174)} ${pt(CX + 13.5, 170)}`,
        `C ${pt(CX + 13, 184)} ${pt(CX + 11, 195)} ${pt(CX + 7, 203)}`,
        `Q ${pt(CX, 209)} ${pt(CX - 7, 203)}`,
        `C ${pt(CX - 11, 195)} ${pt(CX - 13, 184)} ${pt(CX - 13.5, 170)}`,
        "Z",
      ].join(" "),
      lines: `M ${pt(CX, 172)} L ${pt(CX, 203)} M ${pt(CX - 10, 186)} Q ${pt(CX, 183)} ${pt(CX + 10, 186)}`,
    };

    return { mirrored, center };
  }

  /* ================= BACK ================= */
  function musclesBack(d) {
    const S = landmarks(d).S, E = landmarks(d).E, W = landmarks(d).W;
    const s0 = S[0];
    const mirrored = {};
    const center = {};

    mirrored.traps = {
      d: [
        `M ${pt(CX + 1, 58)}`,
        `L ${pt(CX + d.neck + 2, 63)}`,
        `Q ${pt(CX + d.sh - 8, 78)} ${pt(CX + d.sh - 10, 88)}`,
        `Q ${pt(CX + 19, 104)} ${pt(CX + 5, 136)}`,
        `L ${pt(CX + 1, 136)}`,
        "Z",
      ].join(" "),
      lines: `M ${pt(CX + 4, 66)} Q ${pt(CX + 16, 92)} ${pt(CX + 6, 132)}`,
    };

    mirrored.delts_rear = {
      d: [
        `M ${pt(s0 - 11, 85)}`,
        `Q ${pt(s0 + 4, 80)} ${pt(s0 + d.deltR, 96)}`,
        `Q ${pt(s0 + d.deltR + 3, 109)} ${pt(s0 + 2, 114)}`,
        `Q ${pt(s0 - 9, 103)} ${pt(s0 - 11, 85)}`,
        "Z",
      ].join(" "),
      lines: `M ${pt(s0 - 4, 90)} Q ${pt(s0 + 3, 98)} ${pt(s0, 108)}`,
    };

    mirrored.rhomboids = {
      d: [
        `M ${pt(CX + 4, 96)}`,
        `L ${pt(CX + 16, 104)}`,
        `L ${pt(CX + 13, 130)}`,
        `L ${pt(CX + 3, 132)}`,
        "Z",
      ].join(" "),
    };

    mirrored.lats = {
      d: [
        `M ${pt(CX + 8, 116)}`,
        `L ${pt(CX + d.chest - 2, 118)}`,
        `C ${pt(CX + d.chest - 3, 136)} ${pt(CX + 24, 154)} ${pt(CX + 9, 172)}`,
        `L ${pt(CX + 4, 174)}`,
        `Q ${pt(CX + 3, 144)} ${pt(CX + 8, 116)}`,
        "Z",
      ].join(" "),
      lines: [
        `M ${pt(CX + 12, 124)} Q ${pt(CX + 20, 142)} ${pt(CX + 10, 160)}`,
        `M ${pt(CX + 8, 130)} Q ${pt(CX + 14, 145)} ${pt(CX + 7, 162)}`,
      ].join(" "),
    };

    mirrored.triceps = {
      d: capsule(S[0], 108, E[0] - 1, 163, d.armW * 0.5, d.armW * 0.4, 2),
      lines: axisLine(S[0], 112, E[0] - 1, 160, 0.15, 0.85, 0),
    };
    mirrored.forearms = {
      d: capsule(E[0] + 1, 170, W[0], 231, d.foreW * 0.82, d.foreW * 0.5, 1.2),
    };

    mirrored.lower_back = {
      d: [
        `M ${pt(CX + 2, 158)}`,
        `L ${pt(CX + 12, 164)}`,
        `Q ${pt(CX + 13, 184)} ${pt(CX + 8, 202)}`,
        `L ${pt(CX + 2, 204)}`,
        "Z",
      ].join(" "),
    };

    mirrored.glutes_med = {
      d: [
        `M ${pt(CX + 3, 203)}`,
        `C ${pt(CX + d.hip - 8, 198)} ${pt(CX + d.hip - 1, 206)} ${pt(CX + d.hip - 1, 214)}`,
        `Q ${pt(CX + d.hip - 11, 210)} ${pt(CX + 4, 211)}`,
        `C ${pt(CX + 3, 208)} ${pt(CX + 3, 206)} ${pt(CX + 3, 203)}`,
        "Z",
      ].join(" "),
    };
    mirrored.glutes_max = {
      d: [
        `M ${pt(CX + 4, 211)}`,
        `Q ${pt(CX + d.hip - 11, 210)} ${pt(CX + d.hip - 1, 214)}`,
        `C ${pt(CX + d.hip, 230)} ${pt(CX + 16, 247)} ${pt(CX + 6, 244)}`,
        `C ${pt(CX + 2, 233)} ${pt(CX + 1, 221)} ${pt(CX + 4, 211)}`,
        "Z",
      ].join(" "),
      lines: `M ${pt(CX + 9, 216)} Q ${pt(CX + d.hip - 9, 228)} ${pt(CX + 8, 238)}`,
    };

    mirrored.hamstrings = {
      d: capsule(CX + 17, 256, CX + 15, 302, 13.5, 9.5, 1.5),
      lines: [
        axisLine(CX + 13, 258, CX + 10, 300, 0.1, 0.9, -3.5),
        axisLine(CX + 21, 258, CX + 19, 300, 0.1, 0.9, 3.5),
      ].join(" "),
    };
    mirrored.calves = {
      d: capsule(CX + 15, 318, CX + 13, 400, d.calfW, 4.2, 3.2),
      lines: axisLine(CX + 15, 322, CX + 13, 380, 0.1, 0.75, 0),
    };

    return { mirrored, center };
  }

  const MIRROR = `transform="translate(${CX * 2},0) scale(-1,1)"`;

  // draw order per view (later paints on top)
  const ORDER = {
    front: ["obliques", "traps", "delts_front", "delts_side", "chest_upper", "chest_lower",
            "serratus", "biceps", "forearms", "abs_upper", "abs_lower", "quads", "calves"],
    back:  ["lats", "traps", "rhomboids", "delts_rear", "triceps", "forearms", "lower_back",
            "hamstrings", "glutes_med", "glutes_max", "calves"],
  };

  function renderGroup(id, entry) {
    let out = `<g class="muscle" data-m="${id}" tabindex="0" role="button" aria-label="${MUSCLES[id].name}">`;
    out += `<path d="${entry.d}"/><path d="${entry.d}" ${MIRROR}/>`;
    if (entry.lines) {
      out += `<path class="m-lines" d="${entry.lines}"/><path class="m-lines" d="${entry.lines}" ${MIRROR}/>`;
    }
    out += `</g>`;
    return out;
  }

  function renderCenter(id, entry) {
    let out = `<g class="muscle" data-m="${id}" tabindex="0" role="button" aria-label="${MUSCLES[id].name}">`;
    out += `<path d="${entry.d}"/>`;
    if (entry.lines) out += `<path class="m-lines" d="${entry.lines}"/>`;
    out += `</g>`;
    return out;
  }

  function build(sex, view) {
    const d = DIMS[sex] || DIMS.male;
    const { mirrored, center } = view === "back" ? musclesBack(d) : musclesFront(d, sex);
    const sil = silhouette(d);

    let out = `<svg viewBox="${VB}" xmlns="http://www.w3.org/2000/svg" class="bodysvg" role="img" aria-label="Body muscle map (${sex}, ${view})">`;

    out += `<g class="sil">`;
    out += `<ellipse cx="${CX}" cy="38" rx="${d.headRx}" ry="${d.headRy}"/>`;
    for (const p of sil) out += `<path d="${p}"/><path d="${p}" ${MIRROR}/>`;
    out += `</g>`;

    for (const id of ORDER[view]) {
      if (mirrored[id]) out += renderGroup(id, mirrored[id]);
      else if (center[id]) out += renderCenter(id, center[id]);
    }
    out += `</svg>`;
    return out;
  }

  return { build };
})();
