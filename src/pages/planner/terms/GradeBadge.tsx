import { isFailing } from "../../../lib/data/completed"

/** Grade / pass-fail chip for a course occurrence in a completed term. */
export default function GradeBadge({ grade }: { grade: number | null | undefined }) {
  if (grade === undefined)
    return <span className="flex-shrink-0 rounded border border-gold/40 bg-gold/10 px-1.5 text-[10px] text-gold">grade?</span>
  if (grade === null)
    return <span className="flex-shrink-0 rounded border border-border bg-muted px-1.5 text-[10px] text-fog">CR</span>
  if (isFailing(grade))
    return <span className="flex-shrink-0 rounded border border-red-500/40 bg-red-500/10 px-1.5 text-[10px] font-semibold text-red-300">{grade}% · Fail</span>
  return <span className="flex-shrink-0 rounded border border-green-500/40 bg-green-500/10 px-1.5 text-[10px] text-green-300">{grade}%</span>
}
