// Profile settings for both sides: contact details, a short bio, and deleting the account.
import { useEffect, useId, useState, type FormEvent } from 'react';
import {
  isValidPhone,
  isValidUrl,
  parseSkills,
  PROFILE_LIMITS as L,
} from '../../shared/flow/profile';
import { isDemoAccountEmail } from '../../shared/flow/demoAccounts';
import type { UserDoc } from '../../shared/flow/types';
import { callApi } from '../firebase/api';
import { signOutFromHome } from '../firebase/session';
import { useSession } from '../firebase/sessionContext';
import { useAction } from './actions';
import { Notice, PageHead } from './ui';

interface Form {
  name: string;
  phone: string;
  city: string;
  company: string;
  bio: string;
  skills: string;
  portfolioUrl: string;
}

const formFrom = (p: UserDoc): Form => ({
  name: p.name ?? '',
  phone: p.phone ?? '',
  city: p.city ?? '',
  company: p.company ?? '',
  bio: p.bio ?? '',
  skills: (p.skills ?? []).join(', '),
  portfolioUrl: p.portfolioUrl ?? '',
});

function validate(form: Form, freelancer: boolean): Partial<Record<keyof Form, string>> {
  const errors: Partial<Record<keyof Form, string>> = {};
  if (!form.name.trim()) errors.name = 'Enter your name.';
  if (form.phone.trim() && !isValidPhone(form.phone.trim()))
    errors.phone = 'Use a 10-digit Indian mobile (e.g. 98765 43210) or +country code number.';
  if (form.bio.trim().length > L.bio) errors.bio = `Keep the bio under ${L.bio} characters.`;
  if (freelancer) {
    const skills = parseSkills(form.skills);
    if (skills.length > L.skills) errors.skills = `List at most ${L.skills} skills.`;
    else if (skills.some((s) => s.length > L.skill))
      errors.skills = `Keep each skill under ${L.skill} characters.`;
    if (form.portfolioUrl.trim() && !isValidUrl(form.portfolioUrl.trim()))
      errors.portfolioUrl = 'Enter a full link starting with https://';
  }
  return errors;
}

