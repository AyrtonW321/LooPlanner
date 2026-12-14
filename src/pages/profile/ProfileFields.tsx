import { labelText } from "../../lib/ui"

/** Inline editable text field: locked until the pencil is clicked. */
export function EditableField({
  label,
  id,
  editing,
  onEdit,
  children,
}: {
  label: string
  id: string
  editing: boolean
  onEdit: () => void
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className={labelText}>{label}</label>
      <div className="group relative">
        {children}
        {!editing && (
          <button
            type="button"
            onClick={onEdit}
            className="absolute right-2.5 top-1/2 flex -translate-y-1/2 items-center justify-center rounded-md border border-border bg-muted p-1.5 text-mist opacity-0 backdrop-blur-md transition hover:text-gold group-hover:opacity-100 focus:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
            aria-label={`Edit ${label}`}
            title={`Edit ${label}`}
          >
            <svg className="h-3 w-3" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <path d="M11.013 1.427a1.75 1.75 0 0 1 2.474 0l1.086 1.086a1.75 1.75 0 0 1 0 2.474l-8.61 8.61c-.21.21-.47.364-.756.445l-3.251.93a.75.75 0 0 1-.927-.928l.929-3.25c.081-.286.235-.547.445-.758l8.61-8.61zm1.414 1.06a.25.25 0 0 0-.354 0L10.811 3.75l1.439 1.44 1.263-1.263a.25.25 0 0 0 0-.354l-1.086-1.086zM11.189 6.23 9.75 4.79l-6.286 6.287a.25.25 0 0 0-.064.108l-.558 1.953 1.953-.558a.25.25 0 0 0 .108-.064L11.189 6.23z" />
            </svg>
          </button>
        )}
      </div>
    </div>
  )
}

/** A read-only labelled row used in the collapsed settings summary. */
export function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-border py-3 last:border-0">
      <span className="text-sm text-ash">{label}</span>
      <span className="text-sm font-medium text-bone">{value || "—"}</span>
    </div>
  )
}
