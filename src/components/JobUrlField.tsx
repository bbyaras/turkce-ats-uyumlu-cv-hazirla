import { useState, type FormEvent } from 'react';
import { fetchJobPostingFromUrl } from '../engine/jobUrlFetcher';

/** İlan sayfasını tarayıcıdan doğrudan okur; aracı sunucu yoktur. */
export function JobUrlField({ onText }: { onText: (text: string) => void }) {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    const outcome = await fetchJobPostingFromUrl(url);
    setLoading(false);
    if (!outcome.ok) {
      setMessage({ error: true, text: outcome.error });
      return;
    }
    onText(outcome.text);
    setMessage({ error: false, text: `${outcome.hostname}: ${outcome.wordCount} kelime alındı, aşağıdan kontrol et.` });
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="mb-3">
      <div className="flex gap-2">
        <input
          type="text"
          inputMode="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          aria-label="İş ilanı bağlantısı"
          placeholder="İlan bağlantısı"
          className="min-w-0 flex-1 rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] px-3 py-2 text-sm text-[#0C2127] placeholder:text-stone-400 focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
        />
        <button
          type="submit"
          disabled={loading || !url.trim()}
          className="shrink-0 rounded-xl border border-[#D4CEC0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0C2127] transition-colors hover:bg-[#F5F2EB] disabled:opacity-50 cursor-pointer"
        >
          {loading ? 'Çekiliyor…' : 'Metni çek'}
        </button>
      </div>
      <p role="status" className={`mt-1.5 text-xs ${message?.error ? 'text-rose-700' : 'text-stone-500'}`}>
        {message?.text ?? 'Her sitede çalışmaz: Greenhouse ve Lever olur, LinkedIn gibi siteler engeller.'}
      </p>
    </form>
  );
}
