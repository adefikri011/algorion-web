/* eslint-disable react-hooks/immutability -- Uniform shader Three.js dimutasi imperatif tiap frame di dalam useFrame. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree, type RootState } from '@react-three/fiber'
import * as THREE from 'three'
import { usePageVisible } from '../hooks/usePageVisible'
import { buildNetworkGeometry, type SceneTier } from './networkGeometry'

interface NetworkStageProps {
  onReady: () => void
  onError: () => void
}

interface AnchorMeasure {
  cx: number
  cy: number
  r: number
}

interface SceneObjects {
  geometries: THREE.BufferGeometry[]
  materials: THREE.ShaderMaterial[]
  points: THREE.BufferGeometry
  globe: THREE.BufferGeometry
  think: THREE.BufferGeometry
  solution: THREE.BufferGeometry
  pointsMat: THREE.ShaderMaterial
  globeMat: THREE.ShaderMaterial
  thinkMat: THREE.ShaderMaterial
  solutionMat: THREE.ShaderMaterial
}

const ANCHOR_KEYS = ['hero', 'step-1', 'step-2', 'step-3'] as const

const SHADER_COMMON = /* glsl */ `
  const vec3 COL_BLUE = vec3(0.129, 0.361, 0.620);
  const vec3 COL_WHITE = vec3(1.0, 1.0, 1.0);
  const vec3 COL_GOLD = vec3(0.945, 0.686, 0.012);

  // 0 = latar putih (hero), 1 = latar biru (jargon).
  uniform float uSurface;

  float ease(float t) {
    t = clamp(t, 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
  }

  vec3 actPos(vec3 think, vec3 scatter, vec3 cluster, float t) {
    float sc = smoothstep(0.0, 0.55, t);
    float ga = smoothstep(0.45, 1.0, t);
    return mix(mix(think, scatter, sc), cluster, ga);
  }
`

const POINTS_VERT = /* glsl */ `
  attribute vec3 aStart;
  attribute vec3 aGlobe;
  attribute vec3 aThink;
  attribute vec3 aScatter;
  attribute vec3 aCluster;
  attribute vec3 aSolve;
  attribute vec3 aAccent;
  attribute float aRand;

  uniform float uBirth;
  uniform float uThink;
  uniform float uAct;
  uniform float uSolve;
  uniform float uDpr;

  varying vec3 vColor;
  varying float vAlpha;

  ${SHADER_COMMON}

  void main() {
    float b = smoothstep(0.0, 1.0, uBirth);
    vec3 p = mix(aStart, aGlobe, b);
    p = mix(p, aThink, uThink);
    p = actPos(aThink, aScatter, aCluster, uAct);
    p = mix(p, aSolve, smoothstep(0.0, 1.0, uSolve));

    float gather = smoothstep(0.45, 1.0, uAct);
    float accent = clamp(
      aAccent.x * uThink + aAccent.y * gather + aAccent.z * smoothstep(0.2, 0.95, uSolve),
      0.0,
      1.0
    );
    // Simpul selalu emas, baik di latar putih maupun biru.
    vColor = COL_GOLD;

    float birthAlpha = smoothstep(0.0, 0.45, uBirth * 1.12 - aRand * 0.12);
    float scatterCalm = 1.0 - 0.25 * smoothstep(0.0, 0.55, uAct) * (1.0 - gather);
    float solveCalm = mix(1.0, mix(0.4, 1.0, accent), smoothstep(0.25, 1.0, uSolve));

    float alpha = (mix(0.72, 0.78, uSurface) + 0.2 * aRand) * birthAlpha * scatterCalm * solveCalm;
    float highlight = clamp(accent * (uThink + gather + uSolve), 0.0, 1.0);
    vAlpha = mix(alpha, max(alpha, 0.96), highlight);

    float size = mix(2.4, 3.6, aRand) * (1.0 + 0.28 * uThink + 0.35 * accent) * uDpr;
    gl_PointSize = clamp(size, 1.2, 8.0 * uDpr);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`

const POINTS_FRAG = /* glsl */ `
  precision highp float;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    float d = length(c);
    if (d > 0.5) discard;
    float soft = 1.0 - smoothstep(0.3, 0.5, d);
    gl_FragColor = vec4(vColor, vAlpha * soft);
  }
`

