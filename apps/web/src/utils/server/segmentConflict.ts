export type SegmentWindow = { starts_at: string; ends_at: string }
/** Bentrok segmen: irisan waktu nyata, ujung yang bersentuhan tidak bentrok. */
export function hasSegmentConflict(target: SegmentWindow[], existing: SegmentWindow[]): boolean {
  return target.some(t => existing.some(e =>
    new Date(t.starts_at).getTime() < new Date(e.ends_at).getTime() &&
    new Date(e.starts_at).getTime() < new Date(t.ends_at).getTime()))
}
