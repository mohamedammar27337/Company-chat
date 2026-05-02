import { create } from "zustand";
import { Group, Message, TypingUser } from "@/types";

interface ChatStore {
  // Groups
  groups: Group[];
  activeGroupId: string | null;
  setGroups: (groups: Group[]) => void;
  addGroup: (group: Group) => void;
  updateGroup: (id: string, updates: Partial<Group>) => void;
  setActiveGroup: (id: string | null) => void;
  updateGroupLastMessage: (groupId: string, message: Message) => void;

  // Messages
  messages: Record<string, Message[]>; // groupId → messages
  hasMore: Record<string, boolean>;
  isLoadingMessages: boolean;

  setMessages: (groupId: string, messages: Message[], hasMore: boolean) => void;
  prependMessages: (groupId: string, messages: Message[], hasMore: boolean) => void;
  addMessage: (groupId: string, message: Message) => void;
  updateMessage: (groupId: string, messageId: string, updates: Partial<Message>) => void;
  deleteMessage: (groupId: string, messageId: string) => void;
  updateReactions: (groupId: string, messageId: string, reactions: Message["reactions"]) => void;
  addSeenBy: (groupId: string, messageIds: string[], userId: string) => void;
  setLoadingMessages: (val: boolean) => void;

  // Typing
  typingUsers: Record<string, TypingUser[]>;
  setTyping: (groupId: string, user: TypingUser) => void;
  removeTyping: (groupId: string, userId: string) => void;

  // Socket
  isSocketConnected: boolean;
  setSocketConnected: (val: boolean) => void;

  // Sidebar
  isSidebarOpen: boolean;
  toggleSidebar: () => void;
  setSidebarOpen: (val: boolean) => void;

  // Search
  searchQuery: string;
  searchResults: Message[];
  setSearchQuery: (q: string) => void;
  setSearchResults: (results: Message[]) => void;
}

export const useChatStore = create<ChatStore>((set, get) => ({
  // ─── Groups ─────────────────────────────────────────────────────────────────
  groups: [],
  activeGroupId: null,

  setGroups: (groups) => set({ groups }),
  addGroup: (group) => set((s) => ({ groups: [group, ...s.groups] })),
  updateGroup: (id, updates) =>
    set((s) => ({
      groups: s.groups.map((g) => (g._id === id ? { ...g, ...updates } : g)),
    })),
  setActiveGroup: (id) => set({ activeGroupId: id }),

  updateGroupLastMessage: (groupId, message) =>
    set((s) => ({
      groups: s.groups
        .map((g) =>
          g._id === groupId
            ? { ...g, lastMessage: message, lastMessageAt: message.createdAt }
            : g
        )
        .sort((a, b) => {
          const aTime = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
          const bTime = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
          return bTime - aTime;
        }),
    })),

  // ─── Messages ───────────────────────────────────────────────────────────────
  messages: {},
  hasMore: {},
  isLoadingMessages: false,

  setMessages: (groupId, messages, hasMore) =>
    set((s) => ({
      messages: { ...s.messages, [groupId]: messages },
      hasMore: { ...s.hasMore, [groupId]: hasMore },
    })),

  prependMessages: (groupId, messages, hasMore) =>
    set((s) => ({
      messages: {
        ...s.messages,
        [groupId]: [...messages, ...(s.messages[groupId] || [])],
      },
      hasMore: { ...s.hasMore, [groupId]: hasMore },
    })),

  addMessage: (groupId, message) =>
    set((s) => ({
      messages: {
        ...s.messages,
        [groupId]: [...(s.messages[groupId] || []), message],
      },
    })),

  updateMessage: (groupId, messageId, updates) =>
    set((s) => ({
      messages: {
        ...s.messages,
        [groupId]: (s.messages[groupId] || []).map((m) =>
          m._id === messageId ? { ...m, ...updates } : m
        ),
      },
    })),

  deleteMessage: (groupId, messageId) =>
    set((s) => ({
      messages: {
        ...s.messages,
        [groupId]: (s.messages[groupId] || []).map((m) =>
          m._id === messageId
            ? { ...m, isDeleted: true, text: null, attachment: null, deletedMessage: "تم حذف هذه الرسالة" }
            : m
        ),
      },
    })),

  updateReactions: (groupId, messageId, reactions) =>
    set((s) => ({
      messages: {
        ...s.messages,
        [groupId]: (s.messages[groupId] || []).map((m) =>
          m._id === messageId ? { ...m, reactions } : m
        ),
      },
    })),

  addSeenBy: (groupId, messageIds, userId) =>
    set((s) => ({
      messages: {
        ...s.messages,
        [groupId]: (s.messages[groupId] || []).map((m) =>
          messageIds.includes(m._id)
            ? {
                ...m,
                seenBy: m.seenBy.some((sb) =>
                  typeof sb.user === "string" ? sb.user === userId : sb.user.id === userId
                )
                  ? m.seenBy
                  : [...m.seenBy, { user: { id: userId }, seenAt: new Date().toISOString() }],
              }
            : m
        ),
      },
    })),

  setLoadingMessages: (val) => set({ isLoadingMessages: val }),

  // ─── Typing ──────────────────────────────────────────────────────────────────
  typingUsers: {},

  setTyping: (groupId, user) =>
    set((s) => {
      const existing = s.typingUsers[groupId] || [];
      const filtered = existing.filter((u) => u.userId !== user.userId);
      return { typingUsers: { ...s.typingUsers, [groupId]: [...filtered, user] } };
    }),

  removeTyping: (groupId, userId) =>
    set((s) => ({
      typingUsers: {
        ...s.typingUsers,
        [groupId]: (s.typingUsers[groupId] || []).filter((u) => u.userId !== userId),
      },
    })),

  // ─── Socket ──────────────────────────────────────────────────────────────────
  isSocketConnected: false,
  setSocketConnected: (val) => set({ isSocketConnected: val }),

  // ─── Sidebar ─────────────────────────────────────────────────────────────────
  isSidebarOpen: true,
  toggleSidebar: () => set((s) => ({ isSidebarOpen: !s.isSidebarOpen })),
  setSidebarOpen: (val) => set({ isSidebarOpen: val }),

  // ─── Search ──────────────────────────────────────────────────────────────────
  searchQuery: "",
  searchResults: [],
  setSearchQuery: (q) => set({ searchQuery: q }),
  setSearchResults: (results) => set({ searchResults: results }),
}));
