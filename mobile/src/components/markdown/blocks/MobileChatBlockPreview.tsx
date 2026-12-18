import { Image, ScrollView, Text, View, type TextStyle, type StyleProp } from 'react-native'
import { spacing } from '../../../theme/mobile-theme'
import { useMobileColors } from '../../../theme/use-mobile-color-scheme'
import type { MobileBlockPreview } from './mobile-chat-block-preview'

export function MobileChatBlockPreview({
  preview,
  metrics,
  onError
}: {
  preview: MobileBlockPreview
  metrics: StyleProp<TextStyle>
  onError: () => void
}): React.JSX.Element {
  const colors = useMobileColors()
  const tones = [
    colors.textPrimary,
    colors.textMuted,
    colors.textPrimary,
    colors.statusGreen,
    colors.statusAmberText,
    colors.statusRed
  ]
  return (
    <View style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.md }}>
      {'runs' in preview ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Text selectable style={metrics}>
            {preview.runs.map((run) => (
              <Text
                key={run.endByte}
                style={{ color: tones[run.tone], fontWeight: run.tone === 2 ? '700' : undefined }}
              >
                {run.text}
              </Text>
            ))}
          </Text>
        </ScrollView>
      ) : (
        <Image
          source={{ uri: preview.uri }}
          accessibilityLabel={preview.name}
          onError={onError}
          resizeMode="contain"
          style={{ width: '100%', maxHeight: 400, aspectRatio: preview.width / preview.height }}
        />
      )}
    </View>
  )
}
