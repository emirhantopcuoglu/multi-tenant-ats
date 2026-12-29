import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { buttonClasses } from '@/components/ui';
import type { RoomEntry } from '@/features/interview-room/roomEntry';

interface RoomLinkProps {
  entry: RoomEntry;
  /* On a lilac box. */
  isHighlighted?: boolean;
}

/* Devices can be tested in the lobby before the room opens. */
export function RoomLink({ entry, isHighlighted = false }: RoomLinkProps) {
  const { t } = useTranslation();
  if (!('token' in entry)) return null;

  const isOpen = entry.kind === 'open';
  const variant = isOpen ? 'primary' : 'secondary';
  const highlightVariant = isOpen ? 'onHighlight' : 'onHighlightSecondary';
  return (
    <Link to={`/interview-room/${entry.token}`} className={buttonClasses(isHighlighted ? highlightVariant : variant)}>
      {isOpen ? t('interviewRoom.entry.join') : t('interviewRoom.entry.testDevices')}
    </Link>
  );
}
