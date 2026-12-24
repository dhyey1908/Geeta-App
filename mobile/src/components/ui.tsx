import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ActivityIndicator, Animated, KeyboardAvoidingView, Modal as RNModal, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Text } from '../theme/Text.tsx';
import type { DimensionValue, StyleProp, TextProps, TextStyle, ViewStyle } from 'react-native';
import { AlertTriangle, Check, ChevronDown, WifiOff, X } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useOnline } from '../hooks/useStore.ts';
import { SERIF, useTheme } from '../theme/ThemeContext.tsx';

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

type TextVariant = 'body' | 'small' | 'tiny' | 'muted' | 'label' | 'heading' | 'title' | 'accent';

interface TxtProps extends TextProps {
  variant?: TextVariant;
  bold?: boolean;
  center?: boolean;
}

export function Txt({ variant = 'body', bold, center, style, ...rest }: TxtProps) {
  const { colors } = useTheme();
  const base: Record<TextVariant, TextStyle> = {
    body: { fontSize: 14, lineHeight: 22, color: colors.text },
    small: { fontSize: 13, lineHeight: 19, color: colors.text },
    tiny: { fontSize: 11, lineHeight: 15, color: colors.textSecondary, fontWeight: '500' },
    muted: { fontSize: 12, lineHeight: 18, color: colors.textSecondary },
    label: { fontSize: 12, lineHeight: 16, color: colors.textSecondary, fontWeight: '500', letterSpacing: 1, textTransform: 'uppercase' },
    heading: { fontSize: 20, lineHeight: 28, color: colors.text, fontFamily: SERIF },
    title: { fontSize: 24, lineHeight: 32, color: colors.text, fontFamily: SERIF },
    accent: { fontSize: 12, lineHeight: 16, color: colors.accent, fontWeight: '500' },
  };
  return <Text style={[base[variant], bold && { fontWeight: '600' }, center && { textAlign: 'center' }, style]} {...rest} />;
}

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

/** Scrolling screen body with the themed background and standard padding. */
export function Screen({
  children,
  style,
  refreshControl,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  refreshControl?: React.ReactElement<any>;
}) {
  const { colors } = useTheme();
  const online = useOnline();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {online ? null : (
        <View accessibilityRole="alert" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.surfaceAlt, paddingVertical: 6, paddingHorizontal: 16 }}>
          <WifiOff size={14} color={colors.accent} />
          <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '600', flexShrink: 1 }}>You are offline. Downloaded and previously read verses are still available.</Text>
        </View>
      )}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[{ paddingHorizontal: 20, paddingTop: 24, paddingBottom: 40, gap: 16 }, style]}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
      >
        {children}
      </ScrollView>
    </View>
  );
}

export function Card({ children, style, onPress, accessibilityLabel }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; accessibilityLabel?: string }) {
  const { colors } = useTheme();
  const cardStyle: StyleProp<ViewStyle> = [
    { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 14, padding: 16 },
    style,
  ];
  if (onPress) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed }) => [cardStyle, pressed && { opacity: 0.85 }]}>
        {children}
      </Pressable>
    );
  }
  return <View style={cardStyle}>{children}</View>;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <View style={styles.rowBetween}>
      <Txt variant="heading" accessibilityRole="header">
        {children}
      </Txt>
      {action}
    </View>
  );
}

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Txt variant="title" accessibilityRole="header">
        {title}
      </Txt>
      {subtitle ? <Txt variant="muted">{subtitle}</Txt> : null}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Buttons
// ---------------------------------------------------------------------------

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button({
  children,
  onPress,
  variant = 'primary',
  icon: Icon,
  loading,
  disabled,
  style,
  accessibilityLabel,
}: {
  children: ReactNode;
  onPress?: () => void;
  variant?: Variant;
  icon?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const { colors, isDark } = useTheme();
  const palette: Record<Variant, { bg: string; fg: string; border?: string }> = {
    primary: { bg: colors.accent, fg: colors.onAccent },
    secondary: { bg: colors.surfaceAlt, fg: colors.accent, border: colors.border },
    ghost: { bg: 'transparent', fg: colors.accent },
    danger: { bg: colors.danger, fg: isDark ? '#690005' : '#FFFFFF' },
  };
  const p = palette[variant];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: p.bg, borderColor: p.border ?? 'transparent', borderWidth: p.border ? 1 : 0, opacity: off ? 0.5 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={p.fg} /> : Icon ? <Icon size={18} strokeWidth={1.75} color={p.fg} /> : null}
      <Text style={{ color: p.fg, fontWeight: '600', fontSize: 14, letterSpacing: 0.1 }}>{children}</Text>
    </Pressable>
  );
}

export function IconButton({
  icon: Icon,
  label,
  onPress,
  active,
  disabled,
  color,
  outlined,
}: {
  icon: LucideIcon;
  label: string;
  onPress?: () => void;
  active?: boolean;
  disabled?: boolean;
  color?: string;
  /** Round bordered button on a card surface (verse action row). */
  outlined?: boolean;
}) {
  const { colors } = useTheme();
  const tint = color ?? (active ? colors.accent : colors.textSecondary);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.iconButton, outlined && { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }, { opacity: disabled ? 0.35 : pressed ? 0.6 : 1 }]}
    >
      <Icon size={20} strokeWidth={1.75} color={tint} fill={active ? tint : 'none'} />
    </Pressable>
  );
}

