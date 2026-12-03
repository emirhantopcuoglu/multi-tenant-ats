import { useState, type ReactNode } from 'react';
import { Pencil, Plus, Trash2, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, IconButton, Modal, useToast } from '@/components/ui';
import type { ResumeEntries, ResumeSection } from '../../../resumeApi';
import { RESUME_LIMITS } from '../../../resumeRules';
import { useRemoveResumeEntry } from '../../../useCandidateProfile';
import { ProfileSection } from '../ProfileSection';

export interface EntrySummary {
  title: string;
  subtitle: string;
  meta: string;
}

interface ResumeSectionCardProps<S extends ResumeSection> {
  section: S;
  icon: LucideIcon;
  entries: ResumeEntries[S][];
  summarize: (entry: ResumeEntries[S]) => EntrySummary;
  /* Null entry means adding. Mounted only while the dialog is open, so it starts from the saved entry. */
  renderForm: (entry: ResumeEntries[S] | null, onDone: () => void) => ReactNode;
}

/* One list per section: add and edit in a dialog, remove after a confirmation. */
export function ResumeSectionCard<S extends ResumeSection>({
  section,
  icon,
  entries,
  summarize,
  renderForm,
}: ResumeSectionCardProps<S>) {
  const { t } = useTranslation();
  /* Null when closed; { entry: null } while adding. */
  const [editing, setEditing] = useState<{ entry: ResumeEntries[S] | null } | null>(null);
  const [removing, setRemoving] = useState<ResumeEntries[S] | null>(null);

  /* Not generic, so the typed t() can check the three keys it stands for. */
  const keys: ResumeSection = section;
  const limit: number = RESUME_LIMITS[keys];
  const isFull = entries.length >= limit;

  return (
    <>
      <ProfileSection
        icon={icon}
        title={t(`candidateProfile.${keys}.heading`)}
        description={t(`candidateProfile.${keys}.description`)}
        action={
          <Button
            variant="secondary"
            leadingIcon={<Plus size={14} aria-hidden="true" />}
            disabled={isFull}
            onClick={() => setEditing({ entry: null })}
          >
            {t('candidateProfile.resume.add')}
          </Button>
        }
      >
        {entries.length === 0 ? (
          <p className="text-sm text-text-muted">{t(`candidateProfile.${keys}.empty`)}</p>
        ) : (
          <ul className="divide-y divide-divider">
            {entries.map((entry) => (
              <EntryRow
                key={entry.id}
                summary={summarize(entry)}
                onEdit={() => setEditing({ entry })}
                onRemove={() => setRemoving(entry)}
              />
            ))}
          </ul>
        )}
        {isFull && <p className="mt-3 text-xs text-text-muted">{t(`candidateProfile.${keys}.limit`, { count: limit })}</p>}
      </ProfileSection>

      <Modal
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        title={editing?.entry ? t(`candidateProfile.${keys}.editTitle`) : t(`candidateProfile.${keys}.addTitle`)}
        className="max-w-lg"
      >
        {editing && renderForm(editing.entry, () => setEditing(null))}
      </Modal>

      <RemoveEntryDialog
        section={section}
        entryId={removing?.id ?? null}
        name={removing ? summarize(removing).title : ''}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}

function EntryRow({ summary, onEdit, onRemove }: { summary: EntrySummary; onEdit: () => void; onRemove: () => void }) {
  const { t } = useTranslation();

  return (
    <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <p className="break-words text-sm font-medium text-text">{summary.title}</p>
        <p className="break-words text-sm text-text-muted">{summary.subtitle}</p>
        <p className="mt-0.5 text-xs text-text-muted">{summary.meta}</p>
      </div>
      <div className="flex shrink-0 gap-1.5">
        <IconButton
          aria-label={t('candidateProfile.resume.editEntry', { name: summary.title })}
          icon={<Pencil size={15} aria-hidden="true" />}
          onClick={onEdit}
        />
        <IconButton
          tone="danger"
          aria-label={t('candidateProfile.resume.removeEntry', { name: summary.title })}
          icon={<Trash2 size={15} aria-hidden="true" />}
          onClick={onRemove}
        />
      </div>
    </li>
  );
}

interface RemoveEntryDialogProps {
  section: ResumeSection;
  entryId: string | null;
  name: string;
  onClose: () => void;
}

function RemoveEntryDialog({ section, entryId, name, onClose }: RemoveEntryDialogProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const remove = useRemoveResumeEntry(section);

  const confirm = () => {
    if (!entryId) return;
    remove.mutate(entryId, {
      onSuccess: () => {
        toast({ title: t('candidateProfile.resume.removed'), tone: 'success' });
        onClose();
      },
      onError: () => toast({ title: t('candidateProfile.resume.removeError'), tone: 'danger' }),
    });
  };

  return (
    <Modal
      open={entryId !== null}
      onOpenChange={(open) => !open && onClose()}
      title={t('candidateProfile.resume.removeTitle')}
      description={t('candidateProfile.resume.removeDescription', { name })}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={remove.isPending}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" onClick={confirm} disabled={remove.isPending}>
            {t('candidateProfile.resume.removeConfirm')}
          </Button>
        </>
      }
    />
  );
}

/* Save stays enabled while adding, so pressing it shows which fields are missing. */
export function ResumeFormActions({ onCancel, canSave }: { onCancel: () => void; canSave: boolean }) {
  const { t } = useTranslation();

  return (
    <div className="flex justify-end gap-2 pt-1">
      <Button variant="secondary" onClick={onCancel}>
        {t('common.cancel')}
      </Button>
      <Button type="submit" disabled={!canSave}>
        {t('common.save')}
      </Button>
    </div>
  );
}
