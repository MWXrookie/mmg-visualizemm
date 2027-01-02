import { useEffect, useRef } from 'react'


export function prefersReducedMotion() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

// Shared animation loop: runs only while the element is on screen and the tab is visible.
// step(dt, time) returns true while it still needs frames; call wake() to resume.
export function useDecorLoop(ref, step) {
  const stepRef = useRef(step)
  stepRef.current = step
  const wakeRef = useRef(() => {})
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    let raf = 0
    let last = 0
    let visible = true
    const frame = (now) => {
      raf = 0
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60
      last = now
      const more = stepRef.current(dt, now)
      if (more && visible && !document.hidden) raf = requestAnimationFrame(frame)
      else last = 0
    }
    const wake = () => {
      if (!raf && visible && !document.hidden) {
        last = 0
        raf = requestAnimationFrame(frame)
      }
    }
    wakeRef.current = wake
    let io
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver((entries) => {
        visible = entries.some((e) => e.isIntersecting)
        if (visible) wake()
      })
      io.observe(el)
    }
    const onVisibility = () => { if (!document.hidden) wake() }
    document.addEventListener('visibilitychange', onVisibility)
    wake()
    return () => {
      if (raf) cancelAnimationFrame(raf)
      io?.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      wakeRef.current = () => {}
    }
  }, [ref])
  return wakeRef
}

// Pointer drag with click detection. Drags and clicks never reach a parent link or button.
export function useOrnamentPointer(handlers) {
  const h = useRef(handlers)
  h.current = handlers
  const state = useRef(null)
  return {
    onPointerDown(ev) {
      if (ev.pointerType === 'mouse' && ev.button !== 0) return
      ev.stopPropagation()
      ev.preventDefault()
      ev.currentTarget.setPointerCapture?.(ev.pointerId)
      state.current = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, sx: ev.clientX, sy: ev.clientY, moved: false }
      h.current.onStart?.(ev)
    },
    onPointerMove(ev) {
      const s = state.current
      if (!s || s.id !== ev.pointerId) {
        if (!s) h.current.onHover?.(ev)
        return
      }
      ev.stopPropagation()
      const dx = ev.clientX - s.x
      const dy = ev.clientY - s.y
      if (!s.moved && Math.hypot(ev.clientX - s.sx, ev.clientY - s.sy) > 4) s.moved = true
      s.x = ev.clientX
      s.y = ev.clientY
      if (s.moved) h.current.onDrag?.(dx, dy, ev)
    },
    onPointerUp(ev) {
      const s = state.current
      if (!s || s.id !== ev.pointerId) return
      ev.stopPropagation()
      ev.preventDefault()
      state.current = null
      try { ev.currentTarget.releasePointerCapture?.(ev.pointerId) } catch { /* already released */ }
      if (s.moved) h.current.onRelease?.(ev)
      else h.current.onTap?.(ev)
    },
    onPointerCancel(ev) {
      if (!state.current) return
      state.current = null
      h.current.onRelease?.(ev)
    },
    onPointerLeave(ev) { if (!state.current) h.current.onHoverEnd?.(ev) },
    onClick(ev) { ev.preventDefault(); ev.stopPropagation() },
    onDoubleClick(ev) { ev.stopPropagation() },
    onDragStart(ev) { ev.preventDefault() },
  }
}
