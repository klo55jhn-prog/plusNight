import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { C } from '../lib/theme';

export function Field({ label, ...props }: { label?: string } & TextInputProps) {
  return (
    <View>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={C.muted} keyboardAppearance="dark" accessibilityLabel={label} {...props}
        style={[styles.input, props.multiline && styles.multiline, props.style]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  label: { color: C.muted, marginTop: 12, marginBottom: 5, fontWeight: '600' },
  input: {
    backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: 14,
    paddingHorizontal: 14, paddingVertical: 13, fontSize: 16, color: C.text,
  },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
});
