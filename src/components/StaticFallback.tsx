function hexPoints(radius: number, rotation = -90, cx = 160, cy = 160): string {
  const points: string[] = []
  for (let i = 0; i < 6; i += 1) {
    const angle = ((rotation + i * 60) * Math.PI) / 180
    points.push(`${(cx + radius * Math.cos(angle)).toFixed(1)},${(cy + radius * Math.sin(angle)).toFixed(1)}`)
  }
  return points.join(' ')
}

function hexNodes(radius: number, rotation = -90, cx = 160, cy = 160) {
  return Array.from({ length: 6 }, (_, i) => {
    const angle = ((rotation + i * 60) * Math.PI) / 180
    return {
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    }
  })
}

const orbitNodes = [
  { x: 40, y: 106, r: 3.2, ring: true },
  { x: 92, y: 38, r: 2.4, ring: false },
  { x: 306, y: 72, r: 2.8, ring: false },
  { x: 360, y: 168, r: 3.4, ring: true },
  { x: 322, y: 310, r: 2.4, ring: false },
  { x: 246, y: 356, r: 2.6, ring: false },
  { x: 68, y: 302, r: 3.2, ring: true },
  { x: 28, y: 230, r: 2.2, ring: false },
]

// Fallback hero tampil di atas latar putih: garis biru tipis, simpul emas.
export function HeroOrbitFallback() {
  return (
    <svg
      className="stage-fallback hero-orbit"
      viewBox="0 0 400 400"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="200" cy="200" r="188" stroke="rgba(33,92,158,0.28)" strokeDasharray="2 9" />
      <circle cx="200" cy="200" r="166" stroke="rgba(33,92,158,0.22)" />
      <polygon
        points={hexPoints(166, -90, 200, 200)}
        stroke="rgba(33,92,158,0.42)"
        strokeWidth="1"
      />
      <polygon
        points={hexPoints(140, -60, 200, 200)}
        stroke="rgba(241,175,3,0.85)"
        strokeWidth="1.2"
        strokeDasharray="28 10 6 10"
      />
      <path
        d="M200 12V48M200 352V388M12 200H48M352 200H388"
        stroke="rgba(33,92,158,0.4)"
      />
      {hexNodes(166, -90, 200, 200).map((node, index) => (
        <g key={index}>
          <circle
            cx={node.x}
            cy={node.y}
            r={index % 2 === 0 ? 4.2 : 2.8}
            fill={index % 2 === 0 ? '#F1AF03' : 'rgba(241,175,3,0.82)'}
          />
          {index % 2 === 0 && (
            <circle cx={node.x} cy={node.y} r="11" stroke="rgba(241,175,3,0.4)" />
          )}
        </g>
      ))}
      {orbitNodes.map((node, index) => (
        <g key={index}>
          <circle
            cx={node.x}
            cy={node.y}
            r={node.r}
            fill={node.ring ? '#F1AF03' : 'rgba(241,175,3,0.8)'}
          />
          {node.ring && (
            <circle cx={node.x} cy={node.y} r="9" stroke="rgba(241,175,3,0.45)" strokeWidth="1" />
          )}
        </g>
      ))}
      <path
        d="M40 106L92 38M360 168L306 72M322 310L246 356M68 302L28 230"
        stroke="rgba(33,92,158,0.3)"
        strokeDasharray="3 5"
      />
    </svg>
  )
}

const outer = hexNodes(124, -90)
const inner = hexNodes(82, -60)
const core = hexNodes(42, -90)

