import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';

// Logo que "late" despacio, como el bombo de una sala.
export function Logo({ size }: { size: number }) {
  const beat = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(beat, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(beat, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [beat]);
  const scale = beat.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] });
  return (
    <Animated.Image
      source={require('../../assets/logo.png')}
      style={{ width: size, height: size, transform: [{ scale }] }}
    />
  );
}
