import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Pencil, Plus, ScrollText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, useToast } from '@/components/ui';
import { ExpandableText } from '@/components/ExpandableText';
import { coverLetterError } from '../../coverLetter';
import { useSetCandidateCoverLetter } from '../../useCandidateProfile';
import { CoverLetterTextarea } from '../CoverLetterTextarea';
import { ProfileSection } from './ProfileSection';

/* Edited in place: a long text is easier to write in the page than in a dialog. */
export function CoverLetterCard({ coverLetter }: { coverLetter: string | null }) {
  const { t } = useTranslation();
  const [isEditing, setIsEditing] = useState(false);

  return (
    <ProfileSection
      icon={ScrollText}
      title={t('candidateProfile.coverLetter.heading')}
      description={t('candidateProfile.coverLetter.description')}
      action={
        !isEditing && (
          <Button
            variant="secondary"
            leadingIcon={coverLetter ? <Pencil size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
            onClick={() => setIsEditing(true)}
          >
            {coverLetter ? t('candidateProfile.edit') : t('candidateProfile.coverLetter.add')}
          </Button>
        )
      }
    >
      {isEditing ? (
        <CoverLetterForm coverLetter={coverLetter} onDone={() => setIsEditing(false)} />
      ) : coverLetter ? (
        <ExpandableText text={coverLetter} lines={6} className="text-text" />
      ) : (
        <p className="text-sm text-text-muted">{t('candidateProfile.coverLetter.empty')}</p>
      )}
    </ProfileSection>
  );
}

function CoverLetterForm({ coverLetter, onDone }: { coverLetter: string | null; onDone: () => void }) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const save = useSetCandidateCoverLetter();

  /* Blank is allowed: saving it removes the letter. */
  const schema = useMemo(
    () =>
      z.object({
        coverLetter: z
          .string()
          .trim()
          .superRefine((letter, ctx) => {
            const error = letter === '' ? null : coverLetterError(letter, t);
            if (error) ctx.addIssue({ code: 'custom', message: error });
          }),
      }),
    [t],
  );

  const { register, control, handleSubmit, setValue, formState } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { coverLetter: coverLetter ?? '' },
  });
  const typed = useWatch({ control, name: 'coverLetter' });

  const onSubmit = handleSubmit(({ coverLetter: letter }) => {
    save.mutate(letter || null, {
      onSuccess: (profile) => {
        toast({
          title: profile.coverLetter
            ? t('candidateProfile.coverLetter.saved')
            : t('candidateProfile.coverLetter.removed'),
          tone: 'success',
        });
        onDone();
      },
      onError: () => toast({ title: t('candidateProfile.coverLetter.saveError'), tone: 'danger' }),
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-3">
      <CoverLetterTextarea
        aria-label={t('candidateProfile.coverLetter.heading')}
        placeholder={t('candidateProfile.coverLetter.placeholder')}
        length={typed.length}
        error={formState.errors.coverLetter?.message}
        {...register('coverLetter')}
      />

      <div className="flex flex-wrap items-center gap-2">
        {typed !== '' && (
          <Button variant="ghost" onClick={() => setValue('coverLetter', '', { shouldDirty: true })}>
            {t('candidateProfile.coverLetter.clear')}
          </Button>
        )}
        <div className="ml-auto flex gap-2">
          <Button variant="secondary" onClick={onDone}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={!formState.isDirty || save.isPending}>
            {t('common.save')}
          </Button>
        </div>
      </div>
    </form>
  );
}
