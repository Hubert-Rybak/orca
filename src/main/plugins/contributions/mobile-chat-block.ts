import { PrioritySemaphore } from '../../../shared/concurrency/priority-semaphore'
import type { ChatBlockInput, ChatBlockRun } from '../../../shared/native-chat/plugin-chat-block'
import {
  currentWorkerEntryLayout,
  resolveWorkerThreadEntryPath
} from '../../worker-threads/worker-thread-entry-path'
import { spawnWorkerThread } from '../../worker-threads/worker-thread-spawn'
import type { ValidDiscoveredPlugin } from '../discovery/plugin-discovery'
import type { PluginService } from '../plugin-service'
import { readApprovedChatBlock } from './plugin-chat-block'

type BlockService = Pick<
  PluginService,
  'getDiscovered' | 'isApprovedPlugin' | 'findApprovedPlugin' | 'activationError' | 'workerState'
>
type Preview = { runs: ChatBlockRun[] } | { png: string; width: number; height: number }
const slots = new PrioritySemaphore(2)

/** A collision disables the language regardless of discovery order. Never expose the plugin list. */
export function mobileChatBlockOwners(service: BlockService): Map<string, ValidDiscoveredPlugin> {
  const owners = new Map<string, ValidDiscoveredPlugin>()
  const seen = new Set<string>()
  for (const plugin of service.getDiscovered()) {
    if (
      'error' in plugin ||
      !plugin.manifest.contributes.chatBlocks.length ||
      !service.isApprovedPlugin(plugin) ||
      service.activationError(plugin.pluginKey) ||
      service.workerState(plugin.pluginKey).state === 'errored'
    ) {
      continue
    }
    for (const { language } of plugin.manifest.contributes.chatBlocks) {
      if (seen.has(language)) {
        owners.delete(language)
      } else {
        seen.add(language)
        owners.set(language, plugin)
      }
    }
  }
  return owners
}

function runWorker(input: ChatBlockInput, signal: AbortSignal): Promise<Preview | null> {
  const path = resolveWorkerThreadEntryPath(
    currentWorkerEntryLayout(__dirname),
    'plugin-chat-block-worker-entry.js'
  )
  const worker = spawnWorkerThread(path, { name: 'orca-plugin-chat-block', workerData: input })
  return new Promise<Preview | null>((resolve) => {
    function abort(): void {
      resolve(null)
    }
    signal.addEventListener('abort', abort, { once: true })
    worker.once('message', resolve)
    worker.once('error', abort)
    worker.once('exit', abort)
    worker.once('exit', () => signal.removeEventListener('abort', abort))
  }).finally(() => worker.terminate())
}

export async function renderMobileChatBlock(
  service: BlockService,
  request: Omit<ChatBlockInput, 'module'>,
  signal?: AbortSignal
): Promise<(Preview & { name: string }) | null> {
  if (slots.pendingCount >= 8 || Buffer.byteLength(request.source) > 65536) {
    return null
  }
  const timeout = AbortSignal.timeout(2000)
  const deadline = signal ? AbortSignal.any([signal, timeout]) : timeout
  const release = await slots.acquire(0, deadline).catch(() => null)
  if (!release) {
    return null
  }
  try {
    const owner = mobileChatBlockOwners(service).get(request.language)
    if (!owner) {
      return null
    }
    const module = await readApprovedChatBlock(service, owner.pluginKey, request.language)
    if (
      !module ||
      deadline.aborted ||
      mobileChatBlockOwners(service).get(request.language) !== owner
    ) {
      return null
    }
    const value = await runWorker({ ...request, module }, deadline)
    return value &&
      !deadline.aborted &&
      mobileChatBlockOwners(service).get(request.language) === owner
      ? { ...value, name: owner.manifest.name }
      : null
  } catch {
    return null
  } finally {
    release()
  }
}
