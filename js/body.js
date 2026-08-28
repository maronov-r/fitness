/* Interactive body map.
   Builds stylized SVG figures (male/female × front/back) from parameterized
   path templates. Side muscles are authored for one side and mirrored. */

const BodyMap = (() => {
  const CX = 110;               // centerline of the 220 × 445 viewBox
  const VB = "0 0 220 445";

  const DIMS = {
    male:   { sh: 45, deltR: 13,   chest: 36, waist: 26, hip: 31, neck: 10,  headRx: 16,   headRy: 19.5 },
    female: { sh: 38, deltR: 11,   chest: 31, waist: 19, hip: 35, neck: 8.5, headRx: 14.5, headRy: 19 },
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

  /* Shared landmark points derived from the dims. */
  function landmarks(d) {
    const sx = CX + d.sh;                    // shoulder joint x
    return {
      S: [sx, 90],                           // shoulder joint
      E: [sx + 7, 163],                      // elbow
      W: [sx + 12, 230],                     // wrist
      H: [sx + 14, 252],                     // hand end
      thighX: CX + d.hip * 0.55,             // thigh axis at top
    };
  }

  /* ---------- silhouette (one per sex; same for front & back) ---------- */
  function silhouette(d) {
    const { S, E, W, H, thighX } = landmarks(d);
    const parts = [];
    // torso half
    parts.push([
      `M ${pt(CX, 50)}`,
      `L ${pt(CX + d.neck - 1.5, 52)}`,
      `L ${pt(CX + d.neck, 64)}`,
      `C ${pt(CX + d.neck + 4, 72)} ${pt(CX + d.sh - 14, 74)} ${pt(CX + d.sh - 5, 79)}`,
      `C ${pt(CX + d.sh + 6, 81)} ${pt(CX + d.sh + d.deltR, 87)} ${pt(CX + d.sh + d.deltR - 1, 97)}`,
      `C ${pt(CX + d.sh + 3, 107)} ${pt(CX + d.chest + 2, 107)} ${pt(CX + d.chest, 116)}`,
      `C ${pt(CX + d.chest - 2, 140)} ${pt(CX + d.waist, 152)} ${pt(CX + d.waist, 170)}`,
      `C ${pt(CX + d.waist, 182)} ${pt(CX + d.hip, 188)} ${pt(CX + d.hip, 200)}`,
      `C ${pt(CX + d.hip, 208)} ${pt(CX + 8, 210)} ${pt(CX + 2, 216)}`,
      `L ${pt(CX, 216)} Z`,
    ].join(" "));
    // limbs
    parts.push(capsule(S[0], S[1], E[0], E[1], 10, 7, 1));            // upper arm
    parts.push(capsule(E[0], E[1], W[0], W[1], 7, 4.5, 1));           // forearm
    parts.push(capsule(W[0], W[1], H[0], H[1], 4.5, 5.5, 0.5));       // hand
    parts.push(capsule(thighX, 206, CX + 15, 300, d.hip * 0.58, 10.5, 0)); // thigh
    parts.push(capsule(CX + 14.5, 302, CX + 13.5, 404, 9.5, 5, 1));   // lower leg
    parts.push(capsule(CX + 13.5, 406, CX + 20, 423, 4.5, 7.5, 0));   // foot
    return parts;
  }

  /* ---------- muscles: front ---------- */
  function musclesFront(d, sex) {
    const { S, E, W } = landmarks(d);
    const m = {};

    m.traps = [
      `M ${pt(CX + 7, 62)}`,
      `Q ${pt(CX + d.sh * 0.55, 65)} ${pt(CX + d.sh - 8, 77)}`,
      `L ${pt(CX + d.sh - 13, 82)}`,
      `Q ${pt(CX + 13, 72)} ${pt(CX + 7, 67)}`,
      "Z",
    ].join(" ");

    m.delts = deltoid(d, S);

    m.chest = sex === "female"
      ? [
          `M ${pt(CX + 2, 86)}`,
          `L ${pt(CX + d.sh - 9, 85)}`,
          `C ${pt(CX + d.chest + 1, 93)} ${pt(CX + d.chest + 1, 104)} ${pt(CX + d.chest - 3, 114)}`,
          `C ${pt(CX + d.chest - 8, 130)} ${pt(CX + 14, 134)} ${pt(CX + 3, 129)}`,
          "Z",
        ].join(" ")
      : [
          `M ${pt(CX + 2, 86)}`,
          `L ${pt(CX + d.sh - 10, 85)}`,
          `C ${pt(CX + d.chest + 1, 92)} ${pt(CX + d.chest, 100)} ${pt(CX + d.chest - 2, 108)}`,
          `C ${pt(CX + d.chest - 6, 122)} ${pt(CX + 16, 128)} ${pt(CX + 3, 124)}`,
          "Z",
        ].join(" ");

    m.biceps = capsule(S[0] - 1, 104, E[0] - 1, 158, 6.5, 5, 2.5);
    m.forearms = capsule(E[0] + 1, 167, W[0], 228, 5.8, 3.6, 1.2);

    m.obliques = [
      `M ${pt(CX + 15, 134)}`,
      `L ${pt(CX + d.chest - 6, 127)}`,
      `C ${pt(CX + d.chest - 4, 144)} ${pt(CX + d.waist + 1, 156)} ${pt(CX + d.waist, 170)}`,
      `C ${pt(CX + d.hip - 2, 182)} ${pt(CX + d.hip - 2, 190)} ${pt(CX + d.hip - 4, 197)}`,
      `L ${pt(CX + 14, 193)}`,
      `C ${pt(CX + 16, 172)} ${pt(CX + 16, 152)} ${pt(CX + 15, 134)}`,
      "Z",
    ].join(" ");

    m.quads = capsule(landmarks(d).thighX, 212, CX + 15.5, 298, d.hip * 0.52, 9.5, 2);
    m.calves = capsule(CX + 15, 312, CX + 13, 398, 7.8, 4.2, 2);

    // center pieces (not mirrored)
    const center = {
      abs: {
        d: [
          `M ${pt(CX - 13, 131)}`,
          `Q ${pt(CX, 128)} ${pt(CX + 13, 131)}`,
          `C ${pt(CX + 15, 150)} ${pt(CX + 14, 170)} ${pt(CX + 12, 192)}`,
          `Q ${pt(CX, 205)} ${pt(CX - 12, 192)}`,
          `C ${pt(CX - 14, 170)} ${pt(CX - 15, 150)} ${pt(CX - 13, 131)}`,
          "Z",
        ].join(" "),
        lines: [
          `M ${pt(CX, 130)} L ${pt(CX, 199)}`,
          `M ${pt(CX - 12.5, 146)} Q ${pt(CX, 143)} ${pt(CX + 12.5, 146)}`,
          `M ${pt(CX - 12.5, 162)} Q ${pt(CX, 159)} ${pt(CX + 12.5, 162)}`,
          `M ${pt(CX - 12, 178)} Q ${pt(CX, 175)} ${pt(CX + 12, 178)}`,
        ].join(" "),
      },
    };
    return { mirrored: m, center };
  }

  /* ---------- muscles: back ---------- */
  function musclesBack(d) {
    const { S, E, W } = landmarks(d);
    const m = {};

    m.lats = [
      `M ${pt(CX + 5, 104)}`,
      `L ${pt(CX + d.chest - 1, 106)}`,
      `C ${pt(CX + d.chest - 1, 122)} ${pt(CX + 22, 140)} ${pt(CX + 8, 162)}`,
      `L ${pt(CX + 4, 166)}`,
      "Z",
    ].join(" ");

    m.traps = [
      `M ${pt(CX + 1, 54)}`,
      `L ${pt(CX + d.neck + 1, 58)}`,
      `Q ${pt(CX + d.sh - 6, 72)} ${pt(CX + d.sh - 8, 82)}`,
      `Q ${pt(CX + 17, 96)} ${pt(CX + 4, 128)}`,
      `L ${pt(CX + 1, 128)}`,
      "Z",
    ].join(" ");

    m.delts = deltoid(d, S);
    m.triceps = capsule(S[0], 104, E[0] - 1, 160, 6.3, 4.5, 2);
    m.forearms = capsule(E[0] + 1, 167, W[0], 228, 5.8, 3.6, 1.2);

    m.lower_back = [
      `M ${pt(CX + 2, 150)}`,
      `L ${pt(CX + 11, 155)}`,
      `Q ${pt(CX + 12, 176)} ${pt(CX + 8, 196)}`,
      `L ${pt(CX + 2, 198)}`,
      "Z",
    ].join(" ");

    m.hamstrings = capsule(CX + 16, 252, CX + 14.5, 300, 13, 9, 1.5);

    m.glutes = [
      `M ${pt(CX + 2, 200)}`,
      `C ${pt(CX + d.hip - 6, 196)} ${pt(CX + d.hip - 1, 206)} ${pt(CX + d.hip - 2, 220)}`,
      `C ${pt(CX + d.hip - 3, 236)} ${pt(CX + 14, 246)} ${pt(CX + 4, 240)}`,
      `C ${pt(CX + 1, 226)} ${pt(CX + 1, 210)} ${pt(CX + 2, 200)}`,
      "Z",
    ].join(" ");

    m.calves = capsule(CX + 14.5, 312, CX + 12.5, 396, 8.2, 4, 3);

    return { mirrored: m, center: {} };
  }

  function deltoid(d, S) {
    return [
      `M ${pt(S[0] - 10, 80)}`,
      `Q ${pt(S[0] + 4, 75)} ${pt(S[0] + d.deltR, 90)}`,
      `Q ${pt(S[0] + d.deltR + 2, 103)} ${pt(S[0] + 2, 108)}`,
      `Q ${pt(S[0] - 8, 97)} ${pt(S[0] - 10, 80)}`,
      "Z",
    ].join(" ");
  }

  const MIRROR = `transform="translate(${CX * 2},0) scale(-1,1)"`;

  // draw order per view (later paints on top)
  const ORDER = {
    front: ["obliques", "traps", "delts", "chest", "biceps", "forearms", "abs", "quads", "calves"],
    back:  ["lats", "traps", "delts", "triceps", "forearms", "lower_back", "hamstrings", "glutes", "calves"],
  };

  function build(sex, view) {
    const d = DIMS[sex] || DIMS.male;
    const { mirrored, center } = view === "back" ? musclesBack(d) : musclesFront(d, sex);
    const sil = silhouette(d);

    let out = `<svg viewBox="${VB}" xmlns="http://www.w3.org/2000/svg" class="bodysvg" role="img" aria-label="Body muscle map (${sex}, ${view})">`;

    // silhouette underlay
    out += `<g class="sil">`;
    out += `<ellipse cx="${CX}" cy="40" rx="${d.headRx}" ry="${d.headRy}"/>`;
    for (const p of sil) {
      out += `<path d="${p}"/><path d="${p}" ${MIRROR}/>`;
    }
    out += `</g>`;

    for (const id of ORDER[view]) {
      out += `<g class="muscle" data-m="${id}" tabindex="0" role="button" aria-label="${MUSCLES[id].name}">`;
      if (mirrored[id]) {
        out += `<path d="${mirrored[id]}"/><path d="${mirrored[id]}" ${MIRROR}/>`;
      } else if (center[id]) {
        out += `<path d="${center[id].d}"/>`;
        if (center[id].lines) out += `<path class="m-lines" d="${center[id].lines}"/>`;
      }
      out += `</g>`;
    }
    out += `</svg>`;
    return out;
  }

  return { build };
})();
