import { describe, it, expect } from 'vitest'
import { computeSegmentRefund, completedRefundCap } from './refund'
const seg = (status:string, share:number, start:string, end:string)=>({status,customer_price_share:share,starts_at:start,ends_at:end})
describe('refund per segmen', ()=>{
  const now = new Date('2026-12-26T12:00:00Z').getTime()
  it('belum mulai refund penuh semua segmen', ()=>{
    expect(computeSegmentRefund([seg('menunggu_mitra',119000,'2026-12-27T01:00:00Z','2026-12-27T09:00:00Z')],now)).toBe(119000)})
  it('segmen selesai dibayar penuh, sisanya refund', ()=>{
    expect(computeSegmentRefund([
      seg('selesai',113333,'2026-12-26T01:00:00Z','2026-12-26T09:00:00Z'),
      seg('menunggu_mitra',56667,'2026-12-26T09:00:00Z','2026-12-26T13:00:00Z')],now)).toBe(56667)})
  it('segmen berjalan proporsional sisa waktu', ()=>{
    expect(computeSegmentRefund([seg('berlangsung',80000,'2026-12-26T08:00:00Z','2026-12-26T16:00:00Z')],now)).toBe(40000)})
  it('completed di luar 24 jam ditolak, di dalam plafon 50 persen', ()=>{
    expect(completedRefundCap(119000,'2026-12-24T00:00:00Z',now)).toBeNull()
    expect(completedRefundCap(119000,'2026-12-26T06:00:00Z',now)).toBe(59500)})
})
