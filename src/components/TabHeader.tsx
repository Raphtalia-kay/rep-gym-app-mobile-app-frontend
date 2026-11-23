import { View, Text, TouchableOpacity } from 'react-native'
import { useTheme } from '@/context/theme'
import type { ReactNode } from 'react'

type Props = {
  icon: ReactNode
  title: string
  subtitle: string
  onSubtitlePress?: () => void
  right?: ReactNode
}

export default function TabHeader({ icon, title, subtitle, onSubtitlePress, right }: Props) {
  const { colors } = useTheme()
  return (
    <View style={{
      flexDirection: 'row', alignItems: 'center',
      paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16,
    }}>
      <View style={{
        width: 44, height: 44, borderRadius: 12,
        backgroundColor: colors.accentBg,
        alignItems: 'center', justifyContent: 'center',
        marginRight: 12,
      }}>
        {icon}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 20, fontWeight: '800', color: colors.textPrimary, letterSpacing: 0.2 }}>
          {title}
        </Text>
        {onSubtitlePress ? (
          <TouchableOpacity onPress={onSubtitlePress} activeOpacity={0.7}>
            <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 2 }}>
              {subtitle}
            </Text>
          </TouchableOpacity>
        ) : (
          <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 2 }}>
            {subtitle}
          </Text>
        )}
      </View>
      {right}
    </View>
  )
}
