import { parentPort, workerData } from 'node:worker_threads'
import { renderChatBlock, type ChatBlockInput } from '../../../shared/native-chat/plugin-chat-block'
import { encodePngRgba } from '../../browser/cdp/commands/cdp-png-codec'

async function preview(input: ChatBlockInput) {
  const value = await renderChatBlock(input)
  if ('runs' in value) {
    return value
  }
  const { width, height, rgba } = value.image
  const png = encodePngRgba(width, height, rgba)
  // Keep the base64 result inside one mobile bridge frame, including its envelope.
  if (png.length > 384 * 1024) {
    return null
  }
  return { png: Buffer.from(png).toString('base64'), width, height }
}

void preview(workerData).then(
  (result) => parentPort?.postMessage(result),
  () => parentPort?.postMessage(null)
)
