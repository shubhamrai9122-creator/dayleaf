"use client"
import { useMemo, useRef, useState } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { Float, Sparkles, ContactShadows, Environment, Lightformer } from "@react-three/drei"
import * as THREE from "three"

// Colours of what fills each katori: breakfast poha, lunch dal, evening chai, dinner sabzi.
const FILLS = ["#f2c94c", "#e3a530", "#b9773f", "#6aa84f"]
const BRASS = "#d6a84e"

export type HeroProps = {
  /** Which of the four meal slots have a logged entry today. */
  filled: boolean[]
  /** Share of daily habits completed, 0 to 1. */
  habits: number
  /** Opens the meal logger when the plate is clicked. */
  onPlate?: () => void
  still?: boolean
}

export default function HeroScene({ filled, habits, onPlate, still }: HeroProps) {
  return (
    <Canvas
      className="canvas3d"
      dpr={[1, 1.75]}
      frameloop={still ? "demand" : "always"}
      camera={{ position: [0, 2.1, 7], fov: 38 }}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      shadows
    >
      <hemisphereLight args={["#fff8e6", "#7fbf95", 1.05]} />
      <directionalLight
        position={[5, 7, 4]}
        intensity={1.7}
        color="#fff2d0"
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      {/* Built from light panels on the device, so no HDR file is downloaded. */}
      <Environment resolution={128} frames={1}>
        <Lightformer intensity={2.2} position={[0, 5, 2]} scale={[10, 4, 1]} color="#fff4d6" />
        <Lightformer intensity={1.2} position={[-5, 1, 3]} scale={[4, 6, 1]} color="#d8f6e6" />
        <Lightformer intensity={0.8} position={[5, 0, -3]} scale={[6, 3, 1]} color="#ffe3a8" />
        <Lightformer intensity={0.6} position={[0, -4, 0]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} color="#8fcf9f" />
      </Environment>
      <fog attach="fog" args={["#d9f4e6", 9, 26]} />
      <Rig still={still} />
      <Sun />
      <Hills />
      <Leaves count={34} still={still} />
      <Thali filled={filled} onPlate={onPlate} still={still} />
      <Sparkles
        count={8 + Math.round(habits * 34)}
        scale={[14, 4, 4]}
        position={[2, 1.6, 0]}
        size={3.2}
        speed={still ? 0 : 0.35}
        color="#ffe7a1"
      />
    </Canvas>
  )
}

/** Gentle parallax that follows the pointer. */
function Rig({ still }: { still?: boolean }) {
  const look = useMemo(() => new THREE.Vector3(0, 0.5, 0), [])
  useFrame(({ camera, pointer }, dt) => {
    if (still) return
    const k = 1 - Math.pow(0.04, dt)
    camera.position.x += (pointer.x * 0.7 - camera.position.x) * k
    camera.position.y += (2.1 + pointer.y * 0.35 - camera.position.y) * k
    camera.lookAt(look)
  })
  return null
}

function Sun() {
  const { viewport } = useThree()
  return (
    <mesh position={[viewport.width * 0.42, 3.4, -9]}>
      <sphereGeometry args={[1.1, 32, 32]} />
      <meshBasicMaterial color="#ffd979" toneMapped={false} />
    </mesh>
  )
}

/** Low-poly rolling hills with height-tinted vertex colours. */
function Hills() {
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(44, 24, 90, 48)
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position
    const colors: number[] = []
    const low = new THREE.Color("#4f9e6f"),
      high = new THREE.Color("#b9e2a0"),
      c = new THREE.Color()
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        z = pos.getZ(i)
      const back = THREE.MathUtils.smoothstep(-z, -2, 10)
      const h =
        (Math.sin(x * 0.35 + 1.3) * 0.9 + Math.sin(x * 0.9 + z * 0.4) * 0.35 + Math.cos(z * 0.6) * 0.3) *
          (0.4 + back * 1.6) +
        back * 1.8
      pos.setY(i, h - 1.3)
      c.copy(low).lerp(high, THREE.MathUtils.clamp((h + 0.6) / 3.4, 0, 1))
      colors.push(c.r, c.g, c.b)
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3))
    g.computeVertexNormals()
    return g
  }, [])
  return (
    <mesh geometry={geometry} position={[0, 0, -6]} receiveShadow>
      <meshStandardMaterial vertexColors flatShading roughness={0.95} />
    </mesh>
  )
}

