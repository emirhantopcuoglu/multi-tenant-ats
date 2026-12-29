import { useState, type ReactNode } from 'react';
import { EllipsisVertical } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, Dropdown, IconButton, Modal, ModalActions, useToast } from '@/components/ui';
import type { ResumeEntries, ResumeSection } from '../../../resumeApi';
import type { EntrySummary } from '../../../resumeFormat';
import { RESUME_LIMITS } from '../../../resumeRules';
import { useRemoveResumeEntry } from '../../../useCandidateProfile';
import { EntryRow } from '../EntryRow';
import { ColumnSection } from '@/components/layout/ColumnSection';
import { RemoveDialog } from '../RemoveDialog';

interface ResumeSectionCardProps<S extends ResumeSection> {
  section: S;
  entries: ResumeEntries[S][];
  summarize: (entry: ResumeEntries[S]) => EntrySummary;
  /* Null entry means adding. Mounted only while the dialog is open, so it starts from the saved entry. */
  renderForm: (entry: ResumeEntries[S] | null, onDone: () => void) => ReactNode;
}

/* One list per section: add and edit in a dialog, remove after a confirmation. */
export function ResumeSectionCard<S extends ResumeSection>({
  section,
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
      <ColumnSection
        title={t(`candidateProfile.${keys}.heading`)}
        action={
          <Button variant="ghost" size="sm" disabled={isFull} onClick={() => setEditing({ entry: null })}>
            {t('candidateProfile.resume.add')}
          </Button>
        }
      >
        {entries.length === 0 ? (
          <p className="text-text-muted">{t('candidateProfile.resume.empty')}</p>
        ) : (
          <ul>
            {entries.map((entry) => {
              const summary = summarize(entry);
              return (
                <EntryRow
                  key={entry.id}
                  summary={summary}
                  menu={
                    <EntryMenu
                      name={summary.title}
                      onEdit={() => setEditing({ entry })}
                      onRemove={() => setRemoving(entry)}
                    />
                  }
                />
              );
            })}
          </ul>
        )}
        {isFull && <p className="mt-3 text-text-muted">{t(`candidateProfile.${keys}.limit`, { count: limit })}</p>}
      </ColumnSection>

      <Modal
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        title={editing?.entry ? t(`candidateProfile.${keys}.editTitle`) : t(`candidateProfile.${keys}.addTitle`)}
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

function EntryMenu({ name, onEdit, onRemove }: { name: string; onEdit: () => void; onRemove: () => void }) {
  const { t } = useTranslation();

  return (
    <Dropdown
      trigger={
        <IconButton
          aria-label={t('candidateProfile.resume.entryMenu', { name })}
          icon={<EllipsisVertical size={18} aria-hidden="true" />}
          className="-mr-2.5 shrink-0"
        />
      }
      items={[
        { key: 'edit', label: t('candidateProfile.edit'), onSelect: onEdit },
        { key: 'remove', label: t('candidateProfile.resume.removeConfirm'), onSelect: onRemove, tone: 'danger' },
      ]}
    />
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
    <RemoveDialog
      open={entryId !== null}
      title={t('candidateProfile.resume.removeTitle')}
      description={t('candidateProfile.resume.removeDescription', { name })}
      confirmLabel={t('candidateProfile.resume.removeConfirm')}
      isRemoving={remove.isPending}
      onConfirm={confirm}
      onClose={onClose}
    />
  );
}

/* Save stays enabled while adding, so pressing it shows which fields are missing. */
export function ResumeFormActions({ onCancel, canSave }: { onCancel: () => void; canSave: boolean }) {
  const { t } = useTranslation();

  return (
    <ModalActions>
      <Button variant="secondary" onClick={onCancel}>
        {t('common.cancel')}
      </Button>
      <Button type="submit" disabled={!canSave}>
        {t('common.save')}
      </Button>
    </ModalActions>
  );
}