export function StepDiagramFallback({ step }: { step: 0 | 1 | 2 }) {
  if (step === 0) {
    return (
      <svg
        className="stage-fallback step-diagram"
        viewBox="0 0 320 320"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <polygon points={hexPoints(124, -90)} stroke="rgba(255,255,255,0.26)" />
        <polygon points={hexPoints(82, -60)} stroke="rgba(255,255,255,0.24)" />
        <polygon points={hexPoints(42, -90)} stroke="rgba(241,175,3,0.75)" strokeWidth="1.2" />
        {outer.map((node, index) => {
          const next = outer[(index + 1) % 6]
          const isSignal = index === 0 || index === 3
          return (
            <g key={`o-${index}`}>
              <line
                x1={node.x}
                y1={node.y}
                x2={next.x}
                y2={next.y}
                stroke={isSignal ? 'rgba(241,175,3,0.85)' : 'rgba(255,255,255,0.28)'}
                strokeWidth={isSignal ? 1.6 : 1}
              />
              <line
                x1={node.x}
                y1={node.y}
                x2={inner[index].x}
                y2={inner[index].y}
                stroke="rgba(255,255,255,0.2)"
                strokeDasharray="4 4"
              />
            </g>
          )
        })}
        {inner.map((node, index) => {
          const next = inner[(index + 1) % 6]
          const isSignal = index === 1 || index === 4
          return (
            <g key={`i-${index}`}>
              <line
                x1={node.x}
                y1={node.y}
                x2={next.x}
                y2={next.y}
                stroke={isSignal ? 'rgba(241,175,3,0.75)' : 'rgba(255,255,255,0.3)'}
                strokeWidth={isSignal ? 1.5 : 1}
              />
              <line
                x1={node.x}
                y1={node.y}
                x2={core[index].x}
                y2={core[index].y}
                stroke="rgba(255,255,255,0.16)"
              />
            </g>
          )
        })}
        {[...outer, ...inner, ...core].map((node, index) => (
          <circle
            key={index}
            cx={node.x}
            cy={node.y}
            r={index >= 12 ? 3.4 : 3}
            fill={
              index < 6 && (index === 0 || index === 2 || index === 4)
                ? '#F1AF03'
                : 'rgba(255,255,255,0.88)'
            }
          />
        ))}
        <circle cx="160" cy="160" r="7" fill="#F1AF03" />
        <circle cx="160" cy="160" r="16" stroke="rgba(241,175,3,0.55)" strokeWidth="1" />
        <path
          d="M40 44H68M40 44V72M280 276H252M280 276V248"
          stroke="rgba(255,255,255,0.42)"
          strokeWidth="1.2"
        />
      </svg>
    )
  }

  if (step === 1) {
    const scatter = [
      [34, 62, 3],
      [86, 30, 2.2],
      [160, 26, 3.2],
      [238, 44, 2.4],
      [288, 92, 3],
      [300, 172, 2.2],
      [276, 252, 3],
      [216, 292, 2.4],
      [140, 296, 3.2],
      [64, 266, 2.2],
      [26, 200, 2.8],
      [54, 126, 2.4],
    ] as const
    return (
      <svg
        className="stage-fallback step-diagram"
        viewBox="0 0 320 320"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <polygon points={hexPoints(124, -90)} stroke="rgba(255,255,255,0.12)" strokeDasharray="2 8" />
        {scatter.map(([x, y, r], index) => (
          <g key={index}>
            <line
              x1={x}
              y1={y}
              x2={160 + (x - 160) * 0.22}
              y2={160 + (y - 160) * 0.22}
              stroke={index % 4 === 0 ? 'rgba(241,175,3,0.35)' : 'rgba(255,255,255,0.14)'}
              strokeDasharray="2 6"
            />
            <circle
              cx={x}
              cy={y}
              r={r}
              fill={index % 4 === 0 ? '#F1AF03' : 'rgba(255,255,255,0.72)'}
            />
          </g>
        ))}
        <polygon points={hexPoints(50, -90)} stroke="rgba(255,255,255,0.45)" />
        <polygon points={hexPoints(34, -60)} stroke="rgba(255,255,255,0.32)" />
        <polygon points={hexPoints(20, -90)} stroke="rgba(241,175,3,0.85)" strokeWidth="1.4" />
        {hexNodes(50, -90, 160, 160).map((node, index) => (
          <circle
            key={index}
            cx={node.x}
            cy={node.y}
            r="3"
            fill={index % 2 === 0 ? '#F1AF03' : '#FFFFFF'}
          />
        ))}
        <circle cx="160" cy="160" r="7.5" fill="#F1AF03" />
        <circle cx="160" cy="160" r="17" stroke="rgba(241,175,3,0.55)" />
        <path
          d="M38 280H66M38 280V252M282 40H254M282 40V68"
          stroke="rgba(255,255,255,0.42)"
          strokeWidth="1.2"
        />
      </svg>
    )
  }

  return (
    <svg
      className="stage-fallback step-diagram"
      viewBox="0 0 320 320"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <polygon points={hexPoints(124, -90)} stroke="rgba(255,255,255,0.75)" strokeWidth="1.6" />
      <polygon points={hexPoints(82, -60)} stroke="rgba(255,255,255,0.62)" strokeWidth="1.4" />
      <polygon points={hexPoints(42, -90)} stroke="#F1AF03" strokeWidth="1.8" />
      {outer.map((node, index) => {
        const a = inner[index]
        const b = inner[(index + 5) % 6]
        return (
          <g key={`solve-o-${index}`}>
            <line
              x1={node.x}
              y1={node.y}
              x2={a.x}
              y2={a.y}
              stroke="rgba(255,255,255,0.42)"
            />
            <line
              x1={node.x}
              y1={node.y}
              x2={b.x}
              y2={b.y}
              stroke="rgba(255,255,255,0.24)"
              strokeDasharray="4 4"
            />
            <circle cx={node.x} cy={node.y} r="4.2" fill="#F1AF03" />
          </g>
        )
      })}
      {inner.map((node, index) => {
        const next = inner[(index + 1) % 6]
        const midX = (node.x + next.x) / 2
        const midY = (node.y + next.y) / 2
        return (
          <g key={`solve-i-${index}`}>
            <line
              x1={node.x}
              y1={node.y}
              x2={next.x}
              y2={next.y}
              stroke="rgba(255,255,255,0.72)"
              strokeWidth="1.4"
            />
            <line
              x1={midX}
              y1={midY}
              x2={160 + (midX - 160) * 0.52}
              y2={160 + (midY - 160) * 0.52}
              stroke="rgba(255,255,255,0.3)"
            />
            <circle cx={node.x} cy={node.y} r="3" fill="#FFFFFF" />
          </g>
        )
      })}
      {core.map((node, index) => (
        <circle key={`solve-c-${index}`} cx={node.x} cy={node.y} r="3.4" fill="#F1AF03" />
      ))}
      <circle cx="160" cy="160" r="4.5" fill="#FFFFFF" />
      <path
        d="M40 44H68M40 44V72M280 276H252M280 276V248"
        stroke="rgba(241,175,3,0.8)"
        strokeWidth="1.2"
      />
    </svg>
  )
}
