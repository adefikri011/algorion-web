/**
 * Geometri untuk satu panggung jaringan:
 * titik yang sama bermigrasi dari awan acak → globe → kisi segi enam →
 * berpencar → menyatu → blueprint segi enam utuh.
 */

export type SceneTier = 'mobile' | 'desktop'

type Vec3 = [number, number, number]

export interface PointsGeometryData {
  count: number
  start: Float32Array
  globe: Float32Array
  think: Float32Array
  scatter: Float32Array
  cluster: Float32Array
  solve: Float32Array
  rand: Float32Array
  accent: Float32Array
}

export interface EdgeGeometryData {
  endpoints: Float32Array
  order: Float32Array
  accent: Float32Array
  signal: Float32Array
  t: Float32Array
}

export interface GlobeEdgeData extends EdgeGeometryData {
  start: Float32Array
}

export interface NetworkGeometryData {
  tier: SceneTier
  points: PointsGeometryData
  globeEdges: GlobeEdgeData
  thinkEdges: EdgeGeometryData & { scatter: Float32Array; cluster: Float32Array }
  solutionEdges: EdgeGeometryData & { from: Float32Array }
}

const TAU = Math.PI * 2
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
const LAYERS = 4
const LAYER_Z = [-0.52, -0.175, 0.175, 0.52]
const LAYER_SCALE = [0.84, 1, 1, 0.84]
const LAYER_ROT = [0.1, 0.035, -0.035, -0.1]
const HEX_DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, -1],
  [-1, 1],
]

function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state += 0x6d2b79f5
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function smooth(t: number): number {
  const x = Math.max(0, Math.min(1, t))
  return x * x * (3 - 2 * x)
}

function randomUnit(rng: () => number): Vec3 {
  const z = rng() * 2 - 1
  const a = rng() * TAU
  const r = Math.sqrt(Math.max(0, 1 - z * z))
  return [r * Math.cos(a), r * Math.sin(a), z]
}

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / len, v[1] / len, v[2] / len]
}

function dist(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}

function hexagon(radius: number, rotationDeg: number): Vec3[] {
  const rot = (rotationDeg * Math.PI) / 180
  return Array.from({ length: 6 }, (_, index) => {
    const angle = rot + (index * Math.PI) / 3
    return [Math.cos(angle) * radius, Math.sin(angle) * radius, 0]
  })
}

function fibonacciSphere(count: number): Vec3[] {
  const points: Vec3[] = []
  for (let i = 0; i < count; i += 1) {
    const y = 1 - (i / Math.max(1, count - 1)) * 2
    const radius = Math.sqrt(Math.max(0, 1 - y * y))
    const theta = i * GOLDEN_ANGLE
    points.push([Math.cos(theta) * radius, y, Math.sin(theta) * radius])
  }
  return points
}

interface AxialNode {
  q: number
  r: number
  ring: number
  corner: boolean
}

function buildAxialNodes(radius: number): AxialNode[] {
  const nodes: AxialNode[] = []
  for (let ring = 0; ring <= radius; ring += 1) {
    if (ring === 0) {
      nodes.push({ q: 0, r: 0, ring: 0, corner: true })
      continue
    }
    for (let q = -ring; q <= ring; q += 1) {
      for (let r = -ring; r <= ring; r += 1) {
        const s = -q - r
        if (Math.max(Math.abs(q), Math.abs(r), Math.abs(s)) !== ring) continue
        const corner = q === 0 || r === 0 || s === 0
        nodes.push({ q, r, ring, corner })
      }
    }
  }
  return nodes
}

function axialToPoint(node: AxialNode, radius: number, layer: number, scale: number): Vec3 {
  const x = Math.sqrt(3) * (node.q + node.r / 2)
  const y = 1.5 * node.r
  // Skala agar titik terjauh berada di radius 1.
  const base = Math.sqrt(3) * radius * scale
  const px = (x / base) * LAYER_SCALE[layer]
  const py = (y / base) * LAYER_SCALE[layer]
  const cos = Math.cos(LAYER_ROT[layer])
  const sin = Math.sin(LAYER_ROT[layer])
  return [px * cos - py * sin, px * sin + py * cos, LAYER_Z[layer]]
}

