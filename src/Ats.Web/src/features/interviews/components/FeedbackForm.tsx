import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ChoiceGroup, Field, Textarea, useToast } from '@/components/ui';
import { toApiError } from '@/lib/problemDetails';
import { FEEDBACK_RECOMMENDATIONS, type FeedbackRecommendation } from '@/types/enums';
import { useSubmitFeedback } from '../useInterviews';

const RATINGS = [1, 2, 3, 4, 5];

/* Shown until the interviewer has sent theirs; it can't be changed afterwards. The server has the final say
   on who may send one. */
export function FeedbackForm({ interviewId }: { interviewId: string }) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const submit = useSubmitFeedback(interviewId);
  const [rating, setRating] = useState<number | null>(null);
  const [recommendation, setRecommendation] = useState<FeedbackRecommendation | null>(null);
  const [comments, setComments] = useState('');
  const [showsErrors, setShowsErrors] = useState(false);

  const errorMessage = (error: unknown): string => {
    const { code } = toApiError(error);
    if (code === 'interview.duplicate_feedback') return t('interviews.feedback.alreadySent');
    return code === 'interview.feedback_not_eligible' || code === 'http_403'
      ? t('interviews.feedback.notEligible')
      : t('interviews.toast.error');
  };

  const handleSubmit = () => {
    if (rating === null || recommendation === null) {
      setShowsErrors(true);
      return;
    }
    submit.mutate(
      { rating, recommendation, comments: comments.trim() || undefined },
      {
        onSuccess: () => toast({ title: t('interviews.feedback.toast'), tone: 'success' }),
        onError: (error) => toast({ title: errorMessage(error), tone: 'danger' }),
      },
    );
  };

  return (
    <div className="space-y-4">
      <ChoiceGroup
        legend={t('interviews.feedback.rating')}
        className="grid-cols-5"
        value={rating}
        onChange={setRating}
        choices={RATINGS.map((value) => ({ value, label: String(value) }))}
        error={showsErrors && rating === null ? t('interviews.feedback.ratingRequired') : undefined}
      />
      <ChoiceGroup
        legend={t('interviews.feedback.recommendation')}
        className="grid-cols-2 lg:grid-cols-4"
        value={recommendation}
        onChange={setRecommendation}
        choices={FEEDBACK_RECOMMENDATIONS.map((value) => ({ value, label: t(`recommendation.${value}`) }))}
        error={showsErrors && recommendation === null ? t('interviews.feedback.recommendationRequired') : undefined}
      />
      <Field label={t('interviews.feedback.comments')}>
        {({ id }) => (
          <Textarea
            id={id}
            rows={3}
            value={comments}
            onChange={(event) => setComments(event.target.value)}
            placeholder={t('interviews.feedback.commentsPlaceholder')}
          />
        )}
      </Field>
      <Button onClick={handleSubmit} disabled={submit.isPending}>
        {t('interviews.feedback.submit')}
      </Button>
    </div>
  );
}
