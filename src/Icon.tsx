const PATHS = {
  share: 'M21 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM9 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm12 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM8.6 10.5l6.8-4m-6.8 7 6.8 4',
  save: 'M5 3h11l3 3v15H5zM8 3v5h7V3M8 21v-7h8v7',
  open: 'M3 19V5h6l2 3h10v11z',
  trash: 'M4 7h16M10 3h4M6 7l1 14h10l1-14M10 11v6m4-6v6',
}

export const Icon = ({ name }: { name: keyof typeof PATHS }) => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d={PATHS[name]} />
  </svg>
)
