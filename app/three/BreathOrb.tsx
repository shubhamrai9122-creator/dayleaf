"use client"
import { useRef } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import { MeshDistortMaterial, Sparkles } from "@react-three/drei"
import * as THREE from "three"

const ease = (x: number) => 0.5 - Math.cos(Math.PI * x) / 2

/** A soft 3D orb that inhales for four seconds and exhales for four. */
export default function BreathOrb({
  elapsed,
  playing,
  still,
}: {
  /** Seconds of the minute already completed. */
  elapsed: number
  playing: boolean
  still?: boolean
}) {
  return (
    <Canvas
      className="canvas3d"
      dpr={[1, 2]}
      frameloop={still ? "demand" : "always"}
      camera={{ position: [0, 0, 4.2], fov: 40 }}
      gl={{ antialias: true, alpha: true }}
    >
      <ambientLight intensity={0.7} />
      <pointLight position={[3, 3, 4]} intensity={40} color="#fff6dc" />
      <pointLight position={[-3, -2, 2]} intensity={18} color="#8fe0b8" />
      <Orb elapsed={elapsed} playing={playing} still={still} />
      {!still && <Sparkles count={26} scale={3.4} size={2.4} speed={playing ? 0.6 : 0.2} color="#bff0d4" />}
    </Canvas>
  )
}

function Orb({ elapsed, playing, still }: { elapsed: number; playing: boolean; still?: boolean }) {
  const mesh = useRef<THREE.Mesh>(null)
  const clock = useRef(elapsed)
  const color = useRef(new THREE.Color())
  const calm = new THREE.Color("#9fdcbc"),
    full = new THREE.Color("#5fbf91")
  useFrame((_, dt) => {
    // Advance a smooth clock, re-syncing with the timer whenever they drift apart.
    if (playing) clock.current += dt
    if (Math.abs(clock.current - elapsed) > 1.2 || (!playing && elapsed === 0)) clock.current = elapsed
    const p = (clock.current % 8) / 8
    const breath = playing || elapsed ? (p < 0.5 ? ease(p * 2) : ease(2 - p * 2)) : 0.35
    const m = mesh.current
    if (!m) return
    const s = 0.82 + breath * 0.34
    m.scale.setScalar(still ? 1 : s)
    if (!still) m.rotation.y += dt * 0.25
    color.current.copy(calm).lerp(full, breath)
    const mat = m.material as THREE.MeshStandardMaterial
    mat.color.copy(color.current)
  })
  return (
    <mesh ref={mesh}>
      <icosahedronGeometry args={[1, 24]} />
      <MeshDistortMaterial
        distort={still ? 0 : playing ? 0.32 : 0.18}
        speed={playing ? 1.6 : 0.8}
        roughness={0.18}
        metalness={0.05}
        color="#9fdcbc"
      />
    </mesh>
  )
}
