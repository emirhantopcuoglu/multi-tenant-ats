import type { FormEvent, KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { SendHorizontal } from 'lucide-react';
import { cn, focusRing } from '@/lib/cn';
import { MAX_CHAT_LENGTH } from './chatChannel';
import type { ChatMessage } from './chatLog';

interface ChatPanelProps {
  messages: ChatMessage[];
  draft: string;
  // Nobody else is in the call, so nobody would get it.
  isAlone: boolean;
  onDraftChange(draft: string): void;
  onSend(text: string): void;
}

/* Next to the call on a wide screen, over it on a small one. */
export function ChatPanel({ messages, draft, isAlone, onDraftChange, onSend }: ChatPanelProps) {
  const { t } = useTranslation();
  const text = draft.trim();
  const canSend = text !== '' && !isAlone;
  const send = () => {
    if (!canSend) return;
    onSend(text);
    onDraftChange('');
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    send();
  };
  // Enter also ends a word in some keyboards (Japanese, Chinese); that one is not meant to send.
  const sendOnEnter = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    send();
  };

  return (
    <aside
      aria-label={t('interviewRoom.call.chat.title')}
      className="absolute inset-0 z-20 flex flex-col bg-neutral-900 lg:static lg:w-80 lg:shrink-0"
    >
      <p className="border-b border-white/10 px-4 py-3 text-xs text-white/70">{t('interviewRoom.call.chat.notKept')}</p>
      {/* Reversed, so it stays at the newest message, and also where someone scrolled up to read. */}
      <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto">
        <ol role="log" aria-label={t('interviewRoom.call.chat.messages')} className="space-y-3 p-4">
          {messages.map((message) => (
            <ChatLine key={message.id} message={message} />
          ))}
        </ol>
      </div>
      <form onSubmit={submit} className="flex items-end gap-2 border-t border-white/10 p-3">
        <textarea
          aria-label={t('interviewRoom.call.chat.write')}
          placeholder={t(isAlone ? 'interviewRoom.call.chat.alone' : 'interviewRoom.call.chat.write')}
          value={draft}
          rows={2}
          maxLength={MAX_CHAT_LENGTH}
          onChange={(event) => onDraftChange(event.target.value)}
          onKeyDown={sendOnEnter}
          // Under 16 px, iPhones zoom into the field.
          className={cn('min-w-0 flex-1 resize-none rounded-lg bg-white/10 px-3 py-2 text-base placeholder:text-white/50 lg:text-sm', focusRing)}
        />
        <button
          type="submit"
          aria-label={t('interviewRoom.call.chat.send')}
          title={t('interviewRoom.call.chat.send')}
          disabled={!canSend}
          className={cn('inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-black disabled:opacity-40', focusRing)}
        >
          <SendHorizontal size={18} />
        </button>
      </form>
    </aside>
  );
}

function ChatLine({ message: { sender, text, at } }: { message: ChatMessage }) {
  const { t, i18n } = useTranslation();
  const time = at.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' });
  const role = sender && t(`interviewRoom.call.role.${sender.role}`);
  return (
    <li className={cn('flex flex-col gap-1', sender === null && 'items-end')}>
      <p className="flex max-w-full gap-1.5 text-xs text-white/60">
        <span className="truncate">{sender === null ? t('interviewRoom.call.you') : sender.name || role}</span>
        {/* People choose their own name, so the role stays next to it. */}
        {sender?.name && <span className="shrink-0">{role}</span>}
        <time className="shrink-0">{time}</time>
      </p>
      <p
        className={cn(
          'max-w-[85%] rounded-lg px-3 py-2 text-sm break-words whitespace-pre-wrap',
          sender === null ? 'bg-accent text-accent-fg' : 'bg-white/10',
        )}
      >
        {text}
      </p>
    </li>
  );
}
