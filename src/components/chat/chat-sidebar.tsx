'use client';

import { useState } from 'react';
import { useChatStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  Plus,
  MessageSquare,
  Trash2,
  PanelLeftClose,
  Code2,
} from 'lucide-react';
import type { Conversation } from '@/lib/types';

export function ChatSidebar() {
  const {
    conversations,
    activeConversationId,
    createConversation,
    deleteConversation,
    setActiveConversation,
  } = useChatStore();

  const handleNewChat = () => {
    createConversation();
  };

  const handleSelectConversation = (id: string) => {
    setActiveConversation(id);
  };

  const handleDeleteConversation = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    deleteConversation(id);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-4 pb-2 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
              <Code2 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">المحادثات</h2>
            </div>
          </div>
        </div>
        <Button
          onClick={handleNewChat}
          className="w-full justify-start gap-2 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 h-11"
        >
          <Plus className="h-4 w-4" />
          محادثة جديدة
        </Button>
      </div>

      <Separator className="opacity-60" />

      {/* Conversations List */}
      <ScrollArea className="flex-1 py-2">
        <div className="space-y-0.5 px-2">
          {conversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
              <MessageSquare className="h-10 w-10 text-muted-foreground/30 mb-3" />
              <p className="text-sm text-muted-foreground/60">لا توجد محادثات بعد</p>
              <p className="text-xs text-muted-foreground/40 mt-1">
                ابدأ محادثة جديدة لطرح أسئلتك
              </p>
            </div>
          ) : (
            conversations.map((conv: Conversation) => (
              <ConversationItem
                key={conv.id}
                conversation={conv}
                isActive={conv.id === activeConversationId}
                onSelect={() => handleSelectConversation(conv.id)}
                onDelete={(e) => handleDeleteConversation(e, conv.id)}
              />
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-72 flex-col border-l bg-sidebar/50 backdrop-blur-sm">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar (Sheet) */}
      <Sheet>
        <SheetTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden fixed top-3 right-3 z-40 rounded-xl bg-card border shadow-sm h-10 w-10"
          >
            <PanelLeftClose className="h-5 w-5" />
          </Button>
        </SheetTrigger>
        <SheetContent side="right" className="w-80 p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>المحادثات</SheetTitle>
          </SheetHeader>
          {sidebarContent}
        </SheetContent>
      </Sheet>
    </>
  );
}

function ConversationItem({
  conversation,
  isActive,
  onSelect,
  onDelete,
}: {
  conversation: Conversation;
  isActive: boolean;
  onSelect: () => void;
  onDelete: (e: React.MouseEvent) => void;
}) {
  const messageCount = conversation.messages.length;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={onSelect}
            className={`group w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-right transition-all duration-200 ${
              isActive
                ? 'bg-primary/10 text-primary shadow-sm'
                : 'text-foreground/80 hover:bg-accent hover:text-foreground'
            }`}
          >
            <MessageSquare
              className={`h-4 w-4 shrink-0 ${
                isActive ? 'text-primary' : 'text-muted-foreground/50'
              }`}
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{conversation.title}</p>
              {messageCount > 0 && (
                <p className="text-[11px] text-muted-foreground/60 mt-0.5">
                  {messageCount} رسالة
                </p>
              )}
            </div>
            <button
              onClick={onDelete}
              className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-lg hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </button>
        </TooltipTrigger>
        <TooltipContent side="left">
          <p>{conversation.title}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
