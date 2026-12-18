import { NativeChatRenderBlock } from '../../../../../shared/rpc-contract/native-chat/native-chat-params'
import { defineMethod, notShared } from '../../core'
import { ensurePluginRuntimeForRpc, getPluginServiceForRpc } from '../plugins/plugin-rpc-slots'

async function approvedHost() {
  await ensurePluginRuntimeForRpc()
  const service = getPluginServiceForRpc()
  if (!service?.options.isPluginSystemEnabled()) {
    return null
  }
  await service.whenReady()
  return service
}

export const CHAT_BLOCK_METHODS = [
  defineMethod({
    name: 'nativeChat.blockLanguages',
    ...notShared('workspace'),
    params: null,
    handler: async (_params, { clientKind }) => {
      const service = clientKind === 'mobile' ? await approvedHost() : null
      if (!service) {
        return { languages: [] }
      }
      const { mobileChatBlockOwners } =
        await import('../../../../plugins/contributions/mobile-chat-block')
      return { languages: [...mobileChatBlockOwners(service).keys()] }
    }
  }),
  defineMethod({
    name: 'nativeChat.renderBlock',
    ...notShared('workspace'),
    params: NativeChatRenderBlock,
    handler: async (params, { clientKind, signal }) => {
      const service = clientKind === 'mobile' ? await approvedHost() : null
      if (!service) {
        return null
      }
      const { renderMobileChatBlock } =
        await import('../../../../plugins/contributions/mobile-chat-block')
      return renderMobileChatBlock(service, params, signal)
    }
  })
]
