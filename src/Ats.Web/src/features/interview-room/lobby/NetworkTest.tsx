import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { cn } from '@/lib/cn';
import { checkNetwork, type NetworkVerdict } from './networkCheck';
import { canUseRelay } from './relayLoopback';

const VERDICT_TONE: Record<NetworkVerdict, string> = {
  good: 'text-success',
  slow: 'text-warning',
  blocked: 'text-danger',
};

// Below the row of buttons this one is in.
const RESULT_CLASSES = 'order-last basis-full font-bold';

/* Reaches the call relay the way a call would, before the interview, so a blocked network shows up
   while there is still time to switch to another one. */
export function NetworkTest({ roomToken }: { roomToken: string }) {
  const { t } = useTranslation();
  const check = useMutation({ mutationFn: () => checkNetwork(roomToken) });
  const hasRun = check.isSuccess || check.isError;

  if (!canUseRelay()) {
    return <p className={cn(RESULT_CLASSES, 'text-danger')}>{t('interviewRoom.network.unsupported')}</p>;
  }

  return (
    <>
      <Button variant="secondary" disabled={check.isPending} onClick={() => check.mutate()}>
        {check.isPending
          ? t('interviewRoom.network.checking')
          : hasRun
            ? t('interviewRoom.network.again')
            : t('interviewRoom.network.start')}
      </Button>
      {check.isSuccess && (
        <p role="status" className={cn(RESULT_CLASSES, VERDICT_TONE[check.data])}>
          {t(`interviewRoom.network.result.${check.data}`)}
        </p>
      )}
      {check.isError && (
        <p role="alert" className={cn(RESULT_CLASSES, 'text-danger')}>
          {t('interviewRoom.network.failed')}
        </p>
      )}
    </>
  );
}
