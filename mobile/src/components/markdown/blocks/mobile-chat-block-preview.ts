import { createContext, useContext, useEffect, useState } from 'react'
import * as z from 'zod'
import { PrioritySemaphore } from '../../../../../src/shared/concurrency/priority-semaphore'
import { getUtf8ByteLength } from '../../../../../src/shared/text/utf8-byte-limits'
import { chatBlockPreviewSchema, type MobileBlockPreview } from './mobile-chat-block-schema'
export type { MobileBlockPreview } from './mobile-chat-block-schema'
import type { RpcClient } from '../../../transport/rpc/rpc-client-contract'
import { bindDeferredRpcOperation, defineRpcOperation } from '../../../transport/rpc/rpc-operation'
import { rpcResultVariant } from '../../../transport/rpc/rpc-operation-result-reader'
import { useMobileColorScheme } from '../../../theme/use-mobile-color-scheme'

export const ChatBlockClientContext = createContext<RpcClient | undefined>(undefined)

const lookup = bindDeferredRpcOperation(
  defineRpcOperation({
    name: 'native-chat.block-languages',
    method: 'nativeChat.blockLanguages',
    acceptance: 'object-result-or-null',
    barrier: 'after-caller-barrier',
    read: rpcResultVariant(
      'block-languages',
      z.object({ languages: z.array(z.string().regex(/^[a-z][a-z0-9-]{0,31}$/)).max(1024) })
    )
  })
)

const render = bindDeferredRpcOperation(
  defineRpcOperation({
    name: 'native-chat.render-block',
    method: 'nativeChat.renderBlock',
    acceptance: 'object-result-or-null',
    barrier: 'after-caller-barrier',
    read: rpcResultVariant('chat-block-preview', chatBlockPreviewSchema)
  })
)

const options = { timeoutMs: 5000, failWhenDisconnected: true, budgetSpansConnect: true }
const slots = new PrioritySemaphore(2)
const catalogs = new WeakMap<
  RpcClient,
  { connectedAt: number | null; expires: number; languages: Promise<Set<string>> }
>()

// A restored transcript shares one language probe. Do not send unmatched code to the host.
function languages(client: RpcClient): Promise<Set<string>> {
  const current = catalogs.get(client)
  const connectedAt = client.getLastConnectedAt()
  if (current && current.connectedAt === connectedAt && current.expires > Date.now()) {
    return current.languages
  }
  const languages = lookup
    .request(client, null, options)
    .then((reply) => new Set(lookup.interpret(reply)?.languages))
  catalogs.set(client, { connectedAt, expires: Date.now() + 30000, languages })
  return languages
}

async function readBlockPreview(
  client: RpcClient,
  language: string,
  source: string,
  dark: boolean,
  signal: AbortSignal
) {
  if (!(await languages(client)).has(language)) {
    return null
  }
  const release = await slots.acquire(0, signal)
  try {
    if (signal.aborted) {
      return null
    }
    const reply = await render.request(client, { language, source, dark }, options)
    return signal.aborted ? null : render.interpret(reply)
  } finally {
    release()
  }
}

export function useChatBlockPreview(
  tag: string | undefined,
  source: string
): MobileBlockPreview | null {
  const client = useContext(ChatBlockClientContext)
  const dark = useMobileColorScheme() === 'dark'
  const language = tag?.toLowerCase()
  const [result, setResult] = useState<{
    client: RpcClient
    language: string
    source: string
    dark: boolean
    value: MobileBlockPreview | null
  }>()
  useEffect(() => {
    if (
      !client ||
      !language ||
      !source ||
      source.length > 65536 ||
      getUtf8ByteLength(source) > 65536
    ) {
      return
    }
    let controller: AbortController | undefined
    const refresh = () => {
      controller?.abort()
      setResult(undefined)
      if (client.getState() !== 'connected') {
        return
      }
      controller = new AbortController()
      const { signal } = controller
      void readBlockPreview(client, language, source, dark, signal)
        .then((value) => {
          if (!signal.aborted) {
            setResult({ client, language, source, dark, value })
          }
        })
        .catch(() => {})
    }
    refresh()
    const unsubscribe = client.onStateChange(refresh)
    return () => {
      controller?.abort()
      unsubscribe()
    }
  }, [client, language, source, dark])
  return result &&
    result.client === client &&
    result.language === language &&
    result.source === source &&
    result.dark === dark
    ? result.value
    : null
}