function hexRingPoint(radius: number, rng: () => number): Vec3 {
  // Segi enam berujung atas (vertex di -90° + k·60°).
  const side = Math.floor(rng() * 6)
  const t = 0.03 + rng() * 0.94
  const a0 = (-90 + side * 60) * (Math.PI / 180)
  const a1 = (-90 + (side + 1) * 60) * (Math.PI / 180)
  const x0 = Math.cos(a0) * radius
  const y0 = Math.sin(a0) * radius
  const x1 = Math.cos(a1) * radius
  const y1 = Math.sin(a1) * radius
  const jitter = 0.97 + rng() * 0.06
  const px = (x0 + (x1 - x0) * t) * jitter
  const py = (y0 + (y1 - y0) * t) * jitter
  const pz = (rng() - 0.5) * 0.2 * (radius / 0.96)
  return [px, py, pz]
}

function clusterPoint(rng: () => number): { point: Vec3; gold: number } {
  const roll = rng()
  if (roll < 0.1) {
    const angle = rng() * TAU
    const radius = Math.sqrt(rng()) * 0.16
    return {
      point: [Math.cos(angle) * radius, Math.sin(angle) * radius, (rng() - 0.5) * 0.1],
      gold: 1,
    }
  }
  if (roll < 0.34) return { point: hexRingPoint(0.3, rng), gold: 0.55 }
  if (roll < 0.64) return { point: hexRingPoint(0.52, rng), gold: 0 }
  if (roll < 0.9) return { point: hexRingPoint(0.74, rng), gold: 0 }
  return { point: hexRingPoint(0.96, rng), gold: 0 }
}

interface SolutionEdge {
  a: Vec3
  b: Vec3
  accent: number
  order: number
  weight: number
}

function buildSolutionEdges(): SolutionEdge[] {
  const outer = hexagon(1, -90)
  const inner = hexagon(0.64, -60)
  const core = hexagon(0.3, -90)
  const edges: SolutionEdge[] = []

  const addEdge = (a: Vec3, b: Vec3, accent: number, order: number, weight: number) => {
    edges.push({ a, b, accent, order, weight })
  }
  const addRing = (vertices: Vec3[], accent: number, orderStart: number, orderEnd: number, weight: number) => {
    for (let i = 0; i < 6; i += 1) {
      addEdge(
        vertices[i],
        vertices[(i + 1) % 6],
        accent,
        orderStart + ((orderEnd - orderStart) * i) / 6,
        weight,
      )
    }
  }

  // Inti lebih dulu, lalu lapisan dalam, lalu kerangka luar.
  addRing(core, 1, 0.0, 0.1, 1)
  addRing(inner, 0.22, 0.1, 0.22, 0.95)

  // Penghubung inti → dalam (12 garis ke dua vertex terdekat).
  for (let i = 0; i < 6; i += 1) {
    const target = core[i]
    const nearest = inner
      .map((v, index) => ({ v, index, d: dist(v, target) }))
      .sort((x, y) => x.d - y.d)
      .slice(0, 2)
    nearest.forEach((entry, k) => {
      addEdge(target, entry.v, 0.3, 0.18 + i * 0.022 + k * 0.01, 0.4)
    })
  }

  addRing(outer, 0.12, 0.3, 0.5, 1.1)

  // Penghubung luar → dalam (12 garis).
  for (let i = 0; i < 6; i += 1) {
    const target = outer[i]
    const nearest = inner
      .map((v, index) => ({ v, index, d: dist(v, target) }))
      .sort((x, y) => x.d - y.d)
      .slice(0, 2)
    nearest.forEach((entry, k) => {
      addEdge(target, entry.v, 0.0, 0.46 + i * 0.03 + k * 0.012, 0.5)
    })
  }

  return edges
}

