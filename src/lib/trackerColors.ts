/**
 * One colour per tracker, so Steps / Protein / Calories / Water never share a colour.
 * Every value is at least 4.5:1 on the card background (#F4F4F5 light, #111111 dark) — WCAG AA for text.
 */
export type TrackerColors = { steps: string; protein: string; calories: string; water: string }

const LIGHT: TrackerColors = { steps: '#2F7A4C', protein: '#94601F', calories: '#B4501F', water: '#2F67A8' }
const DARK: TrackerColors = { steps: '#5FBF85', protein: '#E4C26A', calories: '#E8804F', water: '#6FA3E0' }

export function trackerColors(isDark: boolean): TrackerColors {
  return isDark ? DARK : LIGHT
}
