// Three.js mesh construction and orthographic vector rendering for convex solids.
// Group coplanar triangles into faces so a quad has no diagonal seam.
import {
  Vector3,
  Quaternion,
  Euler,
  BoxGeometry,
  CylinderGeometry,
  SphereGeometry,
  TetrahedronGeometry,
  OctahedronGeometry,
  DodecahedronGeometry,
  IcosahedronGeometry,
} from "three";
const cache = new Map();
function mesh(kind) {
  if (cache.has(kind)) return cache.get(kind);
  let geo,
    smooth = false,
    sides = 0;
  const [category, num] = kind.split("-");
  if (["prism", "pyramid", "frustum"].includes(category)) {
    sides = Math.max(3, Math.min(24, Number(num) || 4));
    const top = category === "pyramid" ? 0 : category === "frustum" ? 0.49 : 1;
    geo = new CylinderGeometry(
      top,
      1,
      category === "prism" ? 1.78 : 1.62,
      sides,
    );
    geo.rotateY(Math.PI / sides);
  } else
    switch (kind) {
      case "box":
        geo = new BoxGeometry(2.24, 1.22, 1.38);
        break;
      case "skew":
        geo = new BoxGeometry(2, 1.48, 1.32);
        for (let i = 0; i < geo.attributes.position.count; i++) {
          const v = geo.attributes.position;
          v.setX(i, v.getX(i) + 0.42 * v.getY(i));
        }
        break;
      case "tetra":
        geo = new TetrahedronGeometry(1);
        break;
      case "octa":
        geo = new OctahedronGeometry(1);
        break;
      case "dodeca":
        geo = new DodecahedronGeometry(1);
        break;
      case "icosa":
        geo = new IcosahedronGeometry(1);
        break;
      case "cone":
      case "cylinder":
      case "cutcone":
        geo = new CylinderGeometry(
          kind === "cone" ? 0 : kind === "cylinder" ? 1 : 0.48,
          1,
          1.83,
          64,
        );
        smooth = true;
        break;
      case "hemisphere":
        geo = new SphereGeometry(1, 40, 10, 0, Math.PI * 2, 0, Math.PI / 2);
        smooth = true;
        break;
      case "sphere":
      case "ellipsoid":
        geo = new SphereGeometry(1, 32, 16);
        if (kind === "ellipsoid") geo.scale(1.35, 0.85, 0.85);
        smooth = true;
        break;
      default:
        geo = new BoxGeometry(1.55, 1.55, 1.55);
    }
  geo.center();
  const pts = [],
    indices = [],
    map = new Map(),
    planes = new Map();
  const pos = geo.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const v = new Vector3().fromBufferAttribute(pos, i),
      key = v
        .toArray()
        .map((n) => Math.round(n * 10000))
        .join(",");
    if (!map.has(key)) {
      map.set(key, pts.length);
      pts.push(v);
    }
    indices[i] = map.get(key);
  }
  const tri = geo.index
    ? Array.from(geo.index.array, (i) => indices[i])
    : indices;
  function face(a, b, c) {
    const p = pts[a],
      n = pts[b].clone().sub(p).cross(pts[c].clone().sub(p)).normalize();
    if (n.lengthSq() < 0.5) return;
    const key = [...n.toArray(), n.dot(p)]
      .map((x) => Math.round(x * 5000))
      .join(",");
    if (!planes.has(key)) planes.set(key, { n, ids: new Set() });
    [a, b, c].forEach((i) => planes.get(key).ids.add(i));
  }
  for (let i = 0; i < tri.length; i += 3) face(tri[i], tri[i + 1], tri[i + 2]);
  if (kind === "hemisphere") {
    const flat = pts
      .map((p, i) => [p.y, i])
      .filter(([y]) => y < -0.4999)
      .map((a) => a[1]);
    planes.set("base", { n: new Vector3(0, -1, 0), ids: new Set(flat) });
  }
  const faces = [...planes.values()],
    edges = new Map();
  for (const f of faces) {
    f.ids = [...f.ids];
    const avg = f.ids
      .reduce((v, i) => v.add(pts[i]), new Vector3())
      .divideScalar(f.ids.length);
    // Three.js triangulates caps as fans. Omit the center from the perimeter.
    f.ids = f.ids.filter((i) => pts[i].distanceToSquared(avg) > 1e-12);
    const u = pts[f.ids[0]].clone().sub(avg).normalize(),
      v = f.n.clone().cross(u);
    const angle = (i) =>
      Math.atan2(
        pts[i].clone().sub(avg).dot(v),
        pts[i].clone().sub(avg).dot(u),
      );
    f.ids.sort((i, j) => angle(i) - angle(j));
    f.ids.forEach((a, j) => {
      const b = f.ids[(j + 1) % f.ids.length],
        key = Math.min(a, b) + ":" + Math.max(a, b);
      if (!edges.has(key)) edges.set(key, { a, b, adj: [] });
      edges.get(key).adj.push(f);
    });
  }
  const radius = Math.max(...pts.map((p) => p.length()));
  for (const v of pts) v.multiplyScalar(96 / radius);
  geo.dispose();
  const result = { pts, faces, edges: [...edges.values()], smooth };
  cache.set(kind, result);
  return result;
}
const light = new Vector3(-0.35, 0.82, 0.47).normalize();
const palettes = [
  [
    [214, 238, 255],
    [84, 153, 252],
    [24, 64, 143],
  ],
  [
    [210, 250, 240],
    [43, 189, 158],
    [9, 89, 85],
  ],
  [
    [238, 226, 255],
    [159, 123, 245],
    [83, 49, 153],
  ],
  [
    [255, 236, 201],
    [252, 164, 67],
    [149, 75, 22],
  ],
  [
    [255, 223, 223],
    [246, 122, 128],
    [145, 35, 65],
  ],
];
const tint = (a, b, t) =>
  "rgb(" + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",") + ")";
