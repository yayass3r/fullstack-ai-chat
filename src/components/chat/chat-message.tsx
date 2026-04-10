'use client';

import type { Message } from '@/lib/types';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { MarkdownRenderer } from './markdown-renderer';
import { Bot, User } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { ar } from 'date-fns/locale';

interface ChatMessageProps {
  message: Message;
}

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === 'user';

  const timeAgo = formatDistanceToNow(message.timestamp, {
    addSuffix: true,
    locale: ar,
  });

  return (
    <div className={`message-animate flex items-start gap-3 px-4 py-2 ${isUser ? 'flex-row-reverse' : ''}`}>
      {/* Avatar */}
      <Avatar className="h-8 w-8 shrink-0 mt-1">
        <AvatarFallback
          className={
            isUser
              ? 'bg-primary text-primary-foreground text-xs'
              : 'bg-primary/10 text-primary text-xs'
          }
        >
          {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
        </AvatarFallback>
      </Avatar>

      {/* Message Bubble */}
      <div
        className={`max-w-[80%] sm:max-w-[70%] md:max-w-[65%] ${isUser ? 'items-end' : 'items-start'} flex flex-col gap-1`}
      >
        <div
          className={`rounded-2xl px-4 py-3 shadow-sm ${
            isUser
              ? 'rounded-tl-sm bg-primary text-primary-foreground'
              : 'rounded-tr-sm bg-card border text-card-foreground'
          }`}
        >
          {isUser ? (
            <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
          ) : (
            <div className="text-sm">
              <MarkdownRenderer content={message.content} />
            </div>
          )}
        </div>
        <span
          className={`text-[10px] text-muted-foreground px-1 ${isUser ? 'text-left' : ''}`}
        >
          {timeAgo}
        </span>
      </div>
    </div>
  );
}