export function Profile() {
  const { user, profile, isDemo, loading } = useSession();
  const ids = {
    name: useId(),
    phone: useId(),
    city: useId(),
    company: useId(),
    bio: useId(),
    skills: useId(),
    portfolioUrl: useId(),
    confirm: useId(),
  };
  const [form, setForm] = useState<Form | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [saved, setSaved] = useState(false);
  const save = useAction();
  const remove = useAction();
  const [confirming, setConfirming] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  // Fill the form once the profile arrives (not on every live update, so typing is never lost).
  useEffect(() => {
    if (profile && form === null) setForm(formFrom(profile));
  }, [profile, form]);

  if (loading) return <p className="portal-loading">Loading your profile…</p>;
  if (!user || !profile) return <Notice tone="error">Sign in to see your profile.</Notice>;
  if (isDemo)
    return (
      <section className="portal-narrow card">
        <PageHead title="Profile" />
        <Notice>
          Demo accounts do not have a profile. Create an account to save your details.
        </Notice>
      </section>
    );
  if (!form) return <p className="portal-loading">Loading your profile…</p>;

  const freelancer = profile.role === 'freelancer';
  // Shared demo accounts are read-only on the server: show the details, but no Save or Delete.
  const locked = isDemoAccountEmail(user.email ?? profile.email);
  const set = (key: keyof Form) => (value: string) => {
    setForm({ ...form, [key]: value });
    setSaved(false);
    if (errors[key]) setErrors({ ...errors, [key]: undefined });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validate(form, freelancer);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    const body = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      city: form.city.trim(),
      company: form.company.trim(),
      bio: form.bio.trim(),
      ...(freelancer
        ? { skills: parseSkills(form.skills), portfolioUrl: form.portfolioUrl.trim() }
        : {}),
    };
    const ok = await save.run(() => callApi('users/profile', body));
    if (ok !== undefined) setSaved(true);
  };

  const deleteAccount = () =>
    remove.run(async () => {
      await callApi('users/delete', { confirm: 'DELETE' });
      await signOutFromHome();
    });

  const field = (
    key: keyof Form,
    label: string,
    opts: { type?: string; max: number; hint?: string; autoComplete?: string },
  ) => (
    <div className="portal-field">
      <label className="field-label" htmlFor={ids[key]}>
        {label}
      </label>
      <input
        id={ids[key]}
        className="portal-input"
        type={opts.type ?? 'text'}
        value={form[key]}
        maxLength={opts.max}
        autoComplete={opts.autoComplete}
        readOnly={locked}
        onChange={(e) => set(key)(e.target.value)}
        aria-invalid={errors[key] ? true : undefined}
      />
      {opts.hint && !errors[key] && <p className="field-hint">{opts.hint}</p>}
      {errors[key] && (
        <p className="message-error" role="alert">
          {errors[key]}
        </p>
      )}
    </div>
  );

  return (
    <div className="portal-narrow profile-page">
      <section className="card" aria-labelledby="profile-title">
        <PageHead
          title="Profile settings"
          lede={freelancer ? 'Freelancer account' : 'Client account'}
        />
        <form
          className="portal-form"
          onSubmit={(e) => {
            if (locked) e.preventDefault();
            else void submit(e);
          }}
          noValidate
        >
          <div className="portal-field">
            <span className="field-label">Email</span>
            <p className="profile-readonly">{profile.email ?? user.email ?? 'Not set'}</p>
          </div>
          {field('name', 'Display name', { max: L.name, autoComplete: 'name' })}
          {field('phone', 'Phone (optional)', {
            type: 'tel',
            max: L.phone,
            autoComplete: 'tel',
            hint: 'Indian mobile or +country code, e.g. +91 98765 43210',
          })}
          {field('city', 'City (optional)', { max: L.city, autoComplete: 'address-level2' })}
          {field('company', freelancer ? 'Business name (optional)' : 'Company (optional)', {
            max: L.company,
            autoComplete: 'organization',
          })}
          <div className="portal-field">
            <label className="field-label" htmlFor={ids.bio}>
              Short bio (optional)
            </label>
            <textarea
              id={ids.bio}
              className="textarea portal-textarea"
              rows={4}
              value={form.bio}
              maxLength={L.bio}
              readOnly={locked}
              onChange={(e) => set('bio')(e.target.value)}
            />
            <p className="field-hint">
              {form.bio.length}/{L.bio}
            </p>
          </div>
          {freelancer &&
            field('skills', 'Skills (optional)', {
              max: 900,
              hint: 'Separate with commas, e.g. React, Figma, SEO',
            })}
          {freelancer &&
            field('portfolioUrl', 'Portfolio link (optional)', {
              type: 'url',
              max: L.portfolioUrl,
              autoComplete: 'url',
            })}
          {locked ? (
            <Notice>Demo profiles can't be changed.</Notice>
          ) : (
            <>
              {save.error && <Notice tone="error">{save.error}</Notice>}
              {saved && <Notice>Your profile is saved.</Notice>}
              <button type="submit" className="btn" disabled={save.busy}>
                {save.busy ? 'Saving…' : 'Save profile'}
              </button>
            </>
          )}
        </form>
      </section>

      {!locked && (
        <section className="card profile-danger" aria-labelledby="danger-title">
          <h2 id="danger-title" className="portal-subtitle">
            Delete account
          </h2>
          <p className="portal-lede">
            {freelancer
              ? 'This removes your account and every brief you wrote. It cannot be undone.'
              : 'This removes your account, your jobs and the briefs on them. It cannot be undone.'}
          </p>
          {!confirming ? (
            <button
              type="button"
              className="btn profile-danger-btn"
              onClick={() => setConfirming(true)}
            >
              Delete my account
            </button>
          ) : (
            <div className="portal-form">
              <div className="portal-field">
                <label className="field-label" htmlFor={ids.confirm}>
                  Type DELETE to confirm
                </label>
                <input
                  id={ids.confirm}
                  className="portal-input"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  autoComplete="off"
                />
              </div>
              {remove.error && <Notice tone="error">{remove.error}</Notice>}
              <div className="portal-actions">
                <button
                  type="button"
                  className="btn profile-danger-btn"
                  disabled={confirmText !== 'DELETE' || remove.busy}
                  onClick={() => void deleteAccount()}
                >
                  {remove.busy ? 'Deleting…' : 'Permanently delete'}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={remove.busy}
                  onClick={() => {
                    setConfirming(false);
                    setConfirmText('');
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
