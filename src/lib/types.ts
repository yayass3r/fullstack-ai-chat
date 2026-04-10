export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
}

export interface ChatStore {
  conversations: Conversation[];
  activeConversationId: string | null;
  isGenerating: boolean;

  // Actions
  syncFromServer: () => Promise<void>;
  createConversation: () => void;
  deleteConversation: (id: string) => void;
  setActiveConversation: (id: string) => void;
  addMessage: (conversationId: string, message: Omit<Message, 'id' | 'timestamp'>) => void;
  updateAssistantMessage: (conversationId: string, messageId: string, content: string) => void;
  setIsGenerating: (value: boolean) => void;
  getActiveConversation: () => Conversation | undefined;
}
