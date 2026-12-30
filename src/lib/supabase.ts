import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

// La clave "publishable" está pensada para ir dentro de la app. Nunca pongas aquí la clave secret.
const SUPABASE_URL = 'https://evqwwiuyqmlclgzqajnl.supabase.co';
const SUPABASE_KEY = 'sb_publishable_x9alme1e42KT_psO-viYDg_kdX_O7e8';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});

// Renueva la sesión solo mientras la app está abierta.
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

// Traduce los errores más habituales de Supabase.
export function errorText(error: { message: string; code?: string }): string {
  const byCode: Record<string, string> = {
    invalid_credentials: 'El correo o la contraseña no son correctos.',
    user_already_exists: 'Ya existe una cuenta con ese correo. Prueba a entrar.',
    email_exists: 'Ese correo ya lo usa otra cuenta.',
    email_not_confirmed: 'Todavía no has confirmado el correo. Mira tu bandeja de entrada.',
    email_address_invalid: 'Ese correo no es válido.',
    email_address_not_authorized: 'Supabase no puede enviar correos a esa dirección con la configuración actual.',
    weak_password: 'La contraseña es demasiado débil. Usa una más larga.',
    same_password: 'La contraseña nueva es igual que la actual.',
    over_email_send_rate_limit: 'Se han enviado demasiados correos. Espera un rato.',
    over_request_rate_limit: 'Demasiados intentos. Espera un momento.',
    reauthentication_needed: 'Cierra sesión, vuelve a entrar e inténtalo otra vez.',
    PGRST301: 'Tu sesión ha caducado. Vuelve a entrar.',
    PGRST202: 'Falta preparar la base de datos: ejecuta supabase/schema.sql en Supabase.',
    PGRST205: 'Falta preparar la base de datos: ejecuta supabase/schema.sql en Supabase.',
    '42P01': 'Falta preparar la base de datos: ejecuta supabase/schema.sql en Supabase.',
    '42501': 'No tienes permiso para hacer eso. ¿Sigues en el grupo?',
  };
  const byMessage: Record<string, string> = {
    invalid_code: 'Ese código no existe. Revísalo.',
    group_full: 'Ese grupo ya está lleno.',
    too_many_groups: 'Estás en demasiados grupos.',
    not_authenticated: 'Tienes que entrar en tu cuenta.',
  };
  if (error.code && byCode[error.code]) return byCode[error.code];
  if (byMessage[error.message]) return byMessage[error.message];
  if (/network|fetch|abort/i.test(error.message)) return 'No hay conexión con el servidor. Revisa tu internet.';
  return 'Algo ha fallado: ' + error.message;
}
