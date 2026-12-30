import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { EMPTY_PROFILE } from '../lib/profile';
import { errorText, supabase } from '../lib/supabase';
import { C } from '../lib/theme';
import { Field } from './Field';
import { Button } from './ui';

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
export const emailProps = { keyboardType: 'email-address', autoCapitalize: 'none', autoCorrect: false, autoComplete: 'email', placeholder: 'tu@correo.com' } as const;
export const passwordProps = { secureTextEntry: true, autoCapitalize: 'none', autoCorrect: false } as const;

/** Entrar o crear cuenta. Al conseguirlo, la sesión cambia sola y la app avanza. */
export function AuthForm({ initial = 'crear' }: { initial?: 'entrar' | 'crear' }) {
  const [mode, setMode] = useState(initial);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok?: boolean } | null>(null);
  const creating = mode === 'crear';

  async function submit() {
    if (busy) return;
    const mail = email.trim();
    if (creating && !name.trim()) return setMessage({ text: 'Dinos cómo te llamas.' });
    if (!isEmail(mail)) return setMessage({ text: 'Ese correo no está bien escrito.' });
    if (creating && password.length < 8) return setMessage({ text: 'La contraseña necesita al menos 8 caracteres.' });
    if (!password) return setMessage({ text: 'Escribe tu contraseña.' });
    setBusy(true);
    setMessage(null);
    try {
      if (creating) {
        const { data, error } = await supabase.auth.signUp({
          email: mail, password, options: { data: { profile: { name: name.trim().slice(0, 60), avatar: EMPTY_PROFILE.avatar } } },
        });
        if (error) setMessage({ text: errorText(error) });
        else if (!data.session) {
          setMode('entrar');
          setMessage({ text: 'Te hemos enviado un correo. Confírmalo y entra aquí.', ok: true });
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: mail, password });
        if (error) setMessage({ text: errorText(error) });
      }
    } catch (e) {
      setMessage({ text: errorText(e as Error) });
    }
    setBusy(false);
  }

  return (
    <View>
      {creating ? <Field label="Nombre" value={name} onChangeText={setName} placeholder="Cómo te llaman tus amigos" autoComplete="name" maxLength={60} /> : null}
      <Field label="Correo" value={email} onChangeText={setEmail} {...emailProps} />
      <Field
        label="Contraseña" value={password} onChangeText={setPassword} placeholder={creating ? 'Mínimo 8 caracteres' : 'Tu contraseña'}
        autoComplete={creating ? 'new-password' : 'current-password'} onSubmitEditing={submit} returnKeyType="go" {...passwordProps}
      />
      {message ? <Text style={[s.message, message.ok && { color: '#4ADE80' }]}>{message.text}</Text> : null}
      <Button label={creating ? 'Crear mi cuenta' : 'Entrar'} onPress={submit} busy={busy} style={{ marginTop: 18 }} />
      <Text style={s.switch} onPress={() => { setMode(creating ? 'entrar' : 'crear'); setMessage(null); }}>
        {creating ? '¿Ya tienes cuenta? ' : '¿Eres nuevo? '}
        <Text style={{ color: C.pink, fontWeight: '800' }}>{creating ? 'Entra aquí' : 'Crea tu cuenta'}</Text>
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  message: { color: '#FF6B6B', fontWeight: '700', textAlign: 'center', marginTop: 14 },
  switch: { color: C.muted, textAlign: 'center', padding: 16, fontSize: 15 },
});
