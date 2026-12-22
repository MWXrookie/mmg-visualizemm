import { useEffect, useRef } from 'react'

/**
 * 遮罩弹窗的关闭方式：按 Esc 关闭；只有在遮罩上按下并松开才关闭。
 * 在输入框里拖选文字、松手落到遮罩上时不会误关弹窗而丢掉输入。
 */
export function useModalDismiss(open, close) {
  const closeRef = useRef(close)
  closeRef.current = close
  const pressed = useRef(false)
  useEffect(() => {
    if (!open) return
    const onKey = (event) => {
      if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented) return
      event.preventDefault()
      closeRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  return {
    onMouseDown: (event) => { pressed.current = event.target === event.currentTarget },
    onClick: (event) => {
      if (pressed.current && event.target === event.currentTarget) closeRef.current()
      pressed.current = false
    },
  }
}
