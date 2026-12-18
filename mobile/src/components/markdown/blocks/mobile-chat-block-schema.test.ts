import { expect, it } from 'vitest'
import { chatBlockPreviewSchema } from './mobile-chat-block-schema'

it('checks the actual PNG dimensions before passing a preview to the native decoder', () => {
  const block = {
    name: 'Tile',
    width: 1,
    height: 1,
    png: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
  }
  expect(chatBlockPreviewSchema.safeParse(block).success).toBe(true)
  expect(chatBlockPreviewSchema.safeParse({ ...block, width: 2 }).success).toBe(false)
})

it('rejects runs that underreport UTF-8 bytes or mix image and text output', () => {
  const block = { name: 'Status', runs: [{ text: '✓', tone: 3, endByte: 3 }] }
  expect(chatBlockPreviewSchema.safeParse(block).success).toBe(true)
  expect(chatBlockPreviewSchema.safeParse({ ...block, png: 'data' }).success).toBe(false)
  expect(
    chatBlockPreviewSchema.safeParse({ name: 'Status', runs: [{ text: '✓', tone: 3, endByte: 1 }] })
      .success
  ).toBe(false)
})
