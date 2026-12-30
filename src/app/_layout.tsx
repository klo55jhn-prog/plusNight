import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AreaProvider } from '../lib/area';
import { AuthProvider, useAuth } from '../lib/auth';
import { FavoritesProvider } from '../lib/favorites';
import { ProfileProvider } from '../lib/profile';
import { C } from '../lib/theme';
import { Night } from '../components/ui';

const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: C.bg, card: C.bg, text: C.text, border: C.border, primary: C.pink } };

function Screens() {
  const { session, guest, ready } = useAuth();
  if (!ready) return <Night>{null}</Night>;
  const inside = !!session || guest;
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: C.bg }, headerTintColor: C.text, headerShadowVisible: false,
        contentStyle: { backgroundColor: C.bg }, headerBackTitle: 'Atrás',
      }}
    >
      {/* La primera vez se pide entrar o crear cuenta. Después la sesión queda guardada. */}
      <Stack.Protected guard={!inside}>
        <Stack.Screen name="welcome" options={{ headerShown: false, animation: 'fade' }} />
      </Stack.Protected>
      <Stack.Protected guard={inside}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: '+Night', animation: 'fade' }} />
        <Stack.Screen name="plan" options={{ headerShown: false }} />
        <Stack.Screen name="venue/[id]" options={{ title: '' }} />
        <Stack.Screen name="edit-profile" options={{ title: 'Editar perfil' }} />
        <Stack.Screen name="account" options={{ title: 'Tu cuenta' }} />
        <Stack.Screen name="group/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="group/info" options={{ title: 'Grupo' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider value={theme}>
      <StatusBar style="light" />
      <AuthProvider>
        <ProfileProvider>
          <FavoritesProvider>
            <AreaProvider>
              <Screens />
            </AreaProvider>
          </FavoritesProvider>
        </ProfileProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
