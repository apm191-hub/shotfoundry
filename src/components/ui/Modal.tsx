import { useEffect, useRef, type ReactNode } from 'react'
import { cx } from '../../lib/cx'

interface ModalProps {
  open: boolean
  onClose: () => void
  /** Id of the element that titles the dialog. */
  labelledBy: string
  children: ReactNode
  className?: string
}

/** A modal dialog: a sheet from the bottom on phones, a centered card on larger screens. */
export function Modal({ open, onClose, labelledBy, children, className }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    else if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      onClose={onClose}
      onClick={(event) => {
        // Only the backdrop reports the dialog itself as the click target.
        if (event.target === event.currentTarget) onClose()
      }}
      className={cx(
        'fixed inset-0 m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[1.75rem] border border-b-0 border-line-strong bg-surface text-ink shadow-[0_24px_80px_rgb(0_0_0/0.6)] open:animate-sheet',
        'sm:m-auto sm:max-w-xl sm:rounded-[1.75rem] sm:border-b sm:open:animate-pop',
        className,
      )}
    >
      {open ? children : null}
    </dialog>
  )
}
