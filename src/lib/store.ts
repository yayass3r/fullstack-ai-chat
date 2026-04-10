import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ChatStore, Conversation, Message } from '@/lib/types';

// Track initial sync state
let _hasSyncedFromServer = false;
let _syncPromise: Promise<void> | null = null;

export const useChatStore = create<ChatStore>()(
  persist(
    (set, get) => ({
      conversations: [],
      activeConversationId: null,
      isGenerating: false,

      /**
       * Fetch all conversations from Supabase and merge with local state.
       * Called once on app mount.
       */
      syncFromServer: async () => {
        if (_hasSyncedFromServer) return;
        if (_syncPromise) return _syncPromise;

        _syncPromise = (async () => {
          try {
            const res = await fetch('/api/conversations');
            if (!res.ok) return;

            const data = await res.json();
            const serverConversations: Conversation[] = data.conversations || [];

            if (serverConversations.length === 0) return;

            set((state) => {
              const localMap = new Map(state.conversations.map((c) => [c.id, c]));
              const serverMap = new Map(serverConversations.map((c) => [c.id, c]));

              const merged: Conversation[] = [];

              // Use server conversations as authoritative source
              for (const serverConv of serverConversations) {
                const localConv = localMap.get(serverConv.id);
                // Keep local if it has more unsynced messages
                if (localConv && localConv.messages.length > serverConv.messages.length) {
                  merged.push(localConv);
                } else {
                  merged.push(serverConv);
                }
              }

              // Keep local-only conversations (created offline)
              for (const localConv of state.conversations) {
                if (!serverMap.has(localConv.id)) {
                  merged.push(localConv);
                }
              }

              merged.sort((a, b) => b.updatedAt - a.updatedAt);
              return { conversations: merged };
            });

            _hasSyncedFromServer = true;
          } catch (error) {
            console.error('Failed to sync conversations from server:', error);
          } finally {
            _syncPromise = null;
          }
        })();

        return _syncPromise;
      },

      createConversation: async () => {
        const id = crypto.randomUUID();
        const newConversation: Conversation = {
          id,
          title: 'محادثة جديدة',
          messages: [],
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };

        // Optimistic update: add to local state immediately
        set((state) => ({
          conversations: [newConversation, ...state.conversations],
          activeConversationId: id,
        }));

        // Sync to Supabase (send our ID so it stays consistent)
        try {
          await fetch('/api/conversations', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, title: newConversation.title }),
          });
        } catch (error) {
          console.error('Failed to create conversation on server:', error);
        }
      },

      deleteConversation: async (id: string) => {
        // Optimistic update
        set((state) => {
          const filtered = state.conversations.filter((c) => c.id !== id);
          return {
            conversations: filtered,
            activeConversationId:
              state.activeConversationId === id
                ? filtered[0]?.id ?? null
                : state.activeConversationId,
          };
        });

        // Sync to Supabase
        try {
          await fetch(`/api/messages?projectId=${id}`, { method: 'DELETE' });
        } catch (error) {
          console.error('Failed to delete conversation on server:', error);
        }
      },

      setActiveConversation: (id: string) => {
        set({ activeConversationId: id });
      },

      addMessage: async (conversationId: string, message: Omit<Message, 'id' | 'timestamp'>) => {
        const id = crypto.randomUUID();
        const newMessage: Message = {
          id,
          ...message,
          timestamp: Date.now(),
        };

        // Optimistic update
        set((state) => ({
          conversations: state.conversations.map((conv) =>
            conv.id === conversationId
              ? {
                  ...conv,
                  messages: [...conv.messages, newMessage],
                  updatedAt: Date.now(),
                  title:
                    conv.messages.length === 0 && message.role === 'user'
                      ? message.content.slice(0, 40) + (message.content.length > 40 ? '...' : '')
                      : conv.title,
                }
              : conv
          ),
        }));

        // Sync user messages to Supabase immediately
        if (message.role === 'user') {
          try {
            await fetch('/api/messages', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                projectId: conversationId,
                messageId: id,
                role: message.role,
                content: message.content,
              }),
            });
          } catch (error) {
            console.error('Failed to add message to server:', error);
          }
        }
      },

      updateAssistantMessage: (conversationId: string, messageId: string, content: string) => {
        // Local-only update during streaming (no server sync)
        set((state) => ({
          conversations: state.conversations.map((conv) =>
            conv.id === conversationId
              ? {
                  ...conv,
                  messages: conv.messages.map((msg) =>
                    msg.id === messageId ? { ...msg, content } : msg
                  ),
                  updatedAt: Date.now(),
                }
              : conv
          ),
        }));
      },

      setIsGenerating: (value: boolean) => {
        const previousValue = get().isGenerating;
        set({ isGenerating: value });

        // When generation finishes (true → false), sync the final assistant message
        if (previousValue === true && value === false) {
          const state = get();
          const conv = state.conversations.find((c) => c.id === state.activeConversationId);
          if (conv && conv.messages.length > 0) {
            const lastMsg = conv.messages[conv.messages.length - 1];
            if (lastMsg.role === 'assistant' && lastMsg.content) {
              // Fire-and-forget sync of the final assistant message
              fetch('/api/messages', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  projectId: state.activeConversationId,
                  messageId: lastMsg.id,
                  role: 'assistant',
                  content: lastMsg.content,
                }),
              }).catch((err) => {
                console.error('Failed to sync assistant message:', err);
              });
            }
          }
        }
      },

      getActiveConversation: () => {
        const state = get();
        return state.conversations.find((c) => c.id === state.activeConversationId);
      },
    }),
    {
      name: 'fullstack-chat-storage',
    }
  )
);