const GLOBE_VERT = /* glsl */ `
  attribute vec3 aStart;
  attribute float aOrder;
  attribute float aAccent;

  uniform float uBirth;
  uniform float uThink;

  varying vec3 vColor;
  varying float vAlpha;

  ${SHADER_COMMON}

  void main() {
    float b = smoothstep(0.0, 1.0, uBirth);
    vec3 p = mix(aStart, position, b);
    float draw = smoothstep(aOrder, aOrder + 0.36, uBirth);
    float fade = 1.0 - smoothstep(0.02, 0.8, uThink);
    vec3 lineBase = mix(COL_BLUE, COL_WHITE, clamp(uSurface, 0.0, 1.0));
    vAlpha = draw * fade * (mix(0.5, 0.3, uSurface) + 0.16 * aAccent);
    vColor = mix(lineBase, COL_GOLD, aAccent * 0.8);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`

const THINK_VERT = /* glsl */ `
  attribute vec3 aScatter;
  attribute vec3 aCluster;
  attribute float aOrder;
  attribute float aAccent;
  attribute float aSignal;
  attribute float aT;

  uniform float uThink;
  uniform float uAct;
  uniform float uSolve;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vT;
  varying float vSignal;
  varying float vSeed;
  varying float vShow;

  ${SHADER_COMMON}

  void main() {
    vec3 p = actPos(position, aScatter, aCluster, uAct);

    float draw = smoothstep(aOrder, aOrder + 0.28, uThink);
    float sc = smoothstep(0.0, 0.55, uAct);
    float ga = smoothstep(0.45, 1.0, uAct);
    float scatterFade = 1.0 - 0.86 * sc * (1.0 - ga);
    float gatherFade = mix(1.0, 0.62, ga);
    float solveFade = 1.0 - smoothstep(0.0, 0.8, uSolve);

    vec3 lineBase = mix(COL_BLUE, COL_WHITE, clamp(uSurface, 0.0, 1.0));
    vAlpha = draw * scatterFade * gatherFade * solveFade * (mix(0.42, 0.26, uSurface) + 0.14 * aAccent);
    vColor = mix(lineBase, COL_GOLD, aAccent);
    vT = aT;
    vSignal = aSignal;
    vSeed = aOrder;
    vShow = uThink * (1.0 - ga) * (1.0 - 0.9 * sc) * solveFade * draw;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`

const THINK_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vT;
  varying float vSignal;
  varying float vSeed;
  varying float vShow;

  ${SHADER_COMMON}

  void main() {
    float wave = 0.5 + 0.5 * sin(6.2831853 * (vT * 1.35 - uTime * 0.42 + vSeed * 2.3));
    float pulse = smoothstep(0.72, 0.98, wave) * vSignal * vShow;
    vec3 color = mix(vColor, COL_GOLD, pulse);
    float alpha = vAlpha + pulse * 0.56;
    if (alpha <= 0.002) discard;
    gl_FragColor = vec4(color, alpha);
  }
`

const SOLUTION_VERT = /* glsl */ `
  attribute vec3 aFrom;
  attribute float aOrder;
  attribute float aAccent;

  uniform float uSolve;

  varying vec3 vColor;
  varying float vAlpha;

  ${SHADER_COMMON}

  void main() {
    float local = smoothstep(aOrder, aOrder + 0.32, uSolve);
    vec3 p = mix(aFrom, position, local);
    vec3 lineBase = mix(COL_BLUE, COL_WHITE, clamp(uSurface, 0.0, 1.0));
    vColor = mix(lineBase, COL_GOLD, aAccent);
    float lineAlpha = mix(mix(0.46, 0.74, aAccent), mix(0.52, 0.95, aAccent), uSurface);
    vAlpha = smoothstep(0.0, 0.1, local) * clamp(lineAlpha, 0.0, 1.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`

const LINE_FRAG = /* glsl */ `
  precision highp float;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.002) discard;
    gl_FragColor = vec4(vColor, vAlpha);
  }
