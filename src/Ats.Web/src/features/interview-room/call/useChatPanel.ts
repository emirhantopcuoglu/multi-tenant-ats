import { useState } from 'react';
import { countUnread, type ChatMessage } from './chatLog';

export interface ChatPanelState {
  isOpen: boolean;
  unread: number;
  // Kept here, so closing the panel doesn't lose a half-written message.
  draft: string;
  setDraft(draft: string): void;
  toggle(): void;
}

export function useChatPanel(messages: ChatMessage[]): ChatPanelState {
  const [isOpen, setIsOpen] = useState(false);
  const [lastSeenId, setLastSeenId] = useState(0);
  const [draft, setDraft] = useState('');
  const toggle = () => {
    setIsOpen(!isOpen);
    setLastSeenId(messages.at(-1)?.id ?? 0);
  };
  return { isOpen, unread: isOpen ? 0 : countUnread(messages, lastSeenId), draft, setDraft, toggle };
}
