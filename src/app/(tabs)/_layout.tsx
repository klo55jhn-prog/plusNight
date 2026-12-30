import { Tabs } from 'expo-router/js-tabs';
import { Icon, type IconName } from '../../components/ui';
import { C } from '../../lib/theme';

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Inicio', icon: 'moon' },
  { name: 'search', title: 'Buscar', icon: 'search' },
  { name: 'groups', title: 'Grupos', icon: 'people' },
  { name: 'profile', title: 'Perfil', icon: 'person' },
];

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false, tabBarActiveTintColor: C.pink, tabBarInactiveTintColor: C.muted, tabBarHideOnKeyboard: true,
        tabBarStyle: { backgroundColor: '#0E0820', borderTopColor: C.border }, tabBarLabelStyle: { fontWeight: '700' },
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{ title: t.title, tabBarIcon: ({ color }) => <Icon name={t.icon} color={String(color)} /> }} />
      ))}
    </Tabs>
  );
}