`

function makeAttribute(array: Float32Array, itemSize: number): THREE.BufferAttribute {
  return new THREE.BufferAttribute(array, itemSize)
}

function buatObjekScene(tier: SceneTier, uniforms: Record<string, THREE.IUniform>): SceneObjects {
  const data = buildNetworkGeometry(tier)

  // ---------- titik ----------
  const points = new THREE.BufferGeometry()
  points.setAttribute('position', makeAttribute(data.points.globe, 3))
  points.setAttribute('aStart', makeAttribute(data.points.start, 3))
  points.setAttribute('aGlobe', makeAttribute(data.points.globe, 3))
  points.setAttribute('aThink', makeAttribute(data.points.think, 3))
  points.setAttribute('aScatter', makeAttribute(data.points.scatter, 3))
  points.setAttribute('aCluster', makeAttribute(data.points.cluster, 3))
  points.setAttribute('aSolve', makeAttribute(data.points.solve, 3))
  points.setAttribute('aAccent', makeAttribute(data.points.accent, 3))
  points.setAttribute('aRand', makeAttribute(data.points.rand, 1))

  // ---------- garis globe ----------
  const globe = new THREE.BufferGeometry()
  globe.setAttribute('position', makeAttribute(data.globeEdges.endpoints, 3))
  globe.setAttribute('aStart', makeAttribute(data.globeEdges.start, 3))
  globe.setAttribute('aOrder', makeAttribute(data.globeEdges.order, 1))
  globe.setAttribute('aAccent', makeAttribute(data.globeEdges.accent, 1))

  // ---------- garis kisi (think → act) ----------
  const think = new THREE.BufferGeometry()
  think.setAttribute('position', makeAttribute(data.thinkEdges.endpoints, 3))
  think.setAttribute('aScatter', makeAttribute(data.thinkEdges.scatter, 3))
  think.setAttribute('aCluster', makeAttribute(data.thinkEdges.cluster, 3))
  think.setAttribute('aOrder', makeAttribute(data.thinkEdges.order, 1))
  think.setAttribute('aAccent', makeAttribute(data.thinkEdges.accent, 1))
  think.setAttribute('aSignal', makeAttribute(data.thinkEdges.signal, 1))
  think.setAttribute('aT', makeAttribute(data.thinkEdges.t, 1))

  // ---------- garis solusi ----------
  const solution = new THREE.BufferGeometry()
  solution.setAttribute('position', makeAttribute(data.solutionEdges.endpoints, 3))
  solution.setAttribute('aFrom', makeAttribute(data.solutionEdges.from, 3))
  solution.setAttribute('aOrder', makeAttribute(data.solutionEdges.order, 1))
  solution.setAttribute('aAccent', makeAttribute(data.solutionEdges.accent, 1))

  const base = {
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NormalBlending,
  } as const

  const pointsMat = new THREE.ShaderMaterial({
    ...base,
    vertexShader: POINTS_VERT,
    fragmentShader: POINTS_FRAG,
  })
  const globeMat = new THREE.ShaderMaterial({
    ...base,
    vertexShader: GLOBE_VERT,
    fragmentShader: LINE_FRAG,
  })
  const thinkMat = new THREE.ShaderMaterial({
    ...base,
    vertexShader: THINK_VERT,
    fragmentShader: THINK_FRAG,
  })
  const solutionMat = new THREE.ShaderMaterial({
    ...base,
    vertexShader: SOLUTION_VERT,
    fragmentShader: LINE_FRAG,
  })

  return {
    geometries: [points, globe, think, solution],
    materials: [pointsMat, globeMat, thinkMat, solutionMat],
    points,
    globe,
    think,
    solution,
    pointsMat,
    globeMat,
    thinkMat,
    solutionMat,
  }
}

function pilihTier(): SceneTier {
  if (typeof window === 'undefined') return 'mobile'
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
  const hemat = (navigator.hardwareConcurrency ?? 8) <= 4
  return coarse || window.innerWidth < 820 || hemat ? 'mobile' : 'desktop'
}

function hitungP(scrollY: number, stops: number[]): number {
  const [s1, s2, s3] = stops
  if (scrollY <= 0 || s1 <= 1) return 0
  if (scrollY <= s1) return scrollY / s1
  if (scrollY <= s2) return 1 + (scrollY - s1) / Math.max(1, s2 - s1)
  if (scrollY <= s3) return 2 + (scrollY - s2) / Math.max(1, s3 - s2)
  return 3
}

function smoothstepJS(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function SceneContent({ onReady }: { onReady: () => void }) {
  const { gl, camera } = useThree()
  const groupRef = useRef<THREE.Group>(null)
  const readyRef = useRef(false)
  const birthRef = useRef(0)
  const currentRef = useRef({ x: 0, y: 0, r: 120, init: false })
  const measuresRef = useRef<AnchorMeasure[]>([])
  const stopsRef = useRef<number[]>([1, 2, 3])
  const pRef = useRef(0)
  const jargonTopRef = useRef(0)
  const surfaceRef = useRef(0)

  const tier = useMemo(() => pilihTier(), [])

  const uniforms = useMemo(
    () => ({
      uBirth: { value: 0 },
      uThink: { value: 0 },
      uAct: { value: 0 },
      uSolve: { value: 0 },
      uTime: { value: 0 },
      uDpr: { value: 1 },
      uSurface: { value: 0 },
    }),
    [],
  )

  const objects = useMemo(() => buatObjekScene(tier, uniforms), [tier, uniforms])

  useEffect(() => {
    return () => {
      objects.geometries.forEach((geometry) => geometry.dispose())
      objects.materials.forEach((material) => material.dispose())
    }
  }, [objects])

  useEffect(() => {
    let raf = 0

    const measure = () => {
      raf = 0
      const vh = window.innerHeight
      const anchors = ANCHOR_KEYS.map((key) =>
        document.querySelector<HTMLElement>(`[data-scene-anchor="${key}"]`),
      )
      if (anchors.some((anchor) => !anchor)) return

      const data = anchors.map((anchor) => {
        const el = anchor as HTMLElement
        const rect = el.getBoundingClientRect()
        const factor = Number(el.dataset.sceneRadius ?? '0.52')
        const docCenter = rect.top + window.scrollY + rect.height / 2
        return {
          cx: rect.left + rect.width / 2,
          cy: rect.top + rect.height / 2,
          r: (Math.min(rect.width, rect.height) / 2) * factor,
          docCenter,
        }
      })

      measuresRef.current = data.map(({ cx, cy, r }) => ({ cx, cy, r }))
      stopsRef.current = data.slice(1).map((anchor) => anchor.docCenter - vh / 2)
      jargonTopRef.current = document.getElementById('jargon')?.getBoundingClientRect().top ?? vh
    }

    const schedule = () => {
      if (raf) return
      raf = requestAnimationFrame(measure)
    }

    measure()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    window.addEventListener('load', schedule)
    const observer = new ResizeObserver(schedule)
    observer.observe(document.body)

    return () => {
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('load', schedule)
      observer.disconnect()
    }
  }, [])

  useFrame((state: RootState, delta: number) => {
    const group = groupRef.current
    if (!group) return

    if (!readyRef.current) {
      readyRef.current = true
      onReady()
    }

    const dt = Math.min(delta, 0.05)
    birthRef.current = Math.min(1, birthRef.current + dt / 2.9)

    const measures = measuresRef.current
    const vw = window.innerWidth
    const vh = window.innerHeight
    if (measures.length === ANCHOR_KEYS.length) {
      const pTarget = hitungP(window.scrollY, stopsRef.current)
      // redam sedikit agar lompatan scroll ekstrem tidak membuat objek melompat.
      pRef.current += (pTarget - pRef.current) * (1 - Math.exp(-dt * 14))
    }
    const p = pRef.current

    uniforms.uBirth.value = birthRef.current
    uniforms.uThink.value = smoothstepJS(0.16, 0.9, p)
    uniforms.uAct.value = smoothstepJS(1.08, 1.9, p)
    uniforms.uSolve.value = smoothstepJS(2.08, 2.92, p)
    uniforms.uTime.value += dt
    uniforms.uDpr.value = gl.getPixelRatio()

    const zoom = (camera as THREE.OrthographicCamera).zoom || 1
    if (measures.length === ANCHOR_KEYS.length) {
      const i = Math.min(2, Math.floor(p))
      const f = smoothstepJS(0, 1, p - i)
      const a = measures[i]
      const b = measures[i + 1]
      const cx = a.cx + (b.cx - a.cx) * f
      const cy = a.cy + (b.cy - a.cy) * f
      const r = a.r + (b.r - a.r) * f
      const targetX = (cx - vw / 2) / zoom
      const targetY = (vh / 2 - cy) / zoom
      const targetR = r / zoom
      const cur = currentRef.current
      if (!cur.init) {
        cur.x = targetX
        cur.y = targetY
        cur.r = targetR
        cur.init = true
      } else {
        const k = 1 - Math.exp(-dt * 9)
        cur.x += (targetX - cur.x) * k
        cur.y += (targetY - cur.y) * k
        cur.r += (targetR - cur.r) * k
      }
      group.position.set(cur.x, cur.y, 0)
      group.scale.setScalar(cur.r)

      // Warna garis mengikuti latar di belakang jaringan: biru di atas putih,
      // putih di atas biru. Transisi terjadi saat pusat jaringan melewati
      // batas atas bagian jargon.
      const surfaceTarget = smoothstepJS(jargonTopRef.current - 24, jargonTopRef.current + 96, cy)
      surfaceRef.current += (surfaceTarget - surfaceRef.current) * (1 - Math.exp(-dt * 10))
    }
    uniforms.uSurface.value = surfaceRef.current

    const t = state.clock.elapsedTime
    const solve = uniforms.uSolve.value
    const think = uniforms.uThink.value
    const act = uniforms.uAct.value
    const gather = smoothstepJS(0.45, 1.0, act)

    // Orientasi per fase: globe berputar bebas, kisi & klaster menghadap
    // penonton dengan goyangan kecil, lalu blueprint berhenti tegak.
    const globeX = 0.24 + Math.sin(t * 0.23) * 0.035
    const globeY = 0.35 + t * 0.18
    const globeZ = Math.sin(t * 0.17) * 0.05
    const thinkX = 0.2 + Math.sin(t * 0.31) * 0.03
    const thinkY = 0.16 + Math.sin(t * 0.27) * 0.12
    const thinkZ = -0.05 + Math.sin(t * 0.21) * 0.025
    const clusterX = 0.02 + Math.sin(t * 0.29) * 0.03
    const clusterY = Math.sin(t * 0.24) * 0.1
    const clusterZ = 0

    let rx = globeX + (thinkX - globeX) * think
    let ry = globeY + (thinkY - globeY) * think
    let rz = globeZ + (thinkZ - globeZ) * think
    rx += (clusterX - rx) * gather
    ry += (clusterY - ry) * gather
    rz += (clusterZ - rz) * gather
    group.rotation.set(rx * (1 - solve), ry * (1 - solve), rz * (1 - solve))
  })

  return (
    <group ref={groupRef}>
      <lineSegments geometry={objects.globe} material={objects.globeMat} frustumCulled={false} renderOrder={1} />
      <lineSegments geometry={objects.think} material={objects.thinkMat} frustumCulled={false} renderOrder={1} />
      <lineSegments geometry={objects.solution} material={objects.solutionMat} frustumCulled={false} renderOrder={1} />
      <points geometry={objects.points} material={objects.pointsMat} frustumCulled={false} renderOrder={2} />
    </group>
  )
}

export default function NetworkStage({ onReady, onError }: NetworkStageProps) {
  const pageVisible = usePageVisible()
  const [stageInView, setStageInView] = useState(true)
  const [countdownInView, setCountdownInView] = useState(false)
  // Batasi DPR maksimum 1,5 agar buffer tetap ringan di layar beresolusi tinggi.
  const [dpr] = useState(() => Math.min(window.devicePixelRatio || 1, 1.5))

  useEffect(() => {
    const stage = document.getElementById('panggung')
    if (!stage || !('IntersectionObserver' in window)) return

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (entry) setStageInView(entry.isIntersecting)
      },
      { rootMargin: '12% 0px 12% 0px' },
    )
    observer.observe(stage)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const countdown = document.querySelector('.countdown')
    if (!countdown) return

    if (typeof IntersectionObserver === 'undefined') {
      const updateVisibility = () => {
        const bounds = countdown.getBoundingClientRect()
        setCountdownInView(bounds.bottom > 0 && bounds.top < window.innerHeight)
      }

      updateVisibility()
      window.addEventListener('scroll', updateVisibility, { passive: true })
      window.addEventListener('resize', updateVisibility)
      return () => {
        window.removeEventListener('scroll', updateVisibility)
        window.removeEventListener('resize', updateVisibility)
      }
    }

    const observer = new IntersectionObserver(
      ([entry]) => setCountdownInView(Boolean(entry?.isIntersecting)),
      { threshold: 0 },
    )
    observer.observe(countdown)
    return () => observer.disconnect()
  }, [])

  const running = pageVisible && stageInView && !countdownInView

  const handleCreated = (state: RootState) => {
    state.gl.setClearColor(0x000000, 0)
    const canvas = state.gl.domElement
    canvas.addEventListener(
      'webglcontextlost',
      (event) => {
        event.preventDefault()
        onError()
      },
      false,
    )
  }

  return (
    <div
      className="scene-layer"
      aria-hidden="true"
      style={{ visibility: countdownInView ? 'hidden' : 'visible' }}
    >
      <Canvas
        orthographic
        flat
        dpr={dpr}
        frameloop={running ? 'always' : 'never'}
        gl={{ antialias: false, alpha: true, powerPreference: 'high-performance' }}
        camera={{ position: [0, 0, 10], zoom: 1, near: 0.1, far: 100 }}
        onCreated={handleCreated}
        style={{ pointerEvents: 'none' }}
      >
        <SceneContent onReady={onReady} />
      </Canvas>
    </div>
  )
}