/** Drifting leaves, drawn as one instanced mesh. */
function Leaves({ count, still }: { count: number; still?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const geometry = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(0, -0.16)
    s.bezierCurveTo(0.13, -0.08, 0.12, 0.1, 0, 0.18)
    s.bezierCurveTo(-0.12, 0.1, -0.13, -0.08, 0, -0.16)
    return new THREE.ShapeGeometry(s, 6)
  }, [])
  const seeds = useMemo(() => {
    // A fixed hash instead of Math.random keeps the layout pure and stable.
    let k = 0
    const random = () => {
      const v = Math.sin(++k * 12.9898 + 78.233) * 43758.5453
      return v - Math.floor(v)
    }
    return Array.from({ length: count }, (_, i) => ({
        x: (random() - 0.5) * 18,
        y: random() * 6 - 1,
        z: -random() * 6 + 1.5,
        speed: 0.18 + random() * 0.3,
        spin: (random() - 0.5) * 2.5,
        phase: random() * Math.PI * 2,
        scale: 0.7 + random() * 0.8,
        tint: i % 3,
      }))
  }, [count])
  const colors = useMemo(() => {
    const palette = ["#3f9b68", "#7cc28d", "#e0b54a"].map((h) => new THREE.Color(h))
    const arr = new Float32Array(count * 3)
    seeds.forEach((s, i) => palette[s.tint].toArray(arr, i * 3))
    return arr
  }, [seeds, count])
  const dummy = useMemo(() => new THREE.Object3D(), [])
  useFrame(({ clock }, dt) => {
    const mesh = ref.current
    if (!mesh) return
    const t = clock.elapsedTime
    seeds.forEach((s, i) => {
      if (!still) {
        s.y -= s.speed * dt
        if (s.y < -1.4) s.y = 5
      }
      dummy.position.set(s.x + Math.sin(t * 0.6 + s.phase) * 0.5, s.y, s.z)
      dummy.rotation.set(t * s.spin * 0.4 + s.phase, t * s.spin + s.phase, Math.sin(t + s.phase))
      dummy.scale.setScalar(s.scale)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, count]}>
      <instancedBufferAttribute attach="instanceColor" args={[colors, 3]} />
      <meshStandardMaterial side={THREE.DoubleSide} roughness={0.7} />
    </instancedMesh>
  )
}

/** A brass thali whose four katoris fill as meals are logged. */
function Thali({ filled, onPlate, still }: Pick<HeroProps, "filled" | "onPlate" | "still">) {
  const group = useRef<THREE.Group>(null)
  const [hover, setHover] = useState(false)
  const { viewport } = useThree()
  const narrow = viewport.aspect < 1.5
  const x = narrow ? viewport.width * 0.2 : Math.min(viewport.width * 0.26, 5.4)
  const scale = narrow ? 0.62 : 1
  useFrame((_, dt) => {
    const g = group.current
    if (!g) return
    if (!still) g.rotation.y += dt * (hover ? 0.6 : 0.16)
    const s = scale * (hover ? 1.06 : 1)
    g.scale.lerp(new THREE.Vector3(s, s, s), 1 - Math.pow(0.002, dt))
  })
  const bowls = [0, 1, 2, 3].map((i) => {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4
    return [Math.cos(a) * 0.98, 0.08, Math.sin(a) * 0.98] as const
  })
  return (
    <group position={[x, narrow ? -0.5 : 0.42, 0.6]} scale={0.92}>
      <Float speed={still ? 0 : 1.6} rotationIntensity={0.25} floatIntensity={0.6}>
        <group
          ref={group}
          rotation={[0.5, 0, -0.08]}
          onPointerOver={(e) => {
            e.stopPropagation()
            setHover(true)
            document.body.style.cursor = onPlate ? "pointer" : ""
          }}
          onPointerOut={() => {
            setHover(false)
            document.body.style.cursor = ""
          }}
          onClick={(e) => {
            e.stopPropagation()
            onPlate?.()
          }}
        >
          {/* plate and rim */}
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[1.7, 1.62, 0.09, 72]} />
            <meshStandardMaterial color={BRASS} metalness={0.85} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.7, 0.06, 16, 96]} />
            <meshStandardMaterial color="#e3ba63" metalness={0.9} roughness={0.22} />
          </mesh>
          {/* rice mound and roti in the centre */}
          <mesh position={[0, 0.1, 0]} scale={[0.55, 0.28, 0.55]} castShadow>
            <sphereGeometry args={[1, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#f6f1e3" roughness={0.9} />
          </mesh>
          <mesh position={[0.15, 0.13, 0.55]} rotation={[0.15, 0, -0.1]} castShadow>
            <cylinderGeometry args={[0.36, 0.36, 0.04, 40]} />
            <meshStandardMaterial color="#d9a86c" roughness={0.85} />
          </mesh>
          {bowls.map((p, i) => (
            <Katori key={i} position={p} color={FILLS[i]} full={filled[i]} still={still} />
          ))}
        </group>
      </Float>
      <ContactShadows position={[0, -1.1, 0]} opacity={0.22} scale={5} blur={3} far={2.5} color="#1f5a40" />
    </group>
  )
}

function Katori({
  position,
  color,
  full,
  still,
}: {
  position: readonly [number, number, number]
  color: string
  full: boolean
  still?: boolean
}) {
  const fill = useRef<THREE.Mesh>(null)
  const level = useRef(full ? 1 : 0)
  useFrame((_, dt) => {
    const target = full ? 1 : 0
    level.current = still ? target : level.current + (target - level.current) * (1 - Math.pow(0.01, dt))
    const m = fill.current
    if (!m) return
    const l = level.current
    // Fill surface rises inside the hemisphere; its radius follows the bowl wall.
    const depth = 0.3 * (1 - (0.15 + l * 0.75))
    m.position.y = 0.3 - depth
    m.scale.setScalar(Math.sqrt(Math.max(0.0001, 0.3 * 0.3 - depth * depth)) / 0.3)
    m.visible = l > 0.02
  })
  return (
    <group position={position}>
      <mesh rotation={[Math.PI, 0, 0]} position={[0, 0.3, 0]} castShadow>
        <sphereGeometry args={[0.3, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={BRASS} metalness={0.85} roughness={0.3} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={fill} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.3, 32]} />
        <meshStandardMaterial color={color} roughness={0.6} emissive={color} emissiveIntensity={0.12} />
      </mesh>
    </group>
  )
}
