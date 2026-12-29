import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { MessageSquare, Mic, MicOff, MonitorUp, MonitorX, Phone, Power, Video, VideoOff } from 'lucide-react';
import { cn, focusRing } from '@/lib/cn';
import type { LocalMedia } from '../lobby/useLocalMedia';
import { CallNotes } from './CallNotes';
import { EndForEveryoneDialog } from './EndForEveryoneDialog';
import type { ChatPanelState } from './useChatPanel';
import type { ScreenShare } from './useScreenShare';

const MOST_UNREAD_SHOWN = 9;

interface CallControlsProps {
  media: LocalMedia;
  screenShare: ScreenShare;
  chat: ChatPanelState;
  isOtherSharing: boolean;
  // Set only for someone allowed to end the call for everyone.
  roomToken: string | null;
  onLeave(): void;
}

export function CallControls({ media, screenShare, chat, isOtherSharing, roomToken, onLeave }: CallControlsProps) {
  const { t } = useTranslation();
  const isMicOn = media.tracks.audio !== null;
  const isCameraOn = media.tracks.video !== null;

  return (
    <footer className="shrink-0 px-1.5 py-1.5 md:px-4 md:py-2.5 md:tall:py-4">
      <CallNotes media={media} screenShare={screenShare} />
      <div className="flex justify-center gap-1.5 md:gap-2.5">
        <ControlButton
          label={t(isMicOn ? 'interviewRoom.lobby.micTurnOff' : 'interviewRoom.lobby.micTurnOn')}
          caption={t(isMicOn ? 'interviewRoom.lobby.microphone' : 'interviewRoom.call.caption.micOff')}
          icon={isMicOn ? <Mic size={20} /> : <MicOff size={20} />}
          tone={isMicOn ? 'default' : 'marked'}
          onClick={() => void media.setEnabled('audio', !isMicOn)}
        />
        <ControlButton
          label={t(isCameraOn ? 'interviewRoom.lobby.cameraTurnOff' : 'interviewRoom.lobby.cameraTurnOn')}
          caption={t(isCameraOn ? 'interviewRoom.lobby.camera' : 'interviewRoom.lobby.cameraOff')}
          icon={isCameraOn ? <Video size={20} /> : <VideoOff size={20} />}
          tone={isCameraOn ? 'default' : 'marked'}
          onClick={() => void media.setEnabled('video', !isCameraOn)}
        />
        {screenShare.isSupported && <ShareButton screenShare={screenShare} isOtherSharing={isOtherSharing} />}
        <ChatButton chat={chat} />
        <ControlButton
          label={t('interviewRoom.call.leave')}
          caption={t('interviewRoom.call.caption.leave')}
          icon={<Phone size={20} className="rotate-[135deg]" />}
          tone="danger"
          onClick={onLeave}
        />
        {roomToken !== null && <EndButton roomToken={roomToken} />}
      </div>
    </footer>
  );
}

/* One screen at a time: only one of them can be shown large. */
function ShareButton({ screenShare, isOtherSharing }: { screenShare: ScreenShare; isOtherSharing: boolean }) {
  const { t } = useTranslation();
  if (screenShare.track !== null) {
    return (
      <ControlButton
        label={t('interviewRoom.call.stopSharing')}
        caption={t('interviewRoom.call.stopSharing')}
        icon={<MonitorX size={20} />}
        tone="marked"
        onClick={screenShare.stop}
      />
    );
  }
  return (
    <ControlButton
      label={t(isOtherSharing ? 'interviewRoom.call.otherSharing' : 'interviewRoom.call.share')}
      caption={t('interviewRoom.call.caption.share')}
      icon={<MonitorUp size={20} />}
      isDisabled={isOtherSharing}
      onClick={() => void screenShare.start()}
    />
  );
}

function ChatButton({ chat }: { chat: ChatPanelState }) {
  const { t } = useTranslation();
  const label = chat.isOpen
    ? t('interviewRoom.call.chat.close')
    : chat.unread > 0
      ? t('interviewRoom.call.chat.openUnread', { count: chat.unread })
      : t('interviewRoom.call.chat.open');
  return (
    <ControlButton
      label={label}
      caption={t('interviewRoom.call.chat.title')}
      icon={
        <span className="relative">
          <MessageSquare size={20} />
          {chat.unread > 0 && (
            <span className="absolute -right-4 -top-2.5 min-w-5 rounded-xs bg-highlight px-1 text-center text-xs/5 font-bold text-highlight-fg">
              {chat.unread > MOST_UNREAD_SHOWN ? `${MOST_UNREAD_SHOWN}+` : chat.unread}
            </span>
          )}
        </span>
      }
      tone={chat.isOpen ? 'highlighted' : 'default'}
      onClick={chat.toggle}
    />
  );
}

function EndButton({ roomToken }: { roomToken: string }) {
  const { t } = useTranslation();
  const [isConfirming, setIsConfirming] = useState(false);
  return (
    <>
      <ControlButton
        label={t('interviewRoom.call.endForEveryone')}
        caption={t('interviewRoom.call.endDialog.confirm')}
        icon={<Power size={20} />}
        onClick={() => setIsConfirming(true)}
      />
      <EndForEveryoneDialog roomToken={roomToken} open={isConfirming} onOpenChange={setIsConfirming} />
    </>
  );
}

const controlToneClasses = {
  default: 'bg-accent-subtle enabled:hover:bg-divider',
  // Off, or running: something the person should not forget about.
  marked: 'bg-white text-frame hover:bg-white/90',
  highlighted: 'bg-highlight text-highlight-fg hover:opacity-90',
  danger: 'bg-hang-up text-white hover:brightness-110',
};

interface ControlButtonProps {
  /* What a click does. */
  label: string;
  /* The short visible name; there is no room for it on phones. */
  caption: string;
  icon: ReactNode;
  tone?: keyof typeof controlToneClasses;
  isDisabled?: boolean;
  onClick(): void;
}

function ControlButton({ label, caption, icon, tone = 'default', isDisabled = false, onClick }: ControlButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={isDisabled}
      onClick={onClick}
      className={cn(
        'flex h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1.5 rounded-md transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-40 md:w-23 md:flex-none md:tall:h-21 md:tall:px-1.5',
        controlToneClasses[tone],
        focusRing,
      )}
    >
      {icon}
      <span className="hidden min-h-9 items-center text-center text-[0.8125rem]/tight font-bold md:tall:flex">{caption}</span>
    </button>
  );
}
