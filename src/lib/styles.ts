import type { VenueType } from '../data/types';
import { C } from './theme';

export const MUSIC = [
  'techno', 'house', 'electrónica', 'reguetón', 'latino', 'comercial', 'pop', 'hip hop',
  'indie', 'rock', 'metal', 'jazz', 'soul', 'flamenco', 'folk',
];
export const VIBES = [
  'fiesta', 'bailar', 'en directo', 'tranquilo', 'con amigos', 'romántico', 'underground', 'cócteles',
  'cerveza artesana', 'vinos', 'terraza', 'azotea', 'karaoke', 'irlandés', 'deportes', 'LGTBIQ+',
];
export const DRINKS = ['cerveza', 'vino', 'cócteles', 'gin-tonic', 'ron', 'whisky', 'chupitos', 'sin alcohol'];

export const TYPES: VenueType[] = ['discoteca', 'sala', 'pub', 'bar'];
export const TYPE_INFO: Record<VenueType, { label: string; plural: string; emoji: string; color: string }> = {
  discoteca: { label: 'Discoteca', plural: 'Discotecas', emoji: '🪩', color: C.pink },
  sala: { label: 'Sala de conciertos', plural: 'Salas', emoji: '🎸', color: '#FFD60A' },
  pub: { label: 'Pub', plural: 'Pubs', emoji: '🍻', color: '#22D3EE' },
  bar: { label: 'Bar', plural: 'Bares', emoji: '🍸', color: '#FF9F1C' },
};

/** Minúsculas y sin acentos: "copernico" encuentra "Copérnico". */
export const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

type Rule = [style: string, pattern: RegExp];

// Solo se miran en los campos que hablan de música ("house" en un nombre suele ser una cafetería).
const MUSIC_FIELD_RULES: Rule[] = [
  ['house', /\bhouse\b/], ['electrónica', /electro|\bedm\b|trance/], ['pop', /\bpop\b/], ['comercial', /comercial|commercial|mainstream|charts/],
  ['soul', /\bsoul\b|funk/], ['folk', /\bfolk\b|celt/], ['latino', /\blatin/],
];
const NAME_RULES: Rule[] = [
  ['techno', /techno|tekno/], ['reguetón', /reg+[au]?eton/], ['latino', /salsa|bachata|merengue|latin[oa]s?\b|cumbia/],
  ['hip hop', /hip[ -]?hop|\brap\b/], ['indie', /\bindie\b/], ['rock', /\brock/], ['metal', /\bheavy\b|\bmetal\b/],
  ['jazz', /\bjazz|\bblues\b/], ['flamenco', /flamenc|tablao/], ['karaoke', /karaoke/],
  ['irlandés', /\birish\b|irland|\bcelt|\bo'[a-z]{3}|\bdublin/], ['cócteles', /coc?k?tail|cocteler|\bcoctel/],
  ['cerveza artesana', /cervecer|cervesera|craft|brew|\btap ?(room|house)|artesan/], ['vinos', /\bvinos?\b|vinoteca|\bwine/],
  ['azotea', /rooftop|azotea|sky ?bar/], ['terraza', /\bterraza/], ['deportes', /sports? bar/],
];

/** Deduce el estilo de un local a partir de sus etiquetas de OpenStreetMap. No inventa: si no hay pistas, no pone nada. */
export function inferStyles(type: VenueType, name: string, tags: Record<string, string> = {}): string[] {
  const music = norm(['music', 'music:genre', 'music_genre', 'live_music:genre', 'live_music', 'genre', 'club', 'description', 'description:es'].map((k) => tags[k] ?? '').join(' ; '));
  const general = norm([name, tags.theme, tags.cuisine, tags.bar, tags.pub].filter(Boolean).join(' ; ')) + ' ; ' + music;
  const yes = (k: string) => !!tags[k] && tags[k] !== 'no';
  const found = new Set<string>();
  for (const [style, re] of MUSIC_FIELD_RULES) if (re.test(music)) found.add(style);
  for (const [style, re] of NAME_RULES) if (re.test(general)) found.add(style);
  if (yes('live_music') || type === 'sala') found.add('en directo');
  if (yes('dance') || type === 'discoteca') found.add('bailar');
  if (yes('karaoke')) found.add('karaoke');
  if (yes('cocktails') || tags.bar === 'cocktail') found.add('cócteles');
  if (yes('microbrewery')) found.add('cerveza artesana');
  if (yes('outdoor_seating')) found.add('terraza');
  if (['yes', 'only', 'primary', 'welcome'].includes(tags.lgbtq ?? '') || ['yes', 'only'].includes(tags.gay ?? '')) found.add('LGTBIQ+');
  if (yes('sport') || tags.theme === 'sports') found.add('deportes');
  return [...MUSIC, ...VIBES].filter((s) => found.has(s));
}
