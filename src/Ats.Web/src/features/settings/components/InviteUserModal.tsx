import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Field, FieldGroup, Input, Modal, Select, useToast } from '@/components/ui';
import { toApiError } from '@/lib/problemDetails';
import { ROLES, type Role } from '@/types/enums';
import { useInviteUser } from '../useInviteUser';

interface InviteUserModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// A basic shape check; the backend decides the rest.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULT_ROLE: Role = 'Recruiter';
const FORM_ID = 'invite-user';

export function InviteUserModal({ open, onOpenChange }: InviteUserModalProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const invite = useInviteUser();

  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>(DEFAULT_ROLE);
  const [emailError, setEmailError] = useState<string>();

  // Reset when the dialog opens. Done during render, not in an effect, so the old draft is never painted.
  const [prevOpen, setPrevOpen] = useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      setEmail('');
      setRole(DEFAULT_ROLE);
      setEmailError(undefined);
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmedEmail = email.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setEmailError(t(trimmedEmail ? 'validation.email' : 'validation.required'));
      return;
    }

    invite.mutate(
      { email: trimmedEmail, role },
      {
        onSuccess: () => {
          onOpenChange(false);
          toast({ title: t('settings.invite.sent'), tone: 'success' });
        },
        onError: (error) => {
          if (toApiError(error).code === 'invite.email_in_use') setEmailError(t('settings.invite.emailInUse'));
          else toast({ title: t('settings.invite.error'), tone: 'danger' });
        },
      },
    );
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t('settings.invite.title')}
      description={t('settings.invite.subtitle')}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={invite.isPending}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form={FORM_ID} disabled={invite.isPending}>
            {t('settings.invite.send')}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate>
        <FieldGroup>
          <Field label={t('settings.invite.email')} error={emailError}>
            {({ id, describedById, invalid }) => (
              <Input
                id={id}
                type="email"
                aria-describedby={describedById}
                invalid={invalid}
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setEmailError(undefined);
                }}
              />
            )}
          </Field>
          <Field label={t('settings.invite.role')}>
            {({ id }) => (
              <Select id={id} value={role} onChange={(event) => setRole(event.target.value as Role)}>
                {ROLES.map((value) => (
                  <option key={value} value={value}>
                    {t(`role.${value}`)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </FieldGroup>
      </form>
    </Modal>
  );
}
