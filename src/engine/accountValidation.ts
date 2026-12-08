import type { JobInputMode } from './jobUrlFetcher';

export const BLUEPRINT_LIMITS = {
  idMaxLength: 128,
  displayNameMin: 1,
  displayNameMax: 80,
  emailMin: 3,
  emailMax: 254,
  photoUrlMax: 500,
  targetRoleMax: 100,
  sourceLabelMax: 80,
  cvTextMax: 30000,
  jobTextMax: 15000,
  jobUrlMax: 500,
  jobPreviewMax: 80,
  contactNameMin: 2,
  contactNameMax: 80,
  contactMessageMin: 10,
  contactMessageMax: 2000,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ContactSubject = 'genel' | 'geri-bildirim' | 'hata' | 'is-birligi';

export const CONTACT_SUBJECT_OPTIONS: Array<{ value: ContactSubject; label: string }> = [
  { value: 'genel', label: 'Genel Soru' },
  { value: 'geri-bildirim', label: 'Geri Bildirim / Öneri' },
  { value: 'hata', label: 'Hata Bildirimi' },
  { value: 'is-birligi', label: 'İş Birliği / Kurumsal' },
];

export interface ProfileValidationResult {
  ok: boolean;
  displayName: string;
  targetRole: string;
  error?: string;
}

export function validateProfileInput(input: {
  displayName: string;
  targetRole: string;
}): ProfileValidationResult {
  const displayName = input.displayName.replace(/\s+/g, ' ').trim();
  const targetRole = input.targetRole.replace(/\s+/g, ' ').trim();

  if (displayName.length < BLUEPRINT_LIMITS.displayNameMin) {
    return {
      ok: false,
      displayName,
      targetRole,
      error: 'Lütfen ad soyad veya görünen adını gir.',
    };
  }
  if (displayName.length > BLUEPRINT_LIMITS.displayNameMax) {
    return {
      ok: false,
      displayName,
      targetRole,
      error: `Ad soyad en fazla ${BLUEPRINT_LIMITS.displayNameMax} karakter olabilir.`,
    };
  }
  if (targetRole.length > BLUEPRINT_LIMITS.targetRoleMax) {
    return {
      ok: false,
      displayName,
      targetRole,
      error: `Hedef pozisyon en fazla ${BLUEPRINT_LIMITS.targetRoleMax} karakter olabilir.`,
    };
  }
  return { ok: true, displayName, targetRole };
}

export interface ContactValidationResult {
  ok: boolean;
  name: string;
  email: string;
  subject: ContactSubject;
  message: string;
  error?: string;
}

export function validateContactForm(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): ContactValidationResult {
  const name = input.name.replace(/\s+/g, ' ').trim();
  const email = input.email.trim();
  const validSubjects = new Set<string>(CONTACT_SUBJECT_OPTIONS.map((o) => o.value));
  const subject: ContactSubject = validSubjects.has(input.subject)
    ? (input.subject as ContactSubject)
    : 'genel';
  const message = input.message.trim();

  if (name.length < BLUEPRINT_LIMITS.contactNameMin) {
    return {
      ok: false,
      name,
      email,
      subject,
      message,
      error: 'Lütfen adını en az 2 karakter olarak gir.',
    };
  }
  if (name.length > BLUEPRINT_LIMITS.contactNameMax) {
    return {
      ok: false,
      name,
      email,
      subject,
      message,
      error: `Ad soyad en fazla ${BLUEPRINT_LIMITS.contactNameMax} karakter olabilir.`,
    };
  }
  if (
    email.length < BLUEPRINT_LIMITS.emailMin ||
    email.length > BLUEPRINT_LIMITS.emailMax ||
    !EMAIL_PATTERN.test(email)
  ) {
    return {
      ok: false,
      name,
      email,
      subject,
      message,
      error: 'Geçerli bir e-posta adresi gir.',
    };
  }
  if (message.length < BLUEPRINT_LIMITS.contactMessageMin) {
    return {
      ok: false,
      name,
      email,
      subject,
      message,
      error: `Mesajın en az ${BLUEPRINT_LIMITS.contactMessageMin} karakter olmalı.`,
    };
  }
  if (message.length > BLUEPRINT_LIMITS.contactMessageMax) {
    return {
      ok: false,
      name,
      email,
      subject,
      message,
      error: `Mesaj en fazla ${BLUEPRINT_LIMITS.contactMessageMax} karakter olabilir.`,
    };
  }
  return { ok: true, name, email, subject, message };
}

export interface SanitizedCloudAnalysis {
  ownerId: string;
  sourceLabel: string;
  fileExt: 'pdf' | 'docx' | 'md' | 'txt';
  cvText: string;
  jobInputMode: JobInputMode;
  jobText: string;
  jobUrl: string;
  jobPreview: string;
  score: number;
  hasJobMatch: boolean;
  jobMatchPercent: number;
}

export function sanitizeCloudAnalysisPayload(input: {
  ownerId: string;
  sourceLabel: string;
  fileExt: string;
  cvText: string;
  jobInputMode: JobInputMode;
  jobText: string;
  jobUrl: string;
  jobPreview: string;
  score: number;
  jobMatchPercent: number | null;
}): SanitizedCloudAnalysis {
  const rawExt = input.fileExt.toLowerCase();
  const fileExt: 'pdf' | 'docx' | 'md' | 'txt' =
    rawExt === 'pdf' || rawExt === 'docx' || rawExt === 'txt' ? rawExt : 'md';
  const clampedScore = Math.max(0, Math.min(100, Math.round(input.score)));
  const hasJobMatch = input.jobMatchPercent !== null && Number.isFinite(input.jobMatchPercent);
  const clampedJobMatch = hasJobMatch
    ? Math.max(0, Math.min(100, Math.round(input.jobMatchPercent as number)))
    : 0;
  const trimmedCv = input.cvText.trim().slice(0, BLUEPRINT_LIMITS.cvTextMax);

  return {
    ownerId: input.ownerId.slice(0, BLUEPRINT_LIMITS.idMaxLength),
    sourceLabel: (input.sourceLabel.trim() || 'Yapıştırılan CV').slice(
      0,
      BLUEPRINT_LIMITS.sourceLabelMax,
    ),
    fileExt,
    cvText: trimmedCv || '-',
    jobInputMode: input.jobInputMode === 'link' ? 'link' : 'content',
    jobText: input.jobText.trim().slice(0, BLUEPRINT_LIMITS.jobTextMax),
    jobUrl: input.jobUrl.trim().slice(0, BLUEPRINT_LIMITS.jobUrlMax),
    jobPreview: input.jobPreview.trim().slice(0, BLUEPRINT_LIMITS.jobPreviewMax),
    score: clampedScore,
    hasJobMatch,
    jobMatchPercent: clampedJobMatch,
  };
}

export function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Giriş penceresi kapatıldı. Devam etmek için tekrar dene.';
    case 'auth/cancelled-popup-request':
      return 'Açık bir giriş penceresi zaten var; lütfen onu tamamla.';
    case 'auth/popup-blocked':
      return 'Tarayıcı açılır pencereyi engelledi. Bu site için açılır pencerelere izin verip tekrar dene.';
    case 'auth/network-request-failed':
      return 'İnternet bağlantısı kurulamadı. Bağlantını kontrol edip tekrar dene.';
    case 'auth/too-many-requests':
      return 'Çok fazla deneme yapıldı. Lütfen kısa bir süre bekleyip tekrar dene.';
    case 'auth/user-disabled':
      return 'Bu hesap devre dışı bırakılmış.';
    case 'auth/unauthorized-domain':
      return 'Bu alan adı Firebase yetkilendirme listesinde değil.';
    default:
      return 'Giriş işlemi tamamlanamadı. Lütfen tekrar dene.';
  }
}

export function getUserInitials(name: string | null | undefined, email?: string | null): string {
  const source = (name || email || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toLocaleUpperCase('tr-TR');
  }
  return source.slice(0, 2).toLocaleUpperCase('tr-TR');
}
