"use client"
import { useRef, useState } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import * as THREE from "three"

export type BarLayout = {
  /** Horizontal centre of each day's column, in pixels from the overlay's centre. */
  centers: number[]
  width: number
  height: number
  /** Vertical offset of the track's centre from the overlay's centre, in pixels (up is positive). */
  shift?: number
}

const TILT = 0.3

/**
 * Seven glassy columns drawn with an orthographic camera, so one world unit is one
 * CSS pixel and each bar lines up with its day button underneath.
 */
export default function WeekBars({
  layout,
  values,
  selected,
  onSelect,
  still,
  events,
}: {
  /** Element whose pointer events drive the scene, so the day buttons stay clickable. */
  events?: HTMLElement | null
  layout: BarLayout
  values: (number | undefined)[]
  selected: number
  onSelect: (i: number) => void
  still?: boolean
}) {
  const max = Math.max(...values.map((v) => v ?? 0), 1)
  return (
    <Canvas
      className="canvas3d"
      orthographic
      eventSource={events ?? undefined}
      eventPrefix="client"
      dpr={[1, 2]}
      frameloop={still ? "demand" : "always"}
      camera={{ zoom: 1, position: [0, Math.sin(TILT) * 600, Math.cos(TILT) * 600], near: 1, far: 2000 }}
      gl={{ antialias: true, alpha: true }}
    >
      <ambientLight intensity={1.1} />
      <directionalLight position={[260, 420, 260]} intensity={2.4} />
      <directionalLight position={[-300, 100, 200]} intensity={0.6} color="#cfeedd" />
      {layout.centers.map((x, i) => (
        <Bar
          key={i}
          x={x}
          w={layout.width}
          h={layout.height}
          share={(values[i] ?? 0) / max}
          picked={i === selected}
          empty={values[i] == null || values[i] === 0}
          onSelect={() => onSelect(i)}
          still={still}
          delay={i * 0.06}
          shift={layout.shift ?? 0}
        />
      ))}
    </Canvas>
  )
}

function Bar({
  x,
  w,
  h,
  share,
  picked,
  empty,
  onSelect,
  still,
  delay,
  shift,
}: {
  shift: number
  x: number
  w: number
  h: number
  share: number
  picked: boolean
  empty: boolean
  onSelect: () => void
  still?: boolean
  delay: number
}) {
  const fill = useRef<THREE.Mesh>(null)
  const grown = useRef(still ? share : 0)
  const age = useRef(0)
  const [hover, setHover] = useState(false)
  // Solve for world heights so the bar's front-bottom edge sits on the bottom of
  // the 2D track and a full bar's back-top edge reaches its top, despite the tilt.
  // A point projects to screen height y·cos(tilt) − z·sin(tilt).
  const c = Math.cos(TILT),
    s = Math.sin(TILT)
  const bottom = -h / 2 + shift,
    top = h / 2 + shift
  // Bars are square prisms turned 45°, so their nearest and farthest corners sit
  // half a diagonal in front of and behind the centre.
  const side = w * 0.74,
    reach = side * Math.SQRT1_2
  const base = (bottom + reach * s) / c
  const full = (top - reach * s) / c - base
  useFrame((_, dt) => {
    age.current += dt
    if (still || age.current > delay) grown.current += (share - grown.current) * (still ? 1 : 1 - Math.pow(0.004, dt))
    const m = fill.current
    if (!m) return
    const height = Math.max(2, grown.current * full)
    m.scale.y = height
    m.position.y = base + height / 2
  })
  const color = picked ? "#e58a3a" : hover ? "#3fae7c" : "#4aaa80"
  return (
    <group
      position={[x, 0, 0]}
      rotation={[0, Math.PI / 4, 0]}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHover(true)
        document.body.style.cursor = "pointer"
      }}
      onPointerOut={() => {
        setHover(false)
        document.body.style.cursor = ""
      }}
      onClick={(e) => {
        e.stopPropagation()
        onSelect()
      }}
    >
      {/* translucent column showing the week's highest value */}
      <mesh position={[0, base + full / 2, 0]}>
        <boxGeometry args={[side, full, side]} />
        <meshStandardMaterial color="#e8f2ec" emissive="#dcebe2" emissiveIntensity={0.85} transparent opacity={0.75} roughness={0.4} depthWrite={false} side={THREE.BackSide} />
      </mesh>
      <mesh ref={fill} scale={[0.86, 1, 0.86]}>
        <boxGeometry args={[side, 1, side]} />
        <meshStandardMaterial
          color={empty ? "#c9d8d0" : color}
          roughness={0.35}
          metalness={0.1}
          emissive={picked ? "#e58a3a" : "#000000"}
          emissiveIntensity={picked ? 0.25 : 0}
        />
      </mesh>
    </group>
  )
}
