import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import type { Venue } from '../data/types';
import { useAuth } from '../lib/auth';
import { listGroups, sendMessage, type Group } from '../lib/groups';
import { errorText } from '../lib/supabase';
import { C } from '../lib/theme';
import { PressableScale } from './Anim';
import { Sheet } from './Sheet';
import { Icon, Notice } from './ui';

type Props = { visible: boolean; onClose: () => void; venues: Venue[]; text?: string };

/** Elige un grupo y le manda uno o varios sitios. */
export function ShareToGroup({ visible, onClose, venues, text = '' }: Props) {
  const { session } = useAuth();
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [error, setError] = useState('');
  const [sending, setSending] = useState('');
  const [sent, setSent] = useState<string[]>([]);

  const load = () => {
    setError('');
    listGroups().then(setGroups).catch((e) => setError(errorText(e)));
  };
  useEffect(() => {
    if (!visible) return;
    setSent([]);
    setGroups(null);
    if (session) load();
  }, [visible, session?.user.id]);

  async function send(g: Group) {
    if (sending || sent.includes(g.id)) return;
    setSending(g.id);
    setError('');
    try {
      await sendMessage(g.id, text, venues);
      setSent((s) => [...s, g.id]);
    } catch (e) {
      setError(errorText(e as Error));
    }
    setSending('');
  }

  const go = (path: '/account' | '/groups') => {
    onClose();
    router.navigate(path);
  };

  return (
    <Sheet visible={visible} title="Compartir con un grupo" onClose={onClose}>
      {!session ? (
        <Notice emoji="🔒" title="Necesitas una cuenta" text="Los grupos son para gente con cuenta en +Night." action="Entrar o crear cuenta" onAction={() => go('/account')} />
      ) : groups === null && !error ? (
        <Notice loading title="Buscando tus grupos…" />
      ) : groups?.length === 0 ? (
        <Notice emoji="👯" title="Aún no tienes grupos" text="Crea uno e invita a tu gente." action="Ir a Grupos" onAction={() => go('/groups')} />
      ) : (
        <ScrollView>
          {error ? <Text style={s.error}>{error}</Text> : null}
          {groups?.map((g) => (
            <PressableScale key={g.id} onPress={() => send(g)} label={`Enviar a ${g.name}`} style={s.row}>
              <Text style={{ fontSize: 24 }}>{g.emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{g.name}</Text>
                <Text style={s.meta}>{sent.includes(g.id) ? 'Enviado' : sending === g.id ? 'Enviando…' : `${g.member_count} ${g.member_count === 1 ? 'persona' : 'personas'}`}</Text>
              </View>
              <Icon name={sent.includes(g.id) ? 'checkmark-circle' : 'send'} color={sent.includes(g.id) ? '#4ADE80' : C.pink} />
            </PressableScale>
          ))}
        </ScrollView>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, marginBottom: 10 },
  name: { color: C.text, fontWeight: '800', fontSize: 16 },
  meta: { color: C.muted, marginTop: 2 },
  error: { color: '#FF6B6B', textAlign: 'center', marginBottom: 10, fontWeight: '700' },
});
