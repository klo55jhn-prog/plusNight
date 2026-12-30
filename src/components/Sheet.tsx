import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../lib/theme';
import { RoundButton } from './ui';

/** Panel que sube desde abajo. */
export function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <SafeAreaProvider>
        <KeyboardAvoidingView behavior="padding" style={s.wrap}>
          <Pressable style={s.backdrop} onPress={onClose} accessibilityLabel="Cerrar panel" />
          <Body title={title} onClose={onClose}>{children}</Body>
        </KeyboardAvoidingView>
      </SafeAreaProvider>
    </Modal>
  );
}

function Body({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.panel, { paddingBottom: Math.max(insets.bottom, 16) }]}>
      <View style={s.head}>
        <Text style={s.title}>{title}</Text>
        <RoundButton icon="close" label="Cerrar" onPress={onClose} />
      </View>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)' },
  panel: { maxHeight: '82%', backgroundColor: C.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 1, borderColor: C.border, paddingHorizontal: 18, paddingTop: 14 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  title: { color: C.text, fontSize: 20, fontWeight: '900', flexShrink: 1 },
});
