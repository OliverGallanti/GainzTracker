import { Component, useState, type ReactNode } from 'react'
import {
  AccessibilityInfo,
  KeyboardAvoidingView,
  LayoutAnimation,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as NativeText,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type ViewStyle,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { LucideIcon } from 'lucide-react-native'
import { ChevronLeft, X } from './icons'
import { colors, FONT } from './theme'

// Catches a screen's render error so it doesn't take the whole app down (an
// error while drawing unmounts everything, which would leave the launch logo
// up for good). `fallback` gets the error and a retry; `onError` runs once.
export class ErrorBoundary extends Component<
  { children: ReactNode; fallback: (error: Error, retry: () => void) => ReactNode; onError?: (error: Error) => void },
  { error: Error | null }
> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error) {
    this.props.onError?.(error)
  }

  render() {
    return this.state.error ? this.props.fallback(this.state.error, () => this.setState({ error: null })) : this.props.children
  }
}

// Call right before a state change that opens or closes a form or panel: the
// next layout change eases in (fade plus resize) instead of jumping, so it reads
// as the same page changing. Skipped when the phone asks for reduced motion.
let reduceMotion = false
void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => (reduceMotion = enabled))
AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => (reduceMotion = enabled))
const EASE = LayoutAnimation.create(220, 'easeInEaseOut', 'opacity')
export function animateLayout(change?: () => void) {
  if (!reduceMotion) LayoutAnimation.configureNext(EASE)
  change?.()
}

// useState for a flag that shows or hides part of a screen (a form, a panel):
// every change animates. Not for text fields, which change on every keystroke.
export function useAnimatedState<T>(initial: T) {
  const [value, setValue] = useState(initial)
  const set = (next: T) => {
    animateLayout()
    setValue(next)
  }
  return [value, set] as const
}

// React Native has no app-wide default font, so every screen uses this Text,
// which is the native one with Manrope first (a style can still override it).
export function Text({ style, ...props }: TextProps) {
  // Light text by default (React Native's default is black, unreadable here).
  return <NativeText style={[{ fontFamily: FONT, color: colors.text }, style]} {...props} />
}

// Small shared building blocks so every screen looks and behaves the same:
// 48px touch targets, the web palette, and labelled controls for TalkBack.

// No pull-to-refresh: it fired on ordinary scrolls, and data already refreshes
// on its own when a tab opens, the app comes back to the front (offline.ts) or
// the connection returns.
export function Screen({ children }: { children: ReactNode }) {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  )
}

export function Card({ title, right, children }: { title?: string; right?: ReactNode; children: ReactNode }) {
  return (
    <View style={styles.card}>
      {(title || right) && (
        <View style={styles.cardHeader}>
          {title && (
            <Text style={styles.cardTitle} accessibilityRole="header">
              {title}
            </Text>
          )}
          {right}
        </View>
      )}
      {children}
    </View>
  )
}

// A full-screen modal: what history lists and forms open in. Android draws
// modals edge to edge too, so it clears the status and navigation bars itself.
// With onBack it has a back arrow, and Android's back button goes back a step
// instead of closing.
export function Sheet({
  visible,
  title,
  onClose,
  onBack,
  children,
}: {
  visible: boolean
  title: string
  onClose: () => void
  onBack?: () => void
  children: ReactNode
}) {
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onBack ?? onClose}>
      <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <View style={styles.sheetHeader}>
            {onBack && <IconButton icon={ChevronLeft} label="Back" onPress={onBack} />}
            <Text style={[styles.cardTitle, { flex: 1 }]} accessibilityRole="header" numberOfLines={1}>
              {title}
            </Text>
            <IconButton icon={X} label="Close" onPress={onClose} />
          </View>
          <ScrollView contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  )
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  accessibilityLabel,
  icon: Icon,
}: {
  label: string
  onPress: () => void
  variant?: 'primary' | 'secondary' | 'small' | 'danger' // danger: filled red, for what can't be undone
  disabled?: boolean
  accessibilityLabel?: string
  icon?: LucideIcon
}) {
  const filled = variant === 'primary' || variant === 'danger'
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      hitSlop={variant === 'small' ? 8 : 0}
      style={({ pressed }) => [styles[variant], (pressed || disabled) && styles.dim]}
    >
      <View style={styles.buttonContent}>
        {Icon && <Icon size={16} color={filled ? colors.main : colors.text} />}
        <Text style={[filled ? styles.primaryText : styles.secondaryText, { flexShrink: 1 }]}>{label}</Text>
      </View>
    </Pressable>
  )
}

// `label` is what TalkBack reads, since there's no text to read.
export function IconButton({
  icon: Icon,
  label,
  onPress,
  disabled = false,
}: {
  icon: LucideIcon
  label: string
  onPress: () => void
  disabled?: boolean
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.iconButton, (pressed || disabled) && styles.dim]}
    >
      <Icon size={18} color={colors.text} />
    </Pressable>
  )
}

export function Chip({
  label,
  selected,
  onPress,
  style,
  accessibilityLabel,
}: {
  label: string
  selected: boolean
  onPress: () => void
  style?: StyleProp<ViewStyle>
  accessibilityLabel?: string
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      style={[styles.chip, selected && styles.chipSelected, style]}
    >
      <Text style={selected ? styles.chipTextSelected : styles.text}>{label}</Text>
    </Pressable>
  )
}

// A labelled input. `numeric` brings up the decimal keypad and accepts a comma.
export function Field({
  label,
  value,
  onChange,
  numeric = false,
  ...rest
}: { label: string; value: string; onChange: (value: string) => void; numeric?: boolean } & Omit<
  TextInputProps,
  'value' | 'onChangeText' | 'onChange'
>) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={(text) => onChange(numeric ? text.replace(',', '.') : text)}
        keyboardType={numeric ? 'decimal-pad' : 'default'}
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        style={styles.input}
        {...rest}
      />
    </View>
  )
}

export function Muted({ children }: { children: ReactNode }) {
  return <Text style={styles.muted}>{children}</Text>
}

// On a row the server doesn't have yet (see useUnsyncedIds in queue.ts).
export function Unsynced() {
  return <Text style={styles.unsynced}>Not synced yet</Text>
}

export function ErrorText({ children, onPress }: { children: ReactNode; onPress?: () => void }) {
  return (
    <Text style={styles.error} onPress={onPress} accessibilityRole={onPress ? 'button' : 'text'}>
      {children}
    </Text>
  )
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.main },
  screenContent: { padding: 16, paddingBottom: 32, gap: 16 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8 },
  card: { gap: 12, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { flexShrink: 1, fontSize: 18, fontWeight: '600', color: colors.text },
  buttonContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  iconButton: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8, borderWidth: 1, borderColor: colors.border },
  primary: { minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, borderRadius: 12, backgroundColor: colors.text },
  danger: { minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, borderRadius: 12, backgroundColor: colors.danger },
  secondary: { minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
  small: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
  primaryText: { fontSize: 16, fontWeight: '600', color: colors.main },
  secondaryText: { fontWeight: '600', color: colors.text },
  dim: { opacity: 0.6 },
  chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: colors.border },
  chipSelected: { backgroundColor: colors.text, borderColor: colors.text },
  chipTextSelected: { color: colors.main, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  field: { gap: 4, flexGrow: 1, flexBasis: '45%' },
  label: { color: colors.muted, fontSize: 13 },
  input: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.main,
    color: colors.text,
    fontFamily: FONT,
  },
  text: { color: colors.text },
  muted: { color: colors.muted },
  error: { color: colors.danger },
  unsynced: { color: '#fcd34d', fontSize: 13 }, // the offline banner's amber
})
