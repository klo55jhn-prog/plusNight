import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Pressable, type StyleProp, type ViewStyle } from 'react-native';

// Entrada suave: aparece subiendo, con un retraso opcional para escalonar elementos.
export function Appear({ delay = 0, children, style }: { delay?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 480, delay, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }).start();
  }, [v, delay]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [36, 0] });
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY }] }]}>{children}</Animated.View>;
}

type Props = { onPress: () => void; onLongPress?: () => void; children: ReactNode; style?: StyleProp<ViewStyle>; outerStyle?: StyleProp<ViewStyle>; disabled?: boolean; label?: string };

// Botón que se encoge un poco al pulsarlo.
export function PressableScale({ onPress, onLongPress, children, style, outerStyle, disabled, label }: Props) {
  const s = useRef(new Animated.Value(1)).current;
  const to = (toValue: number) => Animated.spring(s, { toValue, speed: 30, bounciness: 8, useNativeDriver: true }).start();
  return (
    <Pressable
      style={outerStyle} onPress={onPress} onLongPress={onLongPress} disabled={disabled}
      accessibilityRole="button" accessibilityLabel={label} onPressIn={() => to(0.96)} onPressOut={() => to(1)}
    >
      <Animated.View style={[style, { transform: [{ scale: s }] }]}>{children}</Animated.View>
    </Pressable>
  );
}
