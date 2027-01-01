import { useAppContext } from '../contexts/AppContextCore.jsx';

const TONE_CLASSES = {
  neutral: 'text-ink',
  positive: 'text-moss',
  negative: 'text-rust',
  extra: 'text-denim',
};

export default function SummaryCard({ label, minor, tone = 'neutral', sublabel }) {
  const { displayMoney } = useAppContext();
  const resolvedTone = tone === 'auto' ? (minor < 0 ? 'negative' : 'positive') : tone;

  return (
    <div className="min-w-0 rounded-lg border border-line bg-paper/80 px-3.5 py-3 sm:px-4 sm:py-3.5 lg:px-5 lg:py-4">
      <p className="font-sunflower text-[11px] uppercase tracking-[0.11em] text-ink-muted sm:text-xs">
        {label}
      </p>
      <p
        className={`tabular mt-1 break-words text-base leading-tight font-regular sm:text-xl lg:text-2xl ${TONE_CLASSES[resolvedTone]}`}
      >
        {displayMoney(minor)}
      </p>
      {sublabel && <p className="mt-0.5 text-[11px] text-ink-muted sm:text-xs">{sublabel}</p>}
    </div>
  );
}
