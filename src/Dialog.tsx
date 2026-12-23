import type { MouseEvent, ReactNode, RefObject } from 'react'

interface Props {
  ref: RefObject<HTMLDialogElement | null>
  title: string
  children: ReactNode
}

export function Dialog({ ref, title, children }: Props) {
  // Selve <dialog> treffes bare når man klikker utenfor innholdet.
  const closeOnBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) event.currentTarget.close()
  }

  return (
    <dialog ref={ref} aria-label={title} onClick={closeOnBackdrop}>
      <div>
        <header>
          <h2>{title}</h2>
          <button type="button" aria-label="Lukk" onClick={() => ref.current?.close()}>✕</button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
