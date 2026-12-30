import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, ImageBackground, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { C } from '../lib/theme';
import { PressableScale } from './Anim';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Icon({ name, size = 22, color = C.text }: { name: IconName; size?: number; color?: string }) {
  return <Ionicons name={name} size={size} color={color} />;
}

export function Night({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <ImageBackground source={require('../../assets/bg-night.jpg')} style={[{ flex: 1, backgroundColor: C.bg }, style]} resizeMode="cover">
      {children}
    </ImageBackground>
  );
}

type ButtonProps = { label: string; onPress: () => void; icon?: IconName; kind?: 'main' | 'line' | 'danger'; busy?: boolean; style?: StyleProp<ViewStyle> };

export function Button({ label, onPress, icon, kind = 'main', busy, style }: ButtonProps) {
  const color = kind === 'main' ? '#1B0520' : kind === 'danger' ? '#FF6B6B' : C.text;
  return (
    <PressableScale onPress={onPress} disabled={busy} label={label} outerStyle={style} style={[s.button, s[kind], busy && { opacity: 0.6 }]}>
      {busy ? <ActivityIndicator color={color} /> : icon ? <Icon name={icon} size={19} color={color} /> : null}
      <Text style={[s.buttonText, { color }]} numberOfLines={1}>{label}</Text>
    </PressableScale>
  );
}

export function RoundButton({ icon, label, onPress, color, style }: { icon: IconName; label: string; onPress: () => void; color?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} accessibilityRole="button" hitSlop={6} style={({ pressed }) => [s.round, pressed && { opacity: 0.6 }, style]}>
      <Icon name={icon} size={21} color={color} />
    </Pressable>
  );
}

export function Section({ children }: { children: ReactNode }) {
  return <Text style={s.section}>{children}</Text>;
}

/** Aviso centrado para listas vacías, errores y cargas. */
export function Notice({ emoji, title, text, action, onAction, loading }: { emoji?: string; title: string; text?: string; action?: string; onAction?: () => void; loading?: boolean }) {
  return (
    <View style={s.notice}>
      {loading ? <ActivityIndicator color={C.pink} size="large" /> : emoji ? <Text style={{ fontSize: 42 }}>{emoji}</Text> : null}
      <Text style={s.noticeTitle}>{title}</Text>
      {text ? <Text style={s.noticeText}>{text}</Text> : null}
      {action && onAction ? <Button label={action} onPress={onAction} style={{ marginTop: 14, minWidth: 200 }} /> : null}
    </View>
  );
}

export function Tag({ label, color = C.violet }: { label: string; color?: string }) {
  return (
    <View style={[s.tag, { borderColor: color + '88', backgroundColor: color + '22' }]}>
      <Text style={s.tagText}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  button: { flexDirection: 'row', gap: 8, borderRadius: 30, paddingVertical: 15, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  main: { backgroundColor: C.pink, borderColor: C.pink },
  line: { backgroundColor: 'rgba(26,16,41,0.7)', borderColor: C.violet },
  danger: { backgroundColor: 'transparent', borderColor: '#FF6B6B66' },
  buttonText: { fontWeight: '800', fontSize: 16, flexShrink: 1 },
  round: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(11,6,22,0.92)', borderWidth: 1, borderColor: C.border,
  },
  section: { marginTop: 26, marginBottom: 10, color: C.pink, fontWeight: '800', fontSize: 12, letterSpacing: 1, textTransform: 'uppercase' },
  notice: { alignItems: 'center', padding: 28, gap: 8 },
  noticeTitle: { color: C.text, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  noticeText: { color: C.muted, textAlign: 'center', lineHeight: 20 },
  tag: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 3 },
  tagText: { color: C.text, fontSize: 12, fontWeight: '700' },
});
