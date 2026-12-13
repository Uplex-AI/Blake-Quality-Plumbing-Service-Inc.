import { useEffect, useId, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, Check, Loader2, X } from 'lucide-react';

export const inputClass =
  'w-full rounded-xl border border-[#d5deec] bg-white px-3.5 py-2.5 text-sm text-[#172033] shadow-[0_1px_0_rgba(18,40,80,0.03)] outline-none transition placeholder:text-[#93a0b5] focus:border-[#1a56c4] focus:ring-4 focus:ring-[#1a56c4]/15 disabled:cursor-not-allowed disabled:bg-[#f3f6fb] disabled:text-[#6d7b92]';

export const labelClass = 'mb-1.5 flex items-center gap-1 text-sm font-medium text-[#172033]';

type ToastTone = 'ok' | 'err';
type ToastItem = { id: number; message: string; tone: ToastTone };

let toastListener: ((message: string, tone: ToastTone) => void) | null = null;

export function pushToast(message: string, tone: ToastTone = 'ok') {
  toastListener?.(message, tone);
}

export function ToastViewport() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    toastListener = (message, tone) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((current) => [...current, { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((current) => current.filter((item) => item.id !== id));
      }, 4200);
    };
    return () => {
      toastListener = null;
    };
  }, []);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className="pointer-events-none fixed inset-x-3 bottom-3 z-[90] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-[22rem]" aria-live="polite">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex w-full items-start gap-3 rounded-2xl px-4 py-3 shadow-[0_18px_50px_-24px_rgba(12,34,80,0.8)] ${
            toast.tone === 'ok' ? 'bg-[#123f86] text-white' : 'bg-white text-[#9f1239] ring-1 ring-rose-200'
          }`}
        >
          <span
            className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
              toast.tone === 'ok' ? 'bg-[#f6c945] text-[#12356b]' : 'bg-rose-50 text-rose-700'
            }`}
          >
            {toast.tone === 'ok' ? <Check className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
          </span>
          <p className="text-sm font-medium leading-snug">{toast.message}</p>
        </div>
      ))}
    </div>,
    document.body,
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <h1 className="text-[1.65rem] font-semibold leading-tight text-[#172033] sm:text-[1.85rem]">{title}</h1>
        {description ? <p className="mt-1.5 text-sm leading-relaxed text-[#5c6b84]">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function PrimaryButton({
  children,
  type = 'button',
  disabled,
  onClick,
  className = '',
  form,
}: {
  children: ReactNode;
  type?: 'button' | 'submit';
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
  form?: string;
}) {
  return (
    <button
      type={type}
      form={form}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#123f86] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-14px_rgba(18,63,134,0.95)] transition hover:bg-[#0f3470] disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  type = 'button',
  disabled,
  onClick,
  className = '',
}: {
  children: ReactNode;
  type?: 'button' | 'submit';
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#d5deec] bg-white px-4 py-2.5 text-sm font-semibold text-[#172033] shadow-sm transition hover:bg-[#f6f8fc] disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
    >
      {children}
    </button>
  );
}

export function DangerButton({
  children,
  type = 'button',
  disabled,
  onClick,
}: {
  children: ReactNode;
  type?: 'button' | 'submit';
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#be123c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#9f1239] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  hint,
  error,
  required,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className={labelClass}>
        {label}
        {required ? <span className="text-[#b45309]">*</span> : null}
      </span>
      {children}
      {error ? (
        <span className="mt-1.5 block text-xs font-medium text-[#be123c]">{error}</span>
      ) : hint ? (
        <span className="mt-1.5 block text-xs leading-relaxed text-[#6d7b92]">{hint}</span>
      ) : null}
    </label>
  );
}

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputClass} ${props.className ?? ''}`} />;
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${inputClass} min-h-[96px] ${props.className ?? ''}`} />;
}

export function SelectInput(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputClass} ${props.className ?? ''}`} />;
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  hint?: string;
}) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#e4ebf5] bg-[#f8fafc] px-3.5 py-3">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 h-4 w-4 rounded border-[#c5d0e2] text-[#123f86] focus:ring-[#1a56c4]"
      />
      <span>
        <span className="block text-sm font-medium text-[#172033]">{label}</span>
        {hint ? <span className="mt-0.5 block text-xs text-[#6d7b92]">{hint}</span> : null}
      </span>
    </label>
  );
}

const PILL_TONES = {
  yellow: 'bg-[#fff6d4] text-[#8a6200] ring-[#f6c945]/70',
  blue: 'bg-[#e8f0ff] text-[#123f86] ring-[#123f86]/15',
  green: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  slate: 'bg-slate-100 text-slate-600 ring-slate-200',
  rose: 'bg-rose-50 text-rose-800 ring-rose-200',
  violet: 'bg-violet-50 text-violet-800 ring-violet-200',
} as const;

export function Pill({
  children,
  tone = 'slate',
}: {
  children: ReactNode;
  tone?: keyof typeof PILL_TONES;
}) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${PILL_TONES[tone]}`}>
      {children}
    </span>
  );
}

