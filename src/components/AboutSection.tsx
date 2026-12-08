import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  FileSearch,
  Mail,
  Send,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  CONTACT_SUBJECT_OPTIONS,
  validateContactForm,
  type ContactSubject,
} from '../engine/accountValidation';
import type { UserProfileRecord } from '../firebase';

interface AboutSectionProps {
  user: User | null;
  profile: UserProfileRecord | null;
  scrollToContact?: boolean;
  onContactScrolled?: () => void;
  onSubmitCloudMessage: (input: {
    name: string;
    email: string;
    subject: ContactSubject;
    message: string;
  }) => Promise<string>;
  onOpenAuth: (tab: 'login' | 'register') => void;
}

const CONTACT_EMAIL = 'iletisim@cvrontgeni.com';

const PRINCIPLES = [
  {
    icon: ShieldCheck,
    title: 'Gizlilik Öncelikli Mimari',
    description:
      'CV dosyanız ve iş ilanı metniniz cihazınızda ayrıştırılır. Hesapsız kullanımda hiçbir veri dışarı çıkmaz; giriş yaptığınızda verileriniz yalnızca size özel korunan hesabınızda saklanır.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Şeffaf ve Ölçülebilir Kurallar',
    description:
      'Kapalı kutu puanlar veya belirsiz yapay zekâ yorumları yerine; okunabilirlik, standart başlık yapısı, metrik kullanımı ve anahtar kelime eşleşmesine dayanan açık kurallar uygularız.',
  },
  {
    icon: FileSearch,
    title: 'Türkçe İK Gerçeklerine Uygun',
    description:
      'Türkçe karakterler, ek yapısı, yerel CV alışkanlıkları ve KVKK gizlilik hassasiyetleri gözetilerek Türkiye’deki ve yurt dışındaki başvurular için tasarlanmıştır.',
  },
];

