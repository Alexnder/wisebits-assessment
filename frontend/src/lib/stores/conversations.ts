import { writable, get } from 'svelte/store';
import { api } from '../api';

export interface User {
  _id: string;
  username: string;
  email: string;
}

export interface Message {
  _id: string;
  conversation: string;
  sender: User;
  content: string;
  createdAt: string;
}

export interface Conversation {
  _id: string;
  participants: User[];
  lastMessage: Message | null;
  updatedAt: string;
}

export const conversations = writable<Conversation[]>([]);
export const messages = writable<Message[]>([]);
export const loadingMessages = writable(false);
export const unreadCounts = writable<Map<string, number>>(new Map());
export const activeConversationId = writable<string>('');

let conversationsLoaded = false;
let loadingPromise: Promise<Conversation[]> | null = null;

export async function loadConversations(force = false): Promise<Conversation[]> {
  if (conversationsLoaded && !force) {
    return get(conversations);
  }
  if (loadingPromise) return loadingPromise;
  loadingPromise = api.get<Conversation[]>('/conversations').then((data) => {
    conversations.set(data);
    conversationsLoaded = true;
    loadingPromise = null;
    return data;
  }).catch((e) => {
    loadingPromise = null;
    throw e;
  });
  return loadingPromise;
}

export function resetConversationsCache() {
  conversationsLoaded = false;
  loadingPromise = null;
}

export async function createConversation(recipientId: string): Promise<Conversation> {
  const conv = await api.post<Conversation>('/conversations', { recipientId });
  conversations.update((list) => {
    if (list.find((c) => c._id === conv._id)) return list;
    return [conv, ...list];
  });
  return conv;
}

export function addConversation(conv: Conversation) {
  conversations.update((list) => {
    if (list.find((c) => c._id === conv._id)) return list;
    return [conv, ...list];
  });
}

export async function loadMessages(conversationId: string) {
  loadingMessages.set(true);
  try {
    messages.set(await api.get<Message[]>(`/messages/${conversationId}`));
  } catch (e) {
    loadingMessages.set(false);
    throw e;
  }
  loadingMessages.set(false);
}

export function addMessage(message: Message) {
  const currentActiveId = get(activeConversationId);

  if (message.conversation === currentActiveId) {
    messages.update((list) => [...list, message]);
  } else {
    unreadCounts.update((map) => {
      const next = new Map(map);
      next.set(message.conversation, (next.get(message.conversation) ?? 0) + 1);
      return next;
    });
  }

  conversations.update((list) =>
    list
      .map((c) =>
        c._id === message.conversation
          ? { ...c, lastMessage: message, updatedAt: message.createdAt }
          : c,
      )
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
  );
}

export function clearUnread(conversationId: string) {
  unreadCounts.update((map) => {
    if (!map.has(conversationId)) {
      return map;
    }
    const next = new Map(map);
    next.delete(conversationId);
    return next;
  });
}
