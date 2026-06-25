import { useState } from 'react';
import { useIncidentStore } from '../../store/incidentStore';
import { submitReport, reverseGeocode } from '../../api/incidents';
import { formatCategory } from '../../utils/formatters';
import type { IncidentCategory } from '../../types';

const CATS: IncidentCategory[] = [
  'kidnapping', 'terrorism', 'robbery', 'protest',
  'shooting', 'bombing', 'flood', 'cult_violence',
  'scam', 'accident', 'fire', 'other',
];

const CAT_COLOR: Record<string, string> = {
  kidnapping: '#d94a2f', robbery: '#d68b3a', terrorism: '#d94a2f', bombing: '#c9a84c',
  cult_violence: '#ec4899', shooting: '#d94a2f', protest: '#3b82f6', scam: '#8b5cf6',
  accident: '#d68b3a', flood: '#06b6d4', fire: '#ea580c', other: '#6b6359',
};

export default function ReportIncidentModal() {
  const reportModalOpen = useIncidentStore(s => s.reportModalOpen);
  const closeReportModal = useIncidentStore(s => s.closeReportModal);

  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({
    category: 'kidnapping' as IncidentCategory,
    title: '',
    description: '',
    datetime: new Date().toISOString().slice(0, 16),
    lat: 9.082,
    lng: 8.6753,
    address: 'Click map to pin location',
    state: '',
    lga: '',
  });

  if (!reportModalOpen) return null;

  const reset = () => {
    setStep(1);
    setSubmitted(false);
    setSubmitting(false);
    setForm({
      category: 'kidnapping', title: '', description: '',
      datetime: new Date().toISOString().slice(0, 16),
      lat: 9.082, lng: 8.6753, address: 'Click map to pin location', state: '', lga: '',
    });
    closeReportModal();
  };

  const handlePinClick = async (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 8;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * -6;
    const lat = 9 + y;
    const lng = 8.5 + x;
    setForm(f => ({ ...f, lat, lng, address: `Pinned at ${lat.toFixed(4)}, ${lng.toFixed(4)}` }));
    try {
      const geo = await reverseGeocode(lat, lng);
      if (geo) setForm(f => ({ ...f, address: geo.address, state: geo.state, lga: geo.lga }));
    } catch {}
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      await submitReport({
        title: form.title,
        description: form.description,
        category: form.category,
        location: { lat: form.lat, lng: form.lng, address: form.address, state: form.state, lga: form.lga },
        occurredAt: new Date(form.datetime).toISOString(),
      });
      setSubmitted(true);
    } catch {}
    setSubmitting(false);
  };

  return (
    <div className="fixed inset-0 z-[1400] flex items-end md:items-center justify-center animate-fade-in">
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={reset} />
      <div className="relative w-full md:max-w-xl h-[100dvh] md:h-auto md:max-h-[90vh] bg-panel border border-border flex flex-col overflow-hidden shadow-panel">
        {/* Header */}
        <header className="px-5 py-4 border-b border-border flex items-center justify-between shrink-0">
          <div>
            <div className="mono text-[9px] tracking-[0.25em] uppercase text-muted-fg">Field Report</div>
            <h2 className="text-heading text-base font-semibold mt-0.5">
              {submitted ? 'Report Submitted' : `Submit Incident · Step ${step} of 3`}
            </h2>
          </div>
          <button onClick={reset} className="text-muted-fg hover:text-heading transition-colors">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
          </button>
        </header>

        {!submitted && (
          <div className="flex border-b border-border shrink-0">
            {['Describe', 'Pin Location', 'Confirm'].map((label, i) => {
              const n = i + 1;
              const active = n === step;
              const done = n < step;
              return (
                <div key={label} className={`flex-1 px-3 py-2 flex items-center gap-2 ${active ? 'bg-surface' : ''}`}>
                  <span
                    className="w-5 h-5 rounded-full mono text-[10px] font-bold flex items-center justify-center shrink-0"
                    style={
                      done ? { background: '#6b8a5a', color: '#0a0a0a' } :
                      active ? { background: '#c9a84c', color: '#0a0a0a' } :
                      { background: '#1c1c1c', color: '#6b6359', border: '1px solid #2a2622' }
                    }
                  >
                    {done ? '✓' : n}
                  </span>
                  <span className={`mono text-[10px] tracking-widest uppercase hidden sm:inline ${active ? 'text-heading' : 'text-muted-fg'}`}>
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex-1 overflow-y-auto scroll-thin p-5 space-y-4">
          {submitted ? (
            <div className="text-center py-8">
              <div className="w-14 h-14 mx-auto border border-sev-low/40 bg-sev-low/10 flex items-center justify-center mb-4">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="text-sev-low">
                  <path d="M5 12l5 5L20 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              <h3 className="text-heading text-lg font-semibold">Report received</h3>
              <p className="text-body text-sm mt-2">Your dispatch has been submitted for review. Thank you for contributing to The Watchman.</p>
              <button onClick={reset} className="mt-5 btn-primary px-6 py-2">Close</button>
            </div>
          ) : step === 1 ? (
            <>
              <Field label="Category">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {CATS.map(c => {
                    const color = CAT_COLOR[c] ?? '#6b6359';
                    const sel = form.category === c;
                    return (
                      <button
                        key={c}
                        onClick={() => setForm(f => ({ ...f, category: c }))}
                        className="text-left px-2 py-2 border text-[11px] mono uppercase tracking-wider transition-colors"
                        style={sel
                          ? { background: `${color}22`, borderColor: `${color}88`, color }
                          : { borderColor: '#2a2622', color: '#6b6359' }
                        }
                      >
                        {formatCategory(c)}
                      </button>
                    );
                  })}
                </div>
              </Field>
              <Field label="Title">
                <input
                  value={form.title}
                  onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                  placeholder="Short factual summary"
                  className="w-full bg-surface border border-border px-3 py-2 text-sm text-heading placeholder:text-muted-fg focus:outline-none focus:border-primary transition-colors"
                />
              </Field>
              <Field label="Description">
                <textarea
                  rows={4}
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  placeholder="What happened? Who is involved? Casualties?"
                  className="w-full bg-surface border border-border px-3 py-2 text-sm text-heading placeholder:text-muted-fg focus:outline-none focus:border-primary transition-colors resize-none"
                />
              </Field>
              <Field label="Date / Time">
                <input
                  type="datetime-local"
                  value={form.datetime}
                  onChange={e => setForm(f => ({ ...f, datetime: e.target.value }))}
                  className="bg-surface border border-border px-3 py-2 text-sm text-heading mono focus:outline-none focus:border-primary transition-colors"
                  style={{ colorScheme: 'dark' }}
                />
              </Field>
            </>
          ) : step === 2 ? (
            <>
              <Field label="Pin Location">
                <div
                  className="relative h-64 bg-surface border border-border dot-grid overflow-hidden cursor-crosshair"
                  onClick={handlePinClick}
                >
                  <div className="absolute inset-0 flex items-center justify-center text-muted-fg mono text-[10px] tracking-widest uppercase pointer-events-none">
                    Click to drop pin
                  </div>
                  <div
                    className="absolute pointer-events-none"
                    style={{
                      left: `${((form.lng - 8.5) / 8 + 0.5) * 100}%`,
                      top:  `${(-(form.lat - 9) / 6 + 0.5) * 100}%`,
                      transform: 'translate(-50%, -100%)',
                    }}
                  >
                    <svg width="20" height="24" viewBox="0 0 20 24" fill="none" className="text-sev-critical drop-shadow-lg">
                      <path d="M10 0C4.48 0 0 4.48 0 10c0 7.5 10 14 10 14s10-6.5 10-14C20 4.48 15.52 0 10 0z" fill="currentColor"/>
                      <circle cx="10" cy="10" r="4" fill="white"/>
                    </svg>
                  </div>
                </div>
              </Field>
              <div className="bg-surface border border-border p-3 mono text-[11px] text-body">
                <div className="text-muted-fg tracking-widest uppercase text-[9px] mb-1">Resolved address</div>
                {form.address}
              </div>
            </>
          ) : (
            <>
              <div className="bg-surface border border-border divide-y divide-border">
                {[
                  ['Category', formatCategory(form.category)],
                  ['Title', form.title || '—'],
                  ['Description', form.description || '—'],
                  ['When', form.datetime],
                  ['Where', form.address],
                ].map(([label, value]) => (
                  <div key={label} className="px-3 py-2 flex items-start gap-3">
                    <span className="mono text-[9px] tracking-widest uppercase text-muted-fg w-20 shrink-0 pt-0.5">{label}</span>
                    <span className="text-xs text-heading break-words">{value}</span>
                  </div>
                ))}
              </div>
              <label className="flex items-center justify-center gap-2 border border-dashed border-border bg-surface hover:bg-surface-hover p-4 cursor-pointer text-xs text-muted-fg hover:text-heading transition-colors">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M7 1v8M3 5l4-4 4 4M1 11v1a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-1" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                Attach photo or video (optional)
                <input type="file" className="hidden" />
              </label>
            </>
          )}
        </div>

        {!submitted && (
          <footer className="px-5 py-3 border-t border-border flex items-center justify-between gap-2 shrink-0">
            <button
              disabled={step === 1}
              onClick={() => setStep(s => Math.max(1, s - 1))}
              className="inline-flex items-center gap-1 mono text-[10px] tracking-widest uppercase text-body hover:text-heading disabled:opacity-30 px-2 py-1.5 transition-colors"
            >
              ← Back
            </button>
            {step < 3 ? (
              <button
                onClick={() => setStep(s => s + 1)}
                disabled={step === 1 && !form.title.trim()}
                className="inline-flex items-center gap-1 bg-primary hover:opacity-90 text-background mono text-[10px] tracking-widest uppercase font-semibold px-4 py-1.5 disabled:opacity-40 transition-opacity"
              >
                Next →
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="inline-flex items-center gap-1 bg-sev-low hover:opacity-90 text-background mono text-[10px] tracking-widest uppercase font-bold px-4 py-1.5 disabled:opacity-40 transition-opacity"
              >
                {submitting ? 'Submitting…' : '✓ Submit Report'}
              </button>
            )}
          </footer>
        )}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mono text-[9px] tracking-[0.2em] uppercase text-muted-fg mb-1.5">{label}</div>
      {children}
    </div>
  );
}
