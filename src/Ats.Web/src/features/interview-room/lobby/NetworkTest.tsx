import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button, Card } from '@/components/ui';
import { checkNetwork, type NetworkCheckResult, type NetworkVerdict } from './networkCheck';
import { canUseRelay } from './relayLoopback';

const VERDICT_TONE: Record<NetworkVerdict, string> = {
  good: 'text-success',
  slow: 'text-warning',
  tcpOnly: 'text-warning',
  blocked: 'text-danger',
};

/* Reaches the call relay the way a call would, before the interview, so a blocked network shows up
   while there is still time to switch to another one. */
export function NetworkTest({ roomToken }: { roomToken: string }) {
  const { t } = useTranslation();
  const check = useMutation({ mutationFn: () => checkNetwork(roomToken) });
  const hasRun = check.isSuccess || check.isError;

  return (
    <Card className="w-full space-y-4">
      <div className="space-y-1">
        <h2 className="text-base font-semibold">{t('interviewRoom.network.title')}</h2>
        <p className="text-sm text-text-muted">{t('interviewRoom.network.intro')}</p>
      </div>
      {!canUseRelay() ? (
        <p className="text-sm text-danger">{t('interviewRoom.network.unsupported')}</p>
      ) : (
        <>
          {check.isSuccess && <NetworkResult result={check.data} />}
          {check.isError && <p className="text-sm text-danger">{t('interviewRoom.network.failed')}</p>}
          <Button
            variant={hasRun ? 'secondary' : 'primary'}
            disabled={check.isPending}
            onClick={() => check.mutate()}
          >
            {check.isPending
              ? t('interviewRoom.network.checking')
              : hasRun
                ? t('interviewRoom.network.again')
                : t('interviewRoom.network.start')}
          </Button>
        </>
      )}
    </Card>
  );
}

function NetworkResult({ result }: { result: NetworkCheckResult }) {
  const { t } = useTranslation();
  return (
    <p role="status" className={`text-sm ${VERDICT_TONE[result.verdict]}`}>
      {t(`interviewRoom.network.result.${result.verdict}`, { ms: result.roundTripMs })}
    </p>
  );
}
