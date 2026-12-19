import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover"
import { popoverSurface } from "../lib/ui"

type Props = {
  codes: string[]
}

/** Small "→N" badge that opens a list of the courses this one leads to. */
export default function LeadsToPopover({ codes }: Props) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        title="Courses this leads to"
        aria-label={`Courses this leads to (${codes.length})`}
        className={`inline-flex min-h-6 min-w-6 flex-shrink-0 items-center justify-center rounded-full border px-1.5 text-[10px] transition ${
          open
            ? "border-gold/40 bg-gold/10 text-amber-950 dark:text-gold"
            : "border-border bg-muted text-mist hover:border-gold/30 hover:text-gold"
        }`}
      >
        →{codes.length}
      </PopoverTrigger>
      <PopoverContent align="start" className={`${popoverSurface} w-auto min-w-[8rem] p-0`}>
        <p className="border-b border-border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-ash">
          Leads to
        </p>
        {codes.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => {
              setOpen(false)
              navigate(`/app/courses/${encodeURIComponent(c)}`)
            }}
            className="block w-full px-3 py-1.5 text-left font-mono text-xs font-bold text-gold transition hover:bg-muted"
          >
            {c}
          </button>
        ))}
      </PopoverContent>
    </Popover>
  )
}
