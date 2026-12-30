import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Appear, PressableScale } from '../../components/Anim';
import { Logo } from '../../components/Logo';
import { Icon, Night, type IconName } from '../../components/ui';
import { useProfile } from '../../lib/profile';
import { C } from '../../lib/theme';

function Door({ title, text, icon, color, onPress }: { title: string; text: string; icon: IconName; color: string; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} label={title} style={[s.door, { borderColor: color }]}>
      <View style={[s.doorIcon, { backgroundColor: color }]}>
        <Icon name={icon} size={26} color="#1B0520" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.doorTitle}>{title}</Text>
        <Text style={s.doorText}>{text}</Text>
      </View>
      <Icon name="chevron-forward" color={color} />
    </PressableScale>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useProfile();
  const first = profile.name.trim().split(/\s+/)[0];
  return (
    <Night>
      <ScrollView contentContainerStyle={[s.wrap, { paddingTop: insets.top + 12 }]}>
        <Appear style={s.brand}>
          <Logo size={170} />
          <Text style={s.name}>+Night</Text>
          <Text style={s.hello}>{first ? `Hola, ${first}. ¿Qué hacemos?` : 'Tu noche, a tu ritmo'}</Text>
        </Appear>
        <Appear delay={150}>
          <Door title="Quiero salir" text="Dime qué te apetece y te monto el plan de la noche, parada a parada." icon="sparkles" color={C.pink} onPress={() => router.push('/plan')} />
        </Appear>
        <Appear delay={280}>
          <Door
            title="Quiero buscar algo" text="Busca un sitio por su nombre o mira en el mapa lo que tienes cerca." icon="search" color="#A98BFF"
            onPress={() => router.navigate({ pathname: '/search', params: { focus: String(Date.now()) } })}
          />
        </Appear>
      </ScrollView>
    </Night>
  );
}

const s = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20, paddingBottom: 24 },
  brand: { alignItems: 'center', marginBottom: 34 },
  name: { color: C.text, fontSize: 52, fontWeight: '900', letterSpacing: 1, textShadowColor: C.pink, textShadowRadius: 18, textShadowOffset: { width: 0, height: 0 } },
  hello: { color: C.muted, fontSize: 17, marginTop: 6 },
  door: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18, borderRadius: 24, borderWidth: 1.5, backgroundColor: 'rgba(26,16,41,0.88)', marginBottom: 14 },
  doorIcon: { width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  doorTitle: { color: C.text, fontSize: 19, fontWeight: '900' },
  doorText: { color: C.muted, marginTop: 4, lineHeight: 19 },
});