export function enquiryTone(status: string): keyof typeof PILL_TONES {
  if (status === 'New') return 'yellow';
  if (status === 'Contacted') return 'blue';
  if (status === 'Scheduled') return 'violet';
  if (status === 'Completed') return 'green';
  return 'slate';
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-3xl border border-dashed border-[#d5deec] bg-white px-6 py-14 text-center shadow-sm">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#fff6d4] text-[#123f86]">{icon}</div>
      <h2 className="mt-4 text-lg font-semibold text-[#172033]">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-[#5c6b84]">{body}</p>
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function Modal({
  title,
  description,
  onClose,
  children,
  footer,
  wide = false,
}: {
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6">
      <button type="button" aria-label="Close dialog" className="absolute inset-0 bg-[#0c2458]/55 backdrop-blur-[2px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-dialog-title"
        className={`relative flex max-h-[100dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-[0_30px_80px_-30px_rgba(8,24,64,0.7)] sm:max-h-[min(92vh,880px)] sm:rounded-3xl ${
          wide ? 'sm:max-w-3xl' : 'sm:max-w-xl'
        }`}
      >
        <div className="h-1.5 bg-gradient-to-r from-[#123f86] via-[#1a56c4] to-[#f6c945]" />
        <div className="flex items-start justify-between gap-4 border-b border-[#e8eef7] px-5 py-4 sm:px-6">
          <div>
            <h2 id="admin-dialog-title" className="text-lg font-semibold text-[#172033]">
              {title}
            </h2>
            {description ? <p className="mt-1 text-sm leading-relaxed text-[#5c6b84]">{description}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-xl border border-[#e4ebf5] p-2 text-[#5c6b84] transition hover:bg-[#f4f7fb] hover:text-[#172033]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer ? <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#e8eef7] bg-[#f8fafc] px-5 py-4 sm:px-6">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  tone?: 'danger' | 'primary';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      title={title}
      onClose={onCancel}
      footer={
        <>
          <SecondaryButton onClick={onCancel}>Cancel</SecondaryButton>
          {tone === 'danger' ? (
            <DangerButton onClick={onConfirm} disabled={busy}>
              {busy ? 'Working…' : confirmLabel}
            </DangerButton>
          ) : (
            <PrimaryButton onClick={onConfirm} disabled={busy}>
              {busy ? 'Working…' : confirmLabel}
            </PrimaryButton>
          )}
        </>
      }
    >
      <div className="text-sm leading-relaxed text-[#3d4c66]">{body}</div>
    </Modal>
  );
}

export function SaveBar({
  dirty,
  saving,
  onSave,
  label = 'Save this page',
}: {
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
  label?: string;
}) {
  return (
    <div className="sticky bottom-3 z-20 flex flex-col gap-3 rounded-2xl bg-[#123f86] px-4 py-3 text-white shadow-[0_18px_40px_-20px_rgba(18,63,134,0.9)] sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm">
        {dirty ? 'You have changes that are not on the website yet.' : 'Everything on this page is saved.'}
      </p>
      <button
        type="button"
        onClick={onSave}
        disabled={saving || !dirty}
        className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#f6c945] px-4 py-2.5 text-sm font-semibold text-[#12356b] transition hover:bg-[#ffd45a] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {saving ? 'Saving…' : label}
      </button>
    </div>
  );
}

export function FormFooter({
  formId,
  onCancel,
  saving,
  saveLabel,
}: {
  formId: string;
  onCancel: () => void;
  saving: boolean;
  saveLabel: string;
}) {
  return (
    <>
      <SecondaryButton onClick={onCancel}>Cancel</SecondaryButton>
      <PrimaryButton type="submit" form={formId} disabled={saving}>
        {saving ? 'Saving…' : saveLabel}
      </PrimaryButton>
    </>
  );
}

export function LoadingBlock({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label={label}>
      <div className="h-10 w-64 animate-pulse rounded-xl bg-[#e4ebf5]" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="h-28 animate-pulse rounded-3xl bg-white ring-1 ring-[#e6edf7]" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-3xl bg-white ring-1 ring-[#e6edf7]" />
    </div>
  );
}

export function Panel({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-3xl bg-white shadow-[0_16px_40px_-28px_rgba(18,63,134,0.65)] ring-1 ring-[#e6edf7] ${className}`}>
      {children}
    </section>
  );
}
