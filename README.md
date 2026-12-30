# +Night

Tu noche, a tu ritmo. +Night te ayuda a encontrar discotecas, salas, pubs y bares cerca de ti, o en la ciudad que elijas, según la música y el ambiente que te apetezca. Además te propone un plan de 2 o 3 paradas para la noche, y puedes montar grupos con tus amigos para compartir sitios y chatear.

## Funciones

- **Quiero salir:** responde a cómo te apetece la noche y te monta un plan con paradas, horarios orientativos y ruta.
- **Quiero buscar algo:** busca por nombre (por ejemplo, "Copérnico") o explora el mapa de la zona con filtros por tipo y estilo.
- **Ficha de cada local:** horario, cómo llegar, web y teléfono cuando existen, y votos de la comunidad sobre su estilo musical.
- **Favoritos** y **perfil** con tus gustos de música, bebidas y sitios de siempre.
- **Grupos:** crea un grupo, invita con un código, chatea y comparte sitios. Lo que compartís queda guardado como descubrimientos del grupo.
- **Cuenta:** entrar o crear cuenta, cambiar la contraseña y borrar la cuenta.

## Tecnología

- [Expo](https://expo.dev) SDK 58 y React Native, con Expo Router para la navegación.
- [Supabase](https://supabase.com) para cuentas, grupos, mensajes y favoritos, con seguridad a nivel de fila (RLS).
- Datos de locales de [OpenStreetMap](https://www.openstreetmap.org) mediante Overpass y Photon. Gratis y sin clave.

## Puesta en marcha

Requisitos: Node.js LTS, y la app Expo Go en el móvil (o un emulador).

1. Crea un proyecto en Supabase.
2. En el **SQL Editor** de Supabase, pega el contenido de `supabase/schema.sql` y pulsa **Run**. Crea las tablas, las funciones y las reglas de acceso. Se puede ejecutar más de una vez.
3. En **Authentication > Providers > Email**, desactiva **Confirm email** si quieres entrar sin confirmar el correo al registrarte mientras pruebas.
4. Pon la URL del proyecto y su clave **publishable** (anon) en `src/lib/supabase.ts`. Esa clave es pública por diseño. Nunca pongas en la app la clave `service_role`.
5. Instala las dependencias y arranca:

```bash
npm install
npx expo start -c
```

Escanea el código QR con Expo Go.

## Estructura

```
src/app/          pantallas (Expo Router)
src/components/   componentes reutilizables
src/lib/          datos, búsqueda, horarios, planes, grupos, cuenta
src/data/         tipos de datos
supabase/         esquema de base de datos y reglas de seguridad
assets/           iconos, logo y fondo
```

## Créditos

Datos de los locales: © colaboradores de OpenStreetMap (licencia ODbL).
