import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLUEPRINT_LIMITS,
  getUserInitials,
  mapFirebaseAuthError,
  sanitizeCloudAnalysisPayload,
  validateContactForm,
  validateProfileInput,
} from './accountValidation';

test('validateProfileInput trims valid input and rejects empty or oversized names', () => {
  const ok = validateProfileInput({
    displayName: '  Berk   Yaras  ',
    targetRole: '  Kıdemli Yazılım Mühendisi ',
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.displayName, 'Berk Yaras');
  assert.equal(ok.targetRole, 'Kıdemli Yazılım Mühendisi');

  const empty = validateProfileInput({ displayName: '   ', targetRole: '' });
  assert.equal(empty.ok, false);
  assert.ok(empty.error);

  const tooLong = validateProfileInput({
    displayName: 'A'.repeat(BLUEPRINT_LIMITS.displayNameMax + 1),
    targetRole: '',
  });
  assert.equal(tooLong.ok, false);
});

test('validateContactForm validates email, subject enum, and message length bounds', () => {
  const valid = validateContactForm({
    name: 'Deniz Kaya',
    email: 'deniz@example.com',
    subject: 'geri-bildirim',
    message: 'ATS karşılaştırma özelliği çok faydalı olmuş, teşekkürler!',
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.subject, 'geri-bildirim');

  const badEmail = validateContactForm({
    name: 'Deniz Kaya',
    email: 'not-an-email',
    subject: 'genel',
    message: 'Yeterince uzun bir mesaj metni.',
  });
  assert.equal(badEmail.ok, false);

  const shortMsg = validateContactForm({
    name: 'Deniz Kaya',
    email: 'deniz@example.com',
    subject: 'hata',
    message: 'Kısa',
  });
  assert.equal(shortMsg.ok, false);

  // Unknown subject falls back safely to 'genel'
  const fallbackSubject = validateContactForm({
    name: 'Deniz Kaya',
    email: 'deniz@example.com',
    subject: 'invalid-topic',
    message: 'Bu mesaj geçerli uzunlukta bir deneme metnidir.',
  });
  assert.equal(fallbackSubject.ok, true);
  assert.equal(fallbackSubject.subject, 'genel');
});

test('sanitizeCloudAnalysisPayload strictly clamps scores and string lengths to blueprint limits', () => {
  const sanitized = sanitizeCloudAnalysisPayload({
    ownerId: 'user_123',
    sourceLabel: 'X'.repeat(200),
    fileExt: 'exe',
    cvText: 'C'.repeat(BLUEPRINT_LIMITS.cvTextMax + 500),
    jobInputMode: 'content',
    jobText: 'J'.repeat(BLUEPRINT_LIMITS.jobTextMax + 100),
    jobUrl: 'https://example.com/' + 'a'.repeat(600),
    jobPreview: 'P'.repeat(120),
    score: 145,
    jobMatchPercent: -10,
  });

  assert.equal(sanitized.fileExt, 'md');
  assert.equal(sanitized.sourceLabel.length, BLUEPRINT_LIMITS.sourceLabelMax);
  assert.equal(sanitized.cvText.length, BLUEPRINT_LIMITS.cvTextMax);
  assert.equal(sanitized.jobText.length, BLUEPRINT_LIMITS.jobTextMax);
  assert.equal(sanitized.jobUrl.length, BLUEPRINT_LIMITS.jobUrlMax);
  assert.equal(sanitized.jobPreview.length, BLUEPRINT_LIMITS.jobPreviewMax);
  assert.equal(sanitized.score, 100);
  assert.equal(sanitized.hasJobMatch, true);
  assert.equal(sanitized.jobMatchPercent, 0);
});

test('mapFirebaseAuthError and getUserInitials return clean Turkish strings', () => {
  assert.match(mapFirebaseAuthError({ code: 'auth/popup-blocked' }), /açılır pencere/i);
  assert.match(mapFirebaseAuthError({ code: 'auth/popup-closed-by-user' }), /kapatıldı/i);
  assert.equal(getUserInitials('İpek Şahin'), 'İŞ');
  assert.equal(getUserInitials('', 'berk@example.com'), 'BE');
});