function distributeCounts(weights: number[], total: number): number[] {
  const sum = weights.reduce((acc, w) => acc + w, 0)
  const raw = weights.map((w) => (w / sum) * total)
  const counts = raw.map((v) => Math.floor(v))
  let remaining = total - counts.reduce((acc, v) => acc + v, 0)
  const order = raw
    .map((v, index) => ({ index, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac)
  for (let i = 0; remaining > 0; i += 1, remaining -= 1) {
    counts[order[i % order.length].index] += 1
  }
  return counts
}

export function buildNetworkGeometry(tier: SceneTier): NetworkGeometryData {
  const rng = mulberry32(tier === 'desktop' ? 0xa16021 : 0x4f0a17)
  const hexRadius = tier === 'desktop' ? 9 : 7
  const axial = buildAxialNodes(hexRadius)
  const perLayer = axial.length
  const count = perLayer * LAYERS

  const axialIndex = new Map<string, number>()
  axial.forEach((node, index) => axialIndex.set(`${node.q},${node.r}`, index))

  // ---------- target: think ----------
  const think: Vec3[] = []
  const accentThink = new Float32Array(count)
  for (let layer = 0; layer < LAYERS; layer += 1) {
    axial.forEach((node, index) => {
      think.push(axialToPoint(node, hexRadius, layer, 1))
      accentThink[layer * perLayer + index] = node.corner ? 1 : 0
    })
  }

  // ---------- target: globe ----------
  const globe = fibonacciSphere(count)

  // ---------- target: start & scatter ----------
  const start: Vec3[] = []
  const scatter: Vec3[] = []
  for (let i = 0; i < count; i += 1) {
    const dirStart = randomUnit(rng)
    const radiusStart = 1.45 + rng() * 0.9
    start.push([dirStart[0] * radiusStart, dirStart[1] * radiusStart, dirStart[2] * radiusStart])
    const dirScatter = randomUnit(rng)
    const radiusScatter = 1.12 + rng() * 0.44
    scatter.push([
      dirScatter[0] * radiusScatter,
      dirScatter[1] * radiusScatter,
      dirScatter[2] * radiusScatter,
    ])
  }

  // ---------- target: cluster ----------
  const cluster: Vec3[] = []
  const accentAct = new Float32Array(count)
  for (let i = 0; i < count; i += 1) {
    const { point, gold } = clusterPoint(rng)
    cluster.push(point)
    accentAct[i] = gold
  }

  // ---------- target: solve ----------
  const solveEdges = buildSolutionEdges()
  const outerVertices = hexagon(1, -90)
  const innerVertices = hexagon(0.64, -60)
  const coreVertices = hexagon(0.3, -90)
  const vertices: { point: Vec3; accent: number }[] = [
    ...outerVertices.map((point) => ({ point, accent: 1 })),
    ...innerVertices.map((point) => ({ point, accent: 0.05 })),
    ...coreVertices.map((point) => ({ point, accent: 1 })),
  ]

  const solve: Vec3[] = vertices.map((entry) => entry.point)
  const accentSolve: number[] = vertices.map((entry) => entry.accent)

  const counts = distributeCounts(
    solveEdges.map((edge) => edge.weight * dist(edge.a, edge.b)),
    count - vertices.length,
  )
  solveEdges.forEach((edge, edgeIndex) => {
    const n = counts[edgeIndex]
    for (let k = 0; k < n; k += 1) {
      const t = (k + 0.5) / n
      solve.push([
        edge.a[0] + (edge.b[0] - edge.a[0]) * t,
        edge.a[1] + (edge.b[1] - edge.a[1]) * t,
        0,
      ])
      accentSolve.push(edge.accent >= 0.9 ? 0.55 : edge.accent >= 0.3 ? 0.12 : 0)
    }
  })

  // Jaga-jaga bila pembulatan membuat jumlah meleset.
  while (solve.length > count) {
    solve.pop()
    accentSolve.pop()
  }
  while (solve.length < count) {
    solve.push([0, 0, 0])
    accentSolve.push(0)
  }

  const accent = new Float32Array(count * 3)
  for (let i = 0; i < count; i += 1) {
    accent[i * 3] = accentThink[i]
    accent[i * 3 + 1] = accentAct[i]
    accent[i * 3 + 2] = accentSolve[i]
  }

  // ---------- edges: globe ----------
  // Kisi bola dari 8 meridian dan 5 lingkaran lintang. Segmennya pendek dan
  // teratur supaya bentuk globe langsung terbaca, bukan seperti benang kusut.
  const globeSegs: [Vec3, Vec3][] = []
  const MERIDIANS = 8
  const MERIDIAN_STEPS = 36
  for (let m = 0; m < MERIDIANS; m += 1) {
    const theta = (m / MERIDIANS) * TAU
    const cosT = Math.cos(theta)
    const sinT = Math.sin(theta)
    for (let s = 0; s < MERIDIAN_STEPS; s += 1) {
      const phi0 = -Math.PI / 2 + (s / MERIDIAN_STEPS) * Math.PI
      const phi1 = -Math.PI / 2 + ((s + 1) / MERIDIAN_STEPS) * Math.PI
      globeSegs.push([
        [Math.cos(phi0) * cosT, Math.sin(phi0), Math.cos(phi0) * sinT],
        [Math.cos(phi1) * cosT, Math.sin(phi1), Math.cos(phi1) * sinT],
      ])
    }
  }
  const PARALLEL_LATS = [-60, -30, 0, 30, 60]
  for (const deg of PARALLEL_LATS) {
    const lat = (deg * Math.PI) / 180
    const ring = Math.cos(lat)
    const y = Math.sin(lat)
    const steps = Math.max(24, Math.round(48 * ring))
    for (let s = 0; s < steps; s += 1) {
      const a0 = (s / steps) * TAU
      const a1 = ((s + 1) / steps) * TAU
      globeSegs.push([
        [Math.cos(a0) * ring, y, Math.sin(a0) * ring],
        [Math.cos(a1) * ring, y, Math.sin(a1) * ring],
      ])
    }
  }

  const globeEndpoints = new Float32Array(globeSegs.length * 6)
  const globeStart = new Float32Array(globeSegs.length * 6)
  const globeOrder = new Float32Array(globeSegs.length * 2)
  const globeAccent = new Float32Array(globeSegs.length * 2)
  const globeSignal = new Float32Array(globeSegs.length * 2)
  const globeT = new Float32Array(globeSegs.length * 2)

  const cloudPoint = (): Vec3 => {
    const dir = randomUnit(rng)
    const radius = 1.45 + rng() * 0.9
    return [dir[0] * radius, dir[1] * radius, dir[2] * radius]
  }

  globeSegs.forEach(([pa, pb], index) => {
    const base = index * 6
    const sa = cloudPoint()
    const sb = cloudPoint()
    globeEndpoints.set([pa[0], pa[1], pa[2], pb[0], pb[1], pb[2]], base)
    globeStart.set([sa[0], sa[1], sa[2], sb[0], sb[1], sb[2]], base)
    const order = rng() * 0.6
    globeOrder[index * 2] = order
    globeOrder[index * 2 + 1] = order
    globeAccent[index * 2] = 0
    globeAccent[index * 2 + 1] = 0
    globeSignal[index * 2] = 0
    globeSignal[index * 2 + 1] = 0
    globeT[index * 2] = 0
    globeT[index * 2 + 1] = 1
  })

  // ---------- edges: think + act ----------
  const thinkEdgeList: { a: number; b: number; signal: number; accent: number }[] = []
  const thinkKeys = new Set<string>()
  for (let layer = 0; layer < LAYERS; layer += 1) {
    const offset = layer * perLayer
    for (let local = 0; local < perLayer; local += 1) {
      const node = axial[local]
      for (const [dq, dr] of HEX_DIRS) {
        const other = axialIndex.get(`${node.q + dq},${node.r + dr}`)
        if (other === undefined || other <= local) continue
        const key = `${offset + local}:${offset + other}`
        if (thinkKeys.has(key)) continue
        thinkKeys.add(key)
        const accentTouch = node.corner || axial[other].corner
        const accentValue = accentTouch ? 0.55 : 0
        const signal = rng() < 0.38 || accentTouch ? 1 : 0
        thinkEdgeList.push({ a: offset + local, b: offset + other, signal, accent: accentValue })
      }
    }
  }
  for (let layer = 0; layer < LAYERS - 1; layer += 1) {
    for (let local = 0; local < perLayer; local += 1) {
      const a = layer * perLayer + local
      const b = (layer + 1) * perLayer + local
      const corner = axial[local].corner
      thinkEdgeList.push({
        a,
        b,
        signal: corner ? 1 : 0,
        accent: corner ? 0.5 : 0,
      })
    }
  }

  const thinkEdgeCount = thinkEdgeList.length
  const thinkEndpoints = new Float32Array(thinkEdgeCount * 6)
  const thinkScatter = new Float32Array(thinkEdgeCount * 6)
  const thinkCluster = new Float32Array(thinkEdgeCount * 6)
  const thinkOrder = new Float32Array(thinkEdgeCount * 2)
  const thinkSignal = new Float32Array(thinkEdgeCount * 2)
  const thinkAccent = new Float32Array(thinkEdgeCount * 2)
  const thinkT = new Float32Array(thinkEdgeCount * 2)

  thinkEdgeList.forEach((edge, index) => {
    const base = index * 6
    const pa = think[edge.a]
    const pb = think[edge.b]
    const sca = scatter[edge.a]
    const scb = scatter[edge.b]
    const cla = cluster[edge.a]
    const clb = cluster[edge.b]
    thinkEndpoints.set([pa[0], pa[1], pa[2], pb[0], pb[1], pb[2]], base)
    thinkScatter.set([sca[0], sca[1], sca[2], scb[0], scb[1], scb[2]], base)
    thinkCluster.set([cla[0], cla[1], cla[2], clb[0], clb[1], clb[2]], base)
    const order = rng() * 0.68
    thinkOrder[index * 2] = order
    thinkOrder[index * 2 + 1] = order
    thinkSignal[index * 2] = edge.signal
    thinkSignal[index * 2 + 1] = edge.signal
    thinkAccent[index * 2] = edge.accent
    thinkAccent[index * 2 + 1] = edge.accent
    thinkT[index * 2] = 0
    thinkT[index * 2 + 1] = 1
  })

  // ---------- edges: solution ----------
  const solutionCount = solveEdges.length
  const solutionEndpoints = new Float32Array(solutionCount * 6)
  const solutionFrom = new Float32Array(solutionCount * 6)
  const solutionOrder = new Float32Array(solutionCount * 2)
  const solutionAccent = new Float32Array(solutionCount * 2)
  const solutionSignal = new Float32Array(solutionCount * 2)
  const solutionT = new Float32Array(solutionCount * 2)
  solveEdges.forEach((edge, index) => {
    const base = index * 6
    solutionEndpoints.set([edge.a[0], edge.a[1], edge.a[2], edge.b[0], edge.b[1], edge.b[2]], base)
    const fromA: Vec3 = [edge.a[0] * 0.36, edge.a[1] * 0.36, edge.a[2] + 0.06]
    const fromB: Vec3 = [edge.b[0] * 0.36, edge.b[1] * 0.36, edge.b[2] + 0.06]
    solutionFrom.set([fromA[0], fromA[1], fromA[2], fromB[0], fromB[1], fromB[2]], base)
    solutionOrder[index * 2] = edge.order
    solutionOrder[index * 2 + 1] = edge.order
    solutionAccent[index * 2] = edge.accent
    solutionAccent[index * 2 + 1] = edge.accent
    solutionSignal[index * 2] = 0
    solutionSignal[index * 2 + 1] = 0
    solutionT[index * 2] = 0
    solutionT[index * 2 + 1] = 1
  })

  const flatten = (list: Vec3[]): Float32Array => {
    const out = new Float32Array(list.length * 3)
    list.forEach((p, index) => {
      out[index * 3] = p[0]
      out[index * 3 + 1] = p[1]
      out[index * 3 + 2] = p[2]
    })
    return out
  }

  // Normalisasi agar radius think/solve konsisten di 1.
  const rand = new Float32Array(count)
  for (let i = 0; i < count; i += 1) rand[i] = rng()

  return {
    tier,
    points: {
      count,
      start: flatten(start),
      globe: flatten(globe),
      think: flatten(think),
      scatter: flatten(scatter),
      cluster: flatten(cluster),
      solve: flatten(solve),
      rand,
      accent,
    },
    globeEdges: {
      endpoints: globeEndpoints,
      start: globeStart,
      order: globeOrder,
      accent: globeAccent,
      signal: globeSignal,
      t: globeT,
    },
    thinkEdges: {
      endpoints: thinkEndpoints,
      scatter: thinkScatter,
      cluster: thinkCluster,
      order: thinkOrder,
      accent: thinkAccent,
      signal: thinkSignal,
      t: thinkT,
    },
    solutionEdges: {
      endpoints: solutionEndpoints,
      from: solutionFrom,
      order: solutionOrder,
      accent: solutionAccent,
      signal: solutionSignal,
      t: solutionT,
    },
  }
}

// Fungsi khusus untuk uji/animasi tidak dipakai di runtime produksi.
export function easePhase(phase: number): number {
  return smooth(phase)
}

export { normalize }
