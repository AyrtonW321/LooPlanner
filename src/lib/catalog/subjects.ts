export type Subject = { code: string; name: string }

/** The API lists some subjects twice; keep the first of each code, sorted by code. */
export function uniqueSubjects(subjects: readonly Subject[]): Subject[] {
  const byCode = new Map<string, Subject>()
  for (const subject of subjects) if (!byCode.has(subject.code)) byCode.set(subject.code, subject)
  return [...byCode.values()].sort((a, b) => a.code.localeCompare(b.code))
}
