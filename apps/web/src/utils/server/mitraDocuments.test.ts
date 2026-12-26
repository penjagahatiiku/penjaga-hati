import { describe, it, expect } from 'vitest'
import { missingMitraRequirements } from './mitraDocuments'
const bank={bank_name:'BCA',bank_account_number:'123',bank_account_name:'A'}
describe('gerbang dokumen mitra',()=>{
  it('dokumen kosong ditolak dengan daftar kekurangan',()=>{
    expect(missingMitraRequirements([],bank)).toEqual(['KTP terverifikasi','Sertifikat pelatihan terverifikasi'])})
  it('pending tidak cukup, approved lengkap lolos',()=>{
    expect(missingMitraRequirements([{document_type:'ktp',verification_status:'pending'}],bank).length).toBe(2)
    expect(missingMitraRequirements([
      {document_type:'ktp',verification_status:'approved'},
      {document_type:'certificate',verification_status:'approved'}],bank)).toEqual([])})
  it('kedaluwarsa dan rekening kosong ditolak',()=>{
    expect(missingMitraRequirements([
      {document_type:'ktp',verification_status:'approved',expires_at:'2020-01-01'},
      {document_type:'certificate',verification_status:'approved'}],{})).toContain('Rekening bank lengkap')})
})
