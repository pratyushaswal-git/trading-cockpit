import { useEffect, useReducer } from 'react'

export type ToastType = 'info' | 'success' | 'error'
export interface ToastItem {
  id: number
  msg: string
  type: ToastType
}

let items: ToastItem[] = []
const listeners = new Set<() => void>()
let seq = 0

function emit() {
  for (const l of listeners) l()
}

/** Fire a transient toast. Auto-dismisses after ~3.2s. */
export function toast(msg: string, type: ToastType = 'info') {
  const item: ToastItem = { id: ++seq, msg, type }
  items = [...items, item]
  emit()
  setTimeout(() => {
    items = items.filter((i) => i.id !== item.id)
    emit()
  }, 3200)
}

export function useToasts(): ToastItem[] {
  const [, force] = useReducer((x) => x + 1, 0)
  useEffect(() => {
    const l = () => force()
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  }, [])
  return items
}
