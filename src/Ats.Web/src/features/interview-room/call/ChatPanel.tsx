import type { FormEvent, KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { SendHorizontal, X } from 'lucide-react';
import { Button, Field, IconButton, Textarea } from '@/components/ui';
import { formatTime } from '@/lib/formatDay';
import { MAX_CHAT_LENGTH } from './chatChannel';
import type { ChatMessage } from './chatLog';

interface ChatPanelProps {
  messages: ChatMessage[];
  draft: string;
  // Nobody else is in the call, so nobody would get it.
  isAlone: boolean;
  onDraftChange(draft: string): void;
  onSend(text: string): void;
  onClose(): void;
}

/* Next to the call on a wide screen, over it on a small one. */
export function ChatPanel({ messages, draft, isAlone, onDraftChange, onSend, onClose }: ChatPanelProps) {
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
      className="absolute inset-x-1.5 inset-y-0 z-20 flex flex-col rounded-[10px] bg-bg text-text md:inset-x-4 lg:static lg:w-82.5 lg:shrink-0"
    >
      <div className="flex items-center justify-between py-2 pl-4 pr-1.5">
        <h2 className="text-xl font-bold tracking-tight">{t('interviewRoom.call.chat.title')}</h2>
        <IconButton aria-label={t('common.close')} icon={<X size={20} />} onClick={onClose} />
      </div>
      {/* Reversed, so it stays at the newest message, and also where someone scrolled up to read. */}
      <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto px-4">
        <ol role="log" aria-label={t('interviewRoom.call.chat.messages')} className="space-y-3 pb-2 pt-3">
          {messages.map((message) => (
            <ChatLine key={message.id} message={message} />
          ))}
        </ol>
        <p className="text-sm text-text-muted">{t('interviewRoom.call.chat.notKept')}</p>
      </div>
      <form onSubmit={submit} className="flex items-end gap-2 p-3">
        <div className="min-w-0 flex-1">
          <Field label={t('interviewRoom.call.chat.write')}>
            {({ id }) => (
              <Textarea
                id={id}
                placeholder={isAlone ? t('interviewRoom.call.chat.alone') : undefined}
                value={draft}
                rows={1}
                maxLength={MAX_CHAT_LENGTH}
                onChange={(event) => onDraftChange(event.target.value)}
                onKeyDown={sendOnEnter}
                className="field-sizing-content max-h-32 resize-none!"
              />
            )}
          </Field>
        </div>
        <Button
          type="submit"
          aria-label={t('interviewRoom.call.chat.send')}
          title={t('interviewRoom.call.chat.send')}
          disabled={!canSend}
          className="px-3!"
        >
          <SendHorizontal size={18} />
        </Button>
      </form>
    </aside>
  );
}

function ChatLine({ message: { sender, text, at } }: { message: ChatMessage }) {
  const { t, i18n } = useTranslation();
  const role = sender && t(`interviewRoom.call.role.${sender.role}`);
  return (
    <li>
      <p className="flex items-baseline gap-2">
        <span className="truncate font-bold">{sender === null ? t('interviewRoom.call.you') : sender.name || role}</span>
        {/* People choose their own name, so the role stays next to it. */}
        {sender?.name && <span className="shrink-0 text-sm text-text-muted">{role}</span>}
        <time className="shrink-0 text-sm text-text-muted">{formatTime(at.toISOString(), i18n.language)}</time>
      </p>
      <p className="wrap-break-word whitespace-pre-wrap">{text}</p>
    </li>
  );
}