const fmt = (n) => Math.round(n * 100) / 100;
export function graphic(s) {
  const { pts, faces, edges, smooth } = mesh(s.kind);
  const q = new Quaternion().setFromEuler(new Euler(s.rx, s.ry, 0, "XYZ"));
  const p = pts.map((v) => {
    const w = v.clone().applyQuaternion(q);
    return fmt(w.x) + " " + fmt(-w.y);
  });
  const [bright, base, dark] = palettes[s.color] || palettes[0];
  let fills = "",
    front = "",
    back = "",
    guides = "";
  for (const f of faces) {
    const norm = f.n.clone().applyQuaternion(q);
    f.visible = norm.z > 1e-6;
    if (!f.visible) continue;
    const t = norm.dot(light),
      fill =
        t >= 0
          ? tint(base, bright, 0.13 + 0.84 * t)
          : tint(base, dark, -t * 0.56);
    const d = "M" + f.ids.map((i) => p[i]).join(" ") + "Z";
    fills +=
      '<path d="' +
      d +
      '" fill="' +
      fill +
      '" stroke="' +
      fill +
      '" stroke-width=".86"/>';
  }
  for (const { a, b, adj } of edges) {
    const visible = adj.some((f) => f.visible);
    const rim = adj.length < 2 || (visible && adj.some((f) => !f.visible));
    const sharp = !smooth || adj.some((f) => f.ids.length > 10);
    const d = "M" + p[a] + "L" + p[b];
    if (!sharp && !rim) {
      if (!["sphere", "ellipsoid", "hemisphere"].includes(s.kind)) continue;
      const x = pts[a],
        y = pts[b];
      if (
        Math.abs(x.y) + Math.abs(y.y) < 0.001 ||
        Math.abs(x.x) + Math.abs(y.x) < 0.001 ||
        Math.abs(x.z) + Math.abs(y.z) < 0.001
      ) {
        if (visible) guides += d;
        else back += d;
      }
    } else if (visible) front += d;
    else back += d;
  }
  const outline = tint(base, dark, 0.93);
  return (
    fills +
    '<g fill="none" stroke="' +
    outline +
    '" stroke-linejoin="round" stroke-linecap="round">' +
    (s.hidden
      ? '<path d="' +
        back +
        '" stroke-dasharray="3 3" opacity=".6" stroke-width="1.05"/>'
      : "") +
    '<path d="' +
    guides +
    '" opacity=".56" stroke-width="1"/><path d="' +
    front +
    '" stroke-width="1.35"/></g>'
  );
}
