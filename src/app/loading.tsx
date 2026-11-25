import { View, ActivityIndicator, StyleSheet, Appearance } from 'react-native'

const dark = Appearance.getColorScheme() !== 'light'
const bg = dark ? '#0E1120' : '#FAFAFA'
const accent = '#C8893E'

export default function Loading() {
  return (
    <View style={[styles.container, { backgroundColor: bg }]}>
      <ActivityIndicator size="large" color={accent} />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
