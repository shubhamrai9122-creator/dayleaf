"use client"
import { Component, lazy, Suspense, useEffect, useState, useSyncExternalStore, type ReactNode } from "react"

// three.js is loaded only when a scene is first shown, so the journal opens fast.
export const HeroScene = lazy(() => import("./HeroScene"))
export const BreathOrb = lazy(() => import("./BreathOrb"))
export const WeekBars = lazy(() => import("./WeekBars"))
export type { BarLayout } from "./WeekBars"

const KEY = "dayleaf:3d"
const listeners = new Set<() => void>()
const read = () => {
  try {
    return localStorage.getItem(KEY) !== "off"
  } catch {
    return true
  }
}

/** The person's choice of 3D scenes, saved on this device. */
export function use3DSetting() {
  const on = useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    read,
    () => false,
  )
  const set = (v: boolean) => {
    try {
      localStorage.setItem(KEY, v ? "on" : "off")
    } catch {}
    listeners.forEach((l) => l())
  }
  return [on, set] as const
}

let webgl: boolean | undefined
function hasWebGL() {
  if (webgl === undefined) {
    try {
      const c = document.createElement("canvas")
      webgl = !!(c.getContext("webgl2") || c.getContext("webgl"))
    } catch {
      webgl = false
    }
  }
  return webgl
}

/**
 * Whether to draw 3D scenes, and whether they should stay still because the
 * person prefers reduced motion.
 */
export function use3D() {
  const [on] = use3DSetting()
  const [env, setEnv] = useState({ ready: false, still: false })
  useEffect(() => {
    const q = matchMedia("(prefers-reduced-motion: reduce)")
    const sync = () => setEnv({ ready: hasWebGL(), still: q.matches })
    sync()
    q.addEventListener("change", sync)
    return () => q.removeEventListener("change", sync)
  }, [])
  return { enabled: on && env.ready, still: env.still }
}

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(e: unknown) {
    console.warn("3D scene unavailable, showing the flat version.", e)
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/** Renders a lazy 3D scene, falling back to flat content while loading or on error. */
export function Scene({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) {
  return (
    <Boundary fallback={fallback}>
      <Suspense fallback={fallback}>{children}</Suspense>
    </Boundary>
  )
}
