import { describe, it, expect } from 'vitest'
import { hasSegmentConflict } from './segmentConflict'
const w=(s:string,e:string)=>({starts_at:s,ends_at:e})
describe('bentrok segmen',()=>{
  it('irisan ditolak',()=>expect(hasSegmentConflict([w('2026-12-26T01:00:00Z','2026-12-26T09:00:00Z')],[w('2026-12-26T08:00:00Z','2026-12-26T12:00:00Z')])).toBe(true))
  it('bersentuhan di ujung shift boleh',()=>expect(hasSegmentConflict([w('2026-12-26T01:00:00Z','2026-12-26T09:00:00Z')],[w('2026-12-26T09:00:00Z','2026-12-26T13:00:00Z')])).toBe(false))
})
