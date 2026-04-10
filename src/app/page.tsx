'use client';

import { useEffect, useCallback, useRef } from 'react';
import { useChatStore } from '@/lib/store';
import { ChatSidebar } from '@/components/chat/chat-sidebar';
import { ChatArea } from '@/components/chat/chat-area';
import { ChatInput } from '@/components/chat/chat-input';
import { ThemeToggle } from '@/components/chat/theme-toggle';
import { Code2, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export default function Home() {
  const {
    activeConversationId,
    isGenerating,
    createConversation,
    addMessage,
    updateAssistantMessage,
    setIsGenerating,
    getActiveConversation,
    syncFromServer,
  } = useChatStore();

  const abortControllerRef = useRef<AbortController | null>(null);

  // Sync conversations from Supabase on mount
  useEffect(() => {
    syncFromServer();
  }, [syncFromServer]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleSend = useCallback(
    async (content: string) => {
      // Create conversation if none active
      if (!activeConversationId) {
        createConversation();
      }

      // Small delay to ensure state is updated
      await new Promise((r) => setTimeout(r, 50));

      const currentId = useChatStore.getState().activeConversationId;
      if (!currentId) return;

      // Add user message
      addMessage(currentId, { role: 'user', content });
      setIsGenerating(true);

      // Get all messages for context
      const conversation = useChatStore.getState().conversations.find(
        (c) => c.id === currentId
      );
      const messages = conversation?.messages || [];

      // Add empty assistant message
      const assistantMessageId = crypto.randomUUID();
      const now = Date.now();
      useChatStore.setState((state) => ({
        conversations: state.conversations.map((conv) =>
          conv.id === currentId
            ? {
                ...conv,
                messages: [
                  ...conv.messages,
                  {
                    id: assistantMessageId,
                    role: 'assistant' as const,
                    content: '',
                    timestamp: now,
                  },
                ],
                updatedAt: now,
              }
            : conv
        ),
      }));

      try {
        abortControllerRef.current = new AbortController();

        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: messages.map((m) => ({ role: m.role, content: m.content })),
          }),
          signal: abortControllerRef.current.signal,
        });

        if (!response.ok) {
          throw new Error('فشل في الاتصال بالخادم');
        }

        const reader = response.body?.getReader();
        if (!reader) throw new Error('لا يمكن قراءة الاستجابة');

        const decoder = new TextDecoder();
        let fullContent = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split('\n');

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const data = line.slice(6).trim();
              if (data === '[DONE]') continue;

              try {
                const parsed = JSON.parse(data);
                if (parsed.content) {
                  fullContent += parsed.content;
                  updateAssistantMessage(currentId, assistantMessageId, fullContent);
                }
              } catch {
                // Skip malformed JSON
              }
            }
          }
        }
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          // Request was cancelled
          const conv = useChatStore.getState().conversations.find(
            (c) => c.id === currentId
          );
          const currentContent =
            conv?.messages.find((m) => m.id === assistantMessageId)?.content || '';
          if (!currentContent) {
            updateAssistantMessage(
              currentId,
              assistantMessageId,
              '❌ تم إلغاء الطلب.'
            );
          }
        } else {
          console.error('Chat error:', error);
          updateAssistantMessage(
            currentId,
            assistantMessageId,
            '❌ حدث خطأ أثناء معالجة طلبك. يرجى المحاولة مرة أخرى.'
          );
        }
      } finally {
        setIsGenerating(false);
        abortControllerRef.current = null;
      }
    },
    [activeConversationId, createConversation, addMessage, updateAssistantMessage, setIsGenerating]
  );

  const activeConversation = getActiveConversation();

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      {/* Sidebar */}
      <ChatSidebar />

      {/* Main Chat Area */}
      <main className="flex flex-1 flex-col min-w-0">
        {/* Header */}
        <header className="flex items-center justify-between border-b bg-background/80 backdrop-blur-xl px-4 py-3 md:pr-16">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
              <Code2 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-foreground flex items-center gap-2">
                مساعد Full-Stack الذكي
                <Badge variant="secondary" className="text-[10px] h-5 px-1.5 gap-1 font-normal">
                  <Sparkles className="h-3 w-3" />
                  AI
                </Badge>
              </h1>
              <p className="text-[11px] text-muted-foreground/60">
                متخصص في تطوير تطبيقات الويب الحديثة
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <ThemeToggle />
          </div>
        </header>

        {/* Messages Area */}
        <ChatArea
          messages={activeConversation?.messages || []}
          isGenerating={isGenerating}
          hasConversation={!!activeConversationId}
        />

        {/* Input */}
        <ChatInput onSend={handleSend} disabled={isGenerating} />
      </main>
    </div>
  );
}