export function AboutSection({
  user,
  profile,
  scrollToContact,
  onContactScrolled,
  onSubmitCloudMessage,
  onOpenAuth,
}: AboutSectionProps) {
  const [name, setName] = useState(profile?.displayName || user?.displayName || '');
  const [email, setEmail] = useState(profile?.email || user?.email || '');
  const [subject, setSubject] = useState<ContactSubject>('genel');
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedInfo, setSubmittedInfo] = useState<{
    savedToAccount: boolean;
    referenceId: string;
  } | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    if (profile?.displayName && !name) setName(profile.displayName);
    if ((profile?.email || user?.email) && !email) setEmail(profile?.email || user?.email || '');
  }, [profile, user, name, email]);

  useEffect(() => {
    if (!scrollToContact) return;
    const timer = setTimeout(() => {
      document.getElementById('bize-ulasin')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      onContactScrolled?.();
    }, 100);
    return () => clearTimeout(timer);
  }, [scrollToContact, onContactScrolled]);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSubmittedInfo(null);

    const validation = validateContactForm({ name, email, subject, message });
    if (!validation.ok) {
      setFormError(validation.error || 'Lütfen form alanlarını kontrol et.');
      return;
    }

    setSubmitting(true);
    try {
      if (user && profile) {
        const refId = await onSubmitCloudMessage({
          name: validation.name,
          email: validation.email,
          subject: validation.subject,
          message: validation.message,
        });
        setSubmittedInfo({ savedToAccount: true, referenceId: refId });
      } else {
        const localRef = `cvr-${Date.now().toString(36).toUpperCase()}`;
        setSubmittedInfo({ savedToAccount: false, referenceId: localRef });
      }
      setMessage('');
    } catch {
      setFormError('Mesaj gönderilirken bir sorun oluştu. Lütfen tekrar dene.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-12">
      {/* About Hero */}
      <section className="max-w-3xl">
        <p className="text-xs font-semibold tracking-wide text-[#0F766E]">
          Hakkımızda · CV Röntgeni
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0C2127] sm:text-4xl">
          Adayların emeğinin biçim hatalarına takılmaması için buradayız
        </h1>
        <p className="mt-4 text-base leading-relaxed text-stone-600">
          CV Röntgeni, iyi deneyime sahip adayların yalnızca iki sütunlu tasarım, gizli tablo,
          standart dışı başlık veya okunamayan PDF katmanı yüzünden işe alım sistemlerinde
          elenmesini önlemek amacıyla geliştirildi.
        </p>
      </section>

      {/* Core Principles */}
      <section aria-label="Temel ilkelerimiz" className="grid gap-6 md:grid-cols-3">
        {PRINCIPLES.map((item) => {
          const Icon = item.icon;
          return (
            <article
              key={item.title}
              className="rounded-2xl border border-[#DFD9CC] bg-white p-6 shadow-[0_10px_28px_-24px_rgba(12,33,39,0.16)]"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-[#0F766E]">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-base font-bold text-[#0C2127]">{item.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">{item.description}</p>
            </article>
          );
        })}
      </section>

      {/* How We Evaluate */}
      <section className="rounded-2xl border border-[#DFD9CC] bg-white p-6 sm:p-8 shadow-[0_12px_32px_-24px_rgba(12,33,39,0.15)]">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-3">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#B45309]">
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              Nasıl Çalışıyoruz?
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-[#0C2127]">
              Önce yazılımın gördüğü ham metni gösteriyoruz
            </h2>
            <p className="text-sm leading-relaxed text-stone-600">
              İnsan gözüyle kusursuz görünen bir özgeçmiş, başvuru takip sisteminin metin
              ayrıştırıcısından geçtiğinde satırları karışmış veya başlıkları kaybolmuş olabilir.
              CV Röntgeni belgenizi gerçek ayrıştırma kurallarıyla tarar; her bulgunun puan
              etkisini ve tek adımda nasıl düzeltileceğini açıkça gösterir.
            </p>
          </div>
          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#EAE5DA] bg-[#FAF8F4] p-4">
              <p className="font-mono text-2xl font-bold text-[#0F766E] tabular-nums">%100</p>
              <p className="mt-1 text-xs font-medium text-stone-600">Tarayıcı içi yerel analiz</p>
            </div>
            <div className="rounded-xl border border-[#EAE5DA] bg-[#FAF8F4] p-4">
              <p className="font-mono text-2xl font-bold text-[#0C2127] tabular-nums">4</p>
              <p className="mt-1 text-xs font-medium text-stone-600">
                Desteklenen format (PDF, DOCX, MD, TXT)
              </p>
            </div>
            <div className="rounded-xl border border-[#EAE5DA] bg-[#FAF8F4] p-4">
              <p className="font-mono text-2xl font-bold text-[#0C2127] tabular-nums">0</p>
              <p className="mt-1 text-xs font-medium text-stone-600">Yapay zekâ tahmini</p>
            </div>
            <div className="rounded-xl border border-[#EAE5DA] bg-[#FAF8F4] p-4">
              <p className="font-mono text-2xl font-bold text-[#B45309] tabular-nums">KVKK</p>
              <p className="mt-1 text-xs font-medium text-stone-600">Hassas veri kontrolü</p>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section: Bize Ulaşın */}
      <section
        id="bize-ulasin"
        aria-label="Bize ulaşın"
        className="scroll-mt-24 rounded-2xl border border-[#DFD9CC] bg-white p-6 sm:p-8 shadow-[0_14px_40px_-24px_rgba(12,33,39,0.16)]"
      >
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Contact Info Column */}
          <div className="lg:col-span-5 space-y-5">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#0F766E]">Bize Ulaşın</p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#0C2127]">
                Görüş, öneri ve sorularınızı bekliyoruz
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                Yeni özellik önerisi, karşılaştığınız bir ayrıştırma hatası ya da üniversite / İK
                iş birlikleri için formu doldurabilir veya doğrudan e-posta gönderebilirsiniz.
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#EAE5DA] bg-[#FAF8F4] px-4 py-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Mail className="h-4 w-4 shrink-0 text-[#0F766E]" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-stone-500">E-posta</p>
                    <a
                      href={`mailto:${CONTACT_EMAIL}`}
                      className="block truncate font-mono text-xs font-semibold text-[#0C2127] hover:text-[#0F766E]"
                    >
                      {CONTACT_EMAIL}
                    </a>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyEmail()}
                  aria-label="E-posta adresini kopyala"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DFD9CC] bg-white px-2.5 py-1.5 text-xs font-medium text-stone-600 hover:border-[#0F766E] hover:text-[#0F766E] cursor-pointer shrink-0"
                >
                  {copiedEmail ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                      Kopyalandı
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Kopyala
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center gap-2.5 rounded-xl border border-[#EAE5DA] bg-[#FAF8F4] px-4 py-3 text-xs text-stone-600">
                <Clock className="h-4 w-4 shrink-0 text-[#0F766E]" aria-hidden="true" />
                <span>Ortalama geri dönüş süresi: 1–2 iş günü</span>
              </div>
            </div>

            {!user && (
              <div className="rounded-xl border border-teal-200/70 bg-teal-50/45 p-4 text-xs leading-relaxed text-teal-950">
                <p className="font-semibold">İpucu: Hesabınla giriş yap</p>
                <p className="mt-1 text-teal-900/85">
                  Giriş yaptığında gönderdiğin iletişim mesajları hesabına da güvenle kaydedilir.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="mt-2.5 font-semibold text-[#0F766E] underline underline-offset-2 hover:text-[#115E59] cursor-pointer"
                >
                  Giriş Yap / Kayıt Ol
                </button>
              </div>
            )}
          </div>

          {/* Contact Form Column */}
          <div className="lg:col-span-7">
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="block text-xs font-semibold text-[#0C2127]"
                  >
                    Ad Soyad
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.contactNameMax}
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setFormError('');
                    }}
                    placeholder="Adınız ve soyadınız"
                    className="mt-1 w-full rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#0C2127] placeholder:text-stone-400 focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-email"
                    className="block text-xs font-semibold text-[#0C2127]"
                  >
                    E-posta
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    maxLength={BLUEPRINT_LIMITS.emailMax}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setFormError('');
                    }}
                    placeholder="ornek@eposta.com"
                    className="mt-1 w-full rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#0C2127] placeholder:text-stone-400 focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="contact-subject"
                  className="block text-xs font-semibold text-[#0C2127]"
                >
                  Konu
                </label>
                <select
                  id="contact-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value as ContactSubject)}
                  className="mt-1 w-full rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#0C2127] focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                >
                  {CONTACT_SUBJECT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="contact-message"
                    className="block text-xs font-semibold text-[#0C2127]"
                  >
                    Mesajınız
                  </label>
                  <span className="font-mono text-[11px] text-stone-400 tabular-nums">
                    {message.length}/{BLUEPRINT_LIMITS.contactMessageMax}
                  </span>
                </div>
                <textarea
                  id="contact-message"
                  rows={5}
                  required
                  maxLength={BLUEPRINT_LIMITS.contactMessageMax}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    setFormError('');
                  }}
                  placeholder="Sorunuzu, önerinizi veya karşılaştığınız durumu kısaca paylaşın…"
                  className="mt-1 w-full rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] p-3.5 text-sm leading-relaxed text-[#0C2127] placeholder:text-stone-400 focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                />
              </div>

              {formError && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
                >
                  {formError}
                </p>
              )}

              {submittedInfo && (
                <div
                  role="status"
                  data-testid="contact-success"
                  className="flex items-start gap-2.5 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-3 text-xs text-teal-950"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-semibold">
                      Mesajınız alındı (Kayıt No:{' '}
                      <span className="font-mono">{submittedInfo.referenceId}</span>)
                    </p>
                    <p className="mt-0.5 text-teal-900/85">
                      {submittedInfo.savedToAccount
                        ? 'Mesajınız hesabınıza kaydedildi; en kısa sürede e-posta üzerinden dönüş yapacağız.'
                        : 'En kısa sürede e-posta üzerinden dönüş yapacağız.'}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-stone-500">
                  İletişim bilgileriniz yalnızca size dönüş yapmak için kullanılır.
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-[#115E59] active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {submitting ? 'Gönderiliyor…' : 'Mesajı Gönder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
