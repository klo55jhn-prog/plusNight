import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthForm, emailProps, isEmail, passwordProps } from '../components/AuthForm';
import { Field } from '../components/Field';
import { Button, Section } from '../components/ui';
import { useAuth } from '../lib/auth';
import { errorText, supabase } from '../lib/supabase';
import { C } from '../lib/theme';

type Where = 'email' | 'password' | 'end';

export default function AccountScreen() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const [newEmail, setNewEmail] = useState('');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState<Where | null>(null);
  const [message, setMessage] = useState<{ where: Where; text: string; ok?: boolean } | null>(null);

  // Cada acción devuelve el texto de éxito o lanza el de error; el aviso sale bajo su botón.
  async function run(where: Where, action: () => Promise<string>) {
    if (busy) return;
    setBusy(where);
    setMessage(null);
    try {
      const text = await action();
      if (text) setMessage({ where, text, ok: true });
    } catch (e) {
      setMessage({ where, text: typeof e === 'string' ? e : errorText(e as Error) });
    }
    setBusy(null);
  }

  const changeEmail = () =>
    run('email', async () => {
      if (!isEmail(newEmail.trim())) throw 'Ese correo no está bien escrito.';
      const { data, error } = await supabase.auth.updateUser({ email: newEmail.trim() });
      if (error) throw error;
      setNewEmail('');
      return data.user.new_email ? 'Confirma el cambio desde el correo que te hemos enviado.' : 'Correo cambiado ✓';
    });

  const changePassword = () =>
    run('password', async () => {
      if (next.length < 8) throw 'La contraseña nueva necesita al menos 8 caracteres.';
      if (next !== repeat) throw 'Las dos contraseñas nuevas no coinciden.';
      // Se comprueba la actual para que nadie la cambie con el móvil desbloqueado.
      const check = await supabase.auth.signInWithPassword({ email: session!.user.email!, password: current });
      if (check.error) throw check.error.code === 'invalid_credentials' ? 'La contraseña actual no es correcta.' : check.error;
      const { error } = await supabase.auth.updateUser({ password: next });
      if (error) throw error;
      setCurrent('');
      setNext('');
      setRepeat('');
      return 'Contraseña cambiada ✓';
    });

  const signOut = () =>
    run('end', async () => {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
      return '';
    });

  const deleteAccount = () =>
    Alert.alert('¿Borrar tu cuenta?', 'Se borrarán tu perfil, tus favoritos y tus mensajes. No se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar para siempre', style: 'destructive',
        onPress: () => run('end', async () => {
          const { error } = await supabase.rpc('delete_my_account');
          if (error) throw error;
          await supabase.auth.signOut({ scope: 'local' });
          return '';
        }),
      },
    ]);

  const note = (where: Where) => (message?.where === where ? <Text style={[s.message, message.ok && { color: '#4ADE80' }]}>{message.text}</Text> : null);

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      {!session ? <AuthForm /> : (
        <>
          <Text style={{ color: C.muted }}>Has entrado como</Text>
          <Text style={s.email}>{session.user.email}</Text>
          <Section>Cambiar correo</Section>
          <Field label="Correo nuevo" value={newEmail} onChangeText={setNewEmail} {...emailProps} />
          <Button label="Cambiar correo" onPress={changeEmail} busy={busy === 'email'} style={s.button} />
          {note('email')}
          <Section>Cambiar contraseña</Section>
          <Field label="Contraseña actual" value={current} onChangeText={setCurrent} {...passwordProps} />
          <Field label="Contraseña nueva" value={next} onChangeText={setNext} {...passwordProps} />
          <Field label="Repite la nueva" value={repeat} onChangeText={setRepeat} {...passwordProps} />
          <Button label="Cambiar contraseña" onPress={changePassword} busy={busy === 'password'} style={s.button} />
          {note('password')}
          <Section>Sesión</Section>
          <Button label="Cerrar sesión" icon="log-out-outline" kind="line" onPress={signOut} busy={busy === 'end'} />
          <Button label="Borrar mi cuenta" icon="trash-outline" kind="danger" onPress={deleteAccount} style={{ marginTop: 12 }} />
          {note('end')}
        </>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  email: { color: C.text, fontSize: 18, fontWeight: '800', marginTop: 4 },
  button: { marginTop: 16 },
  message: { color: '#FF6B6B', textAlign: 'center', marginTop: 12, fontWeight: '700' },
});
