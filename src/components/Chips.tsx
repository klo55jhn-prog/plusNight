import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { C } from '../lib/theme';

type Props = { options: { key: string; label: string; color?: string }[]; selected: string[]; onToggle: (key: string) => void; wrap?: boolean };

/** Etiquetas que se marcan y desmarcan: en una fila deslizable o repartidas en varias líneas. */
export function Chips({ options, selected, onToggle, wrap }: Props) {
  const items = options.map((o) => {
    const on = selected.includes(o.key);
    const color = o.color ?? C.violet;
    return (
      <Pressable
        key={o.key} onPress={() => onToggle(o.key)} accessibilityRole="button" accessibilityState={{ selected: on }}
        style={[styles.chip, on && { backgroundColor: color, borderColor: color }]}
      >
        <Text style={[styles.text, on && { color: o.color ? '#1B0520' : '#fff' }]}>{o.label}</Text>
      </Pressable>
    );
  });
  if (wrap) return <View style={styles.wrap}>{items}</View>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.row}>
      {items}
    </ScrollView>
  );
}

export const toOptions = (list: string[]) => list.map((s) => ({ key: s, label: s.charAt(0).toUpperCase() + s.slice(1) }));
export const toggled = (list: string[], key: string) => (list.includes(key) ? list.filter((x) => x !== key) : [...list, key]);

const styles = StyleSheet.create({
  row: { gap: 8, paddingVertical: 4, paddingHorizontal: 16 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, borderWidth: 1, borderColor: C.border, backgroundColor: C.card },
  text: { color: C.muted, fontWeight: '700' },
});
