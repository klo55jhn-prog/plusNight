import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chips, toggled, toOptions } from '../components/Chips';
import { Field } from '../components/Field';
import { Button, Notice, RoundButton, Section } from '../components/ui';
import { AVATARS, useProfile, type Profile } from '../lib/profile';
import { DRINKS, MUSIC, VIBES } from '../lib/styles';
import { C } from '../lib/theme';

/** "31121999" se va escribiendo como "31/12/1999". */
const dateMask = (t: string) => {
  const d = t.replace(/\D/g, '').slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/');
};
const validDate = (t: string) => {
  const [d, m, y] = t.split('/').map(Number);
  const date = new Date(y, m - 1, d);
  return t.length === 10 && y > 1900 && date.getDate() === d && date.getMonth() === m - 1 && date < new Date();
};

export default function EditProfileScreen() {
  const insets = useSafeAreaInsets();
  const { profile, loaded, save } = useProfile();
  const [draft, setDraft] = useState<Profile>(profile);
  const [place, setPlace] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (loaded) setDraft(profile);
  }, [loaded, profile]);

  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const withPlace = (d: Profile) => {
    const p = place.trim();
    return p && !d.places.includes(p) ? { ...d, places: [...d.places, p] } : d;
  };

  async function onSave() {
    if (draft.birthDate && !validDate(draft.birthDate)) return setError('Revisa la fecha de nacimiento: día/mes/año.');
    setBusy(true);
    setError('');
    try {
      const next = withPlace({ ...draft, name: draft.name.trim(), city: draft.city.trim(), bio: draft.bio.trim() });
      const { cloudError } = await save(next);
      setPlace('');
      if (cloudError) setError('Guardado en el móvil, pero no en tu cuenta. Revisa la conexión y guarda otra vez.');
      else if (router.canGoBack()) router.back();
      else router.replace('/profile');
    } catch {
      setError('No se pudo guardar. Inténtalo otra vez.');
    }
    setBusy(false);
  }

  if (!loaded) return <Notice loading title="Cargando…" />;

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <View style={s.avatars}>
        {AVATARS.map((a) => (
          <Pressable key={a} onPress={() => set('avatar', a)} style={[s.avatar, draft.avatar === a && s.avatarOn]} accessibilityLabel={`Avatar ${a}`}>
            <Text style={{ fontSize: 26 }}>{a}</Text>
          </Pressable>
        ))}
      </View>

      <Section>Tus datos</Section>
      <Field label="Nombre" value={draft.name} onChangeText={(t) => set('name', t)} placeholder="Cómo te llaman tus amigos" maxLength={60} />
      <Field label="Ciudad" value={draft.city} onChangeText={(t) => set('city', t)} placeholder="Dónde sueles salir" maxLength={60} />
      <Field label="Fecha de nacimiento" value={draft.birthDate} onChangeText={(t) => set('birthDate', dateMask(t))} placeholder="dd/mm/aaaa" keyboardType="number-pad" />
      <Field label="Sobre ti" value={draft.bio} onChangeText={(t) => set('bio', t)} placeholder="Cuenta cómo te gusta salir" multiline maxLength={200} />
      <Text style={s.hint}>En los grupos solo se ven tu nombre y tu avatar.</Text>

      <Section>Música que te gusta</Section>
      <Chips wrap options={toOptions(MUSIC)} selected={draft.music} onToggle={(k) => set('music', toggled(draft.music, k))} />
      <Section>Qué te gusta beber</Section>
      <Chips wrap options={toOptions(DRINKS)} selected={draft.drinks} onToggle={(k) => set('drinks', toggled(draft.drinks, k))} />
      <Section>Tu ambiente</Section>
      <Chips wrap options={toOptions(VIBES)} selected={draft.vibes} onToggle={(k) => set('vibes', toggled(draft.vibes, k))} />

      <Section>Tus sitios de siempre</Section>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 10 }}>
        <View style={{ flex: 1 }}>
          <Field value={place} onChangeText={setPlace} placeholder="Escribe un sitio" maxLength={60} onSubmitEditing={() => { setDraft(withPlace); setPlace(''); }} />
        </View>
        <RoundButton icon="add" label="Añadir sitio" onPress={() => { setDraft(withPlace); setPlace(''); }} />
      </View>
      <Chips wrap options={draft.places.map((p) => ({ key: p, label: `${p}  ✕` }))} selected={draft.places} onToggle={(k) => set('places', draft.places.filter((p) => p !== k))} />

      {error ? <Text style={s.error}>{error}</Text> : null}
      <Button label="Guardar" onPress={onSave} busy={busy} style={{ marginTop: 26 }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  avatars: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, justifyContent: 'center' },
  avatar: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card, borderWidth: 2, borderColor: C.border },
  avatarOn: { borderColor: C.pink, backgroundColor: C.cardOn },
  hint: { color: C.muted, fontSize: 13, marginTop: 8 },
  error: { color: '#FF6B6B', textAlign: 'center', marginTop: 20, fontWeight: '700' },
});
