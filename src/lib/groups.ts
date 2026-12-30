import { useCallback, useEffect, useRef, useState } from 'react';
import type { Venue } from '../data/types';
import { remember } from './places';
import { supabase } from './supabase';

export type Group = {
  id: string; name: string; emoji: string; invite_code: string; created_by: string | null; member_count: number;
  last_body: string | null; last_venue: string | null; last_author: string | null; last_at: string | null;
};
export type Member = { id: string; name: string; avatar: string };
export type Message = { id: string; user_id: string; body: string; venues: Venue[] | null; created_at: string };

type Err = { message: string; code?: string };
const must = <T>(r: { data: T | null; error: Err | null }): T => {
  if (r.error) throw r.error;
  return r.data as T;
};

export const listGroups = async () => must<Group[]>(await supabase.rpc('my_groups'));
export const createGroup = async (name: string, emoji: string) => must<string>(await supabase.rpc('create_group', { group_name: name, group_emoji: emoji }));
export const joinGroup = async (code: string) => must<string>(await supabase.rpc('join_group', { code }));

export async function listMembers(groupId: string): Promise<Member[]> {
  const rows = must<any[]>(
    await supabase.from('group_members').select('joined_at, profiles(id, name, avatar)').eq('group_id', groupId).order('joined_at'),
  );
  return rows.map((r) => r.profiles).filter(Boolean);
}

export async function removeMember(groupId: string, userId: string) {
  const { error } = await supabase.from('group_members').delete().eq('group_id', groupId).eq('user_id', userId);
  if (error) throw error;
}

export async function sendMessage(groupId: string, body: string, venues: Venue[] | null = null) {
  const { error } = await supabase.from('messages').insert({ group_id: groupId, body: body.trim(), venues });
  if (error) throw error;
}

export async function deleteMessage(id: string) {
  const { error } = await supabase.from('messages').delete().eq('id', id);
  if (error) throw error;
}

/** Sitios que se han compartido en el grupo, sin repetir y del más nuevo al más antiguo. */
export async function sharedVenues(groupId: string): Promise<Venue[]> {
  const rows = must<{ venues: Venue[] }[]>(
    await supabase.from('messages').select('venues').eq('group_id', groupId).not('venues', 'is', null).order('created_at', { ascending: false }).limit(100),
  );
  const list = [...new Map(rows.flatMap((r) => r.venues).map((v) => [v.id, v])).values()];
  remember(list);
  return list;
}

const PAGE = 40;

/** Chat del grupo: tiempo real y, por si falla la conexión en directo, una consulta periódica. */
export function useChat(groupId: string) {
  const [messages, setMessages] = useState<Message[]>([]); // del más nuevo al más antiguo
  const [error, setError] = useState<Err | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const alive = useRef(true);
  const loadingOlder = useRef(false);

  const page = useCallback(
    async (before?: string) => {
      let q = supabase.from('messages').select('id, user_id, body, venues, created_at').eq('group_id', groupId);
      if (before) q = q.lt('created_at', before);
      const rows = must<Message[]>(await q.order('created_at', { ascending: false }).limit(PAGE));
      rows.forEach((m) => m.venues && remember(m.venues));
      return rows;
    },
    [groupId],
  );

  const refresh = useCallback(async () => {
    try {
      const rows = await page();
      if (!alive.current) return;
      setMessages((prev) => {
        // La última página manda (así desaparecen los borrados); lo más antiguo ya cargado se conserva.
        const oldest = rows.at(-1)?.created_at;
        const older = rows.length === PAGE && oldest ? prev.filter((m) => m.created_at < oldest) : [];
        if (!older.length) setHasMore(rows.length === PAGE);
        const next = [...rows, ...older];
        const same = next.length === prev.length && next.every((m, i) => m.id === prev[i].id);
        return same ? prev : next;
      });
      setError(null);
    } catch (e) {
      if (alive.current) setError(e as Err);
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [page]);

  const loadOlder = useCallback(async () => {
    const last = messages.at(-1);
    if (!last || !hasMore || loadingOlder.current) return;
    loadingOlder.current = true;
    try {
      const rows = await page(last.created_at);
      if (!alive.current) return;
      setHasMore(rows.length === PAGE);
      setMessages((prev) => [...prev, ...rows.filter((r) => !prev.some((m) => m.id === r.id))]);
    } catch {
      // Se reintenta al volver a deslizar.
    } finally {
      loadingOlder.current = false;
    }
  }, [messages, hasMore, page]);

  useEffect(() => {
    alive.current = true;
    let live = false;
    let ticks = 0;
    refresh();
    const channel = supabase
      .channel(`chat-${groupId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `group_id=eq.${groupId}` }, () => refresh())
      .subscribe((status) => {
        live = status === 'SUBSCRIBED';
        if (live) refresh();
      });
    const timer = setInterval(() => {
      ticks += 1;
      if (!live || ticks % 5 === 0) refresh();
    }, 4000);
    return () => {
      alive.current = false;
      clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [groupId, refresh]);

  return { messages, error, loading, hasMore, refresh, loadOlder };
}

export const inviteText = (g: { name: string; invite_code: string }) =>
  `Únete a mi grupo «${g.name}» en +Night 🌙\nAbre la app, entra en Grupos → Unirme con código y escribe: ${g.invite_code}`;

export function timeText(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
