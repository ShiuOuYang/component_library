import { describe, expect, it } from 'vitest'
import { fileExtension, fileKind, isSafeFileUrl } from '@/components/library/shared/fileType'

describe('fileType', () => {
  it('fileExtension：小寫、不含點；隱藏檔與沒有副檔名回傳空字串', () => {
    expect(fileExtension('規格書.PDF')).toBe('pdf')
    expect(fileExtension('C:\\data\\lot.2024.xlsx')).toBe('xlsx')
    expect(fileExtension('README')).toBe('')
    expect(fileExtension('.gitignore')).toBe('')
  })

  it('fileKind：先看副檔名，再看 MIME', () => {
    expect(fileKind('photo.JPG')).toBe('image')
    expect(fileKind('report.pdf')).toBe('pdf')
    expect(fileKind('yield.csv')).toBe('sheet')
    expect(fileKind('8D.docx')).toBe('doc')
    expect(fileKind('review.pptx')).toBe('slide')
    expect(fileKind('logs.7z')).toBe('archive')
    expect(fileKind('fixture.step')).toBe('cad')
    expect(fileKind('blob', 'image/png')).toBe('image')
    expect(fileKind('download', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')).toBe('sheet')
    expect(fileKind('unknown.bin', 'application/octet-stream')).toBe('other')
  })

  it('isSafeFileUrl：擋 javascript: 與 data:，接受 blob:；縮圖另外接受 data:image（svg 除外）', () => {
    expect(isSafeFileUrl('https://files.example.com/a.pdf')).toBe(true)
    expect(isSafeFileUrl('/api/files/1')).toBe(true)
    expect(isSafeFileUrl('blob:https://app/123')).toBe(true)
    expect(isSafeFileUrl('javascript:alert(1)')).toBe(false)
    expect(isSafeFileUrl('data:image/png;base64,AAAA')).toBe(false)
    expect(isSafeFileUrl('data:image/png;base64,AAAA', 'image')).toBe(true)
    expect(isSafeFileUrl('data:image/svg+xml,<svg/>', 'image')).toBe(false)
    expect(isSafeFileUrl(undefined)).toBe(false)
  })
})