export function Chip({ children, selected, onPress, accessibilityLabel }: { children: ReactNode; selected?: boolean; onPress?: () => void; accessibilityLabel?: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.accent : colors.surface,
          borderColor: selected ? colors.accent : colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <Text style={{ color: selected ? colors.onAccent : colors.text, fontSize: 13, fontWeight: '500' }}>{children}</Text>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Feedback
// ---------------------------------------------------------------------------

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const { colors } = useTheme();
  const pct = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={{ height: 6, borderRadius: 3, backgroundColor: colors.surfaceHigh, overflow: 'hidden', flex: 1 }}
    >
      <View style={{ height: '100%', width: `${pct * 100}%`, backgroundColor: colors.accent, borderRadius: 3 }} />
    </View>
  );
}

export function Skeleton({ width = '100%', height = 16, radius = 8, style }: { width?: DimensionValue; height?: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const opacity = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.9, duration: 800, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.45, duration: 800, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ width, height, borderRadius: radius, backgroundColor: colors.surfaceHigh, opacity }, style]} />;
}

function IconBadge({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return <View style={[styles.badge, { backgroundColor: colors.surfaceAlt }]}>{children}</View>;
}

export function EmptyState({ icon: Icon, title, description, action }: { icon: LucideIcon; title: string; description?: string; action?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.centerBlock}>
      <IconBadge>
        <Icon size={26} color={colors.accent} />
      </IconBadge>
      <Txt variant="heading" center>
        {title}
      </Txt>
      {description ? (
        <Txt variant="muted" center style={{ maxWidth: 320 }}>
          {description}
        </Txt>
      ) : null}
      {action}
    </View>
  );
}

export function ErrorState({ message, onRetry, offline }: { message: string; onRetry?: () => void; offline?: boolean }) {
  const { colors } = useTheme();
  const Icon = offline ? WifiOff : AlertTriangle;
  return (
    <View accessibilityRole="alert" style={styles.centerBlock}>
      <IconBadge>
        <Icon size={26} color={colors.danger} />
      </IconBadge>
      <Txt center style={{ maxWidth: 340 }}>
        {message}
      </Txt>
      {onRetry ? (
        <Button variant="secondary" onPress={onRetry}>
          Try again
        </Button>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.segmented, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(o.value)}
            style={[styles.segment, selected && [{ backgroundColor: colors.segActive }, styles.segmentOn]]}
          >
            <Text style={{ color: selected ? colors.text : colors.textSecondary, fontWeight: '500', fontSize: 11, letterSpacing: 0.3 }} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => onChange(!checked)}
      style={[styles.rowBetween, { minHeight: 44, paddingVertical: 4, gap: 16, opacity: disabled ? 0.55 : 1 }]}
    >
      <View style={{ flex: 1 }}>
        <Txt variant="body">{label}</Txt>
        {description ? <Txt variant="muted">{description}</Txt> : null}
      </View>
      <View
        style={{
          width: 20,
          height: 20,
          borderRadius: 4,
          borderWidth: 2,
          borderColor: checked ? colors.accent : colors.outline,
          backgroundColor: checked ? colors.accent : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {checked ? <Check size={14} strokeWidth={3} color={colors.onAccent} /> : null}
      </View>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Modal / dialogs
// ---------------------------------------------------------------------------

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <RNModal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable accessibilityLabel="Close dialog" style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} onPress={onClose} />
        <View pointerEvents="box-none" style={{ flex: 1, justifyContent: 'flex-end' }}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]} accessibilityViewIsModal>
            <View style={[styles.sheetHeader, { borderBottomColor: colors.border }]}>
              <Txt variant="heading" style={{ flex: 1 }} accessibilityRole="header">
                {title}
              </Txt>
              <IconButton icon={X} label="Close" onPress={onClose} />
            </View>
            <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
            {footer ? <View style={[styles.sheetFooter, { borderTopColor: colors.border }]}>{footer}</View> : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </RNModal>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  danger = true,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      footer={
        <>
          <Button variant="secondary" onPress={onCancel}>
            Cancel
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onPress={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <Txt>{message}</Txt>
    </Modal>
  );
}

/** Labelled dropdown that opens a list of options in a sheet. */
export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <View style={{ gap: 4 }}>
      <Txt variant="label">{label}</Txt>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current?.label ?? ''}`}
        onPress={() => setOpen(true)}
        style={[styles.select, { backgroundColor: colors.bg, borderColor: colors.border }]}
      >
        <Text style={{ color: colors.text, fontSize: 14, flex: 1 }}>{current?.label ?? ''}</Text>
        <ChevronDown size={18} color={colors.textSecondary} />
      </Pressable>
      <Modal open={open} onClose={() => setOpen(false)} title={label}>
        {options.map((o) => (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: o.value === value }}
            onPress={() => {
              onChange(o.value);
              setOpen(false);
            }}
            style={[styles.option, { borderBottomColor: colors.border }]}
          >
            <Text style={{ color: o.value === value ? colors.accent : colors.text, fontSize: 15, fontWeight: o.value === value ? '700' : '400', flex: 1 }}>{o.label}</Text>
            {o.value === value ? <Check size={18} color={colors.accent} /> : null}
          </Pressable>
        ))}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  button: { minHeight: 44, borderRadius: 22, paddingHorizontal: 24, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  chip: { minHeight: 44, borderRadius: 18, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6, justifyContent: 'center' },
  badge: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  centerBlock: { alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingVertical: 40 },
  segmented: { flexDirection: 'row', borderRadius: 999, borderWidth: 1, padding: 4, alignSelf: 'stretch' },
  segment: { flex: 1, minHeight: 44, borderRadius: 999, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  segmentOn: { shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '90%', overflow: 'hidden' },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8, paddingVertical: 4, borderBottomWidth: 1 },
  sheetFooter: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, padding: 16, borderTopWidth: 1, flexWrap: 'wrap' },
  select: { minHeight: 40, borderRadius: 10, borderWidth: 1, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  option: { minHeight: 48, flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
});
