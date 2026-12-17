import { useRef } from 'react'
import type { GestureResponderEvent, View } from 'react-native'

// Wait for a horizontal gesture before taking the responder from a button.
// Native scrolling retains vertical pans. Only release commits a choice.
export function useScrub(
  width: number,
  height: number,
  follow: (index: number, x?: number) => void,
  hit: (x: number) => number,
  commit: (index: number) => void,
) {
  const ref = useRef<View>(null)
  const start = useRef<{
    id: string
    x: number
    y: number
    left?: number
    top?: number
    dragging: boolean
  } | null>(null)
  const indexAt = (e: GestureResponderEvent) => {
    const { pageX, pageY } = e.nativeEvent
    const origin = start.current
    if (
      origin?.left == null ||
      origin.top == null ||
      origin.id !== e.nativeEvent.identifier ||
      pageY < origin.top ||
      pageY > origin.top + height
    )
      return -1
    return hit(pageX - origin.left)
  }
  const cancel = () => {
    start.current = null
    follow(-1)
  }
  const drag = (event: GestureResponderEvent) => {
    const index = indexAt(event)
    if (index >= 0) follow(index, event.nativeEvent.pageX - start.current!.left!)
  }
  return {
    ref,
    collapsable: false,
    onTouchStart(e: GestureResponderEvent) {
      if (start.current || !width) return
      const { pageX: x, pageY: y, identifier: id } = e.nativeEvent
      const origin = { x, y, id, dragging: false }
      start.current = origin
      ref.current?.measure((_x, _y, _w, _h, left, top) => {
        if (start.current !== origin) return
        const index = hit(x - left)
        if (index < 0) {
          start.current = null
          return
        }
        Object.assign(origin, { left, top })
        follow(index)
      })
    },
    onTouchEnd(e: GestureResponderEvent) {
      const origin = start.current
      if (origin && origin.id === e.nativeEvent.identifier && !origin.dragging) cancel()
    },
    onTouchCancel: cancel,
    onMoveShouldSetResponderCapture(e: GestureResponderEvent) {
      const origin = start.current
      if (!origin || origin.id !== e.nativeEvent.identifier || origin.left == null) return false
      const dx = Math.abs(e.nativeEvent.pageX - origin.x)
      return dx > 6 && dx > Math.abs(e.nativeEvent.pageY - origin.y)
    },
    onResponderGrant(e: GestureResponderEvent) {
      if (start.current) start.current.dragging = true
      drag(e)
    },
    onResponderMove: drag,
    onResponderRelease(e: GestureResponderEvent) {
      const index = indexAt(e)
      cancel()
      if (index >= 0) commit(index)
    },
    onResponderTerminate: cancel,
    onResponderTerminationRequest: () => false,
  }
}
