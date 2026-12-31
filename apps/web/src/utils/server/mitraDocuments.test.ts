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

import { isMitraVerified } from './mitraDocuments'
describe('label terverifikasi mitra',()=>{
  const lengkap=[
    {document_type:'ktp',verification_status:'approved'},
    {document_type:'certificate',verification_status:'approved'}]
  it('flag menyala tapi dokumen kosong TIDAK terverifikasi (kasus staging 31 Des)',()=>{
    expect(isMitraVerified(true,[],bank)).toBe(false)})
  it('flag menyala dan dokumen wajib approved = terverifikasi',()=>{
    expect(isMitraVerified(true,lengkap,bank)).toBe(true)})
  it('dokumen lengkap tapi flag mati = belum terverifikasi',()=>{
    expect(isMitraVerified(false,lengkap,bank)).toBe(false)
    expect(isMitraVerified(null,lengkap,bank)).toBe(false)})
  it('dokumen kedaluwarsa mencabut label meski flag menyala',()=>{
    expect(isMitraVerified(true,[
      {document_type:'ktp',verification_status:'approved',expires_at:'2020-01-01'},
      {document_type:'certificate',verification_status:'approved'}],bank)).toBe(false)})
})
