import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Appear } from '../components/Anim';
import { AuthForm } from '../components/AuthForm';
import { Logo } from '../components/Logo';
import { Night } from '../components/ui';
import { useAuth } from '../lib/auth';
import { C } from '../lib/theme';

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const { setGuest } = useAuth();
  const enter = useRef(new Animated.Value(0)).current;
  const [ready, setReady] = useState(false);

  // Primero el logo y el nombre; después sube el formulario.
  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 900, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }).start();
    const t = setTimeout(() => setReady(true), 1300);
    return () => clearTimeout(t);
  }, [enter]);

  return (
    <Night>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[s.wrap, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}
        >
          <Animated.View style={[s.brand, { opacity: enter, transform: [{ scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }]}>
            <Logo size={ready ? 120 : 210} />
            <Text style={[s.name, ready && { fontSize: 44 }]}>+Night</Text>
            <Text style={s.tagline}>Tu noche, a tu ritmo</Text>
          </Animated.View>
          {ready ? (
            <Appear>
              <AuthForm />
              <Pressable onPress={() => setGuest(true)} style={{ padding: 10 }}>
                <Text style={s.guest}>Mirar la app sin cuenta</Text>
              </Pressable>
            </Appear>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Night>
  );
}

const s = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24 },
  brand: { alignItems: 'center', marginBottom: 14 },
  name: { color: C.text, fontSize: 56, fontWeight: '900', letterSpacing: 1, textShadowColor: C.pink, textShadowRadius: 18, textShadowOffset: { width: 0, height: 0 } },
  tagline: { color: C.muted, fontSize: 16, marginTop: 4 },
  guest: { color: C.muted, textAlign: 'center', textDecorationLine: 'underline' },
});
