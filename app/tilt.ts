"use client"
import type { PointerEvent } from "react"

/** Pointer handlers that give a card a gentle 3D tilt toward the cursor. */
export function useTilt(active: boolean, strength = 7) {
  if (!active) return {}
  return {
    onPointerMove(e: PointerEvent<HTMLElement>) {
      if (e.pointerType !== "mouse") return
      const el = e.currentTarget,
        r = el.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width - 0.5,
        y = (e.clientY - r.top) / r.height - 0.5
      el.style.setProperty("--rx", (-y * strength).toFixed(2) + "deg")
      el.style.setProperty("--ry", (x * strength).toFixed(2) + "deg")
      el.style.setProperty("--gx", ((x + 0.5) * 100).toFixed(1) + "%")
      el.style.setProperty("--gy", ((y + 0.5) * 100).toFixed(1) + "%")
      el.dataset.tilt = ""
    },
    onPointerLeave(e: PointerEvent<HTMLElement>) {
      const el = e.currentTarget
      el.style.setProperty("--rx", "0deg")
      el.style.setProperty("--ry", "0deg")
      delete el.dataset.tilt
    },
  }
}
