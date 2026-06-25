import { useState, useEffect } from 'react';
import api from '../../api/client';

interface EmergencyContactsProps {
  onClose: () => void;
}

const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno',
  'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT', 'Gombe', 'Imo',
  'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa',
  'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba',
  'Yobe', 'Zamfara'
];

export default function EmergencyContacts({ onClose }: EmergencyContactsProps) {
  const [selectedState, setSelectedState] = useState('Lagos');
  const [contacts, setContacts] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [aiBrief, setAiBrief] = useState('');

  useEffect(() => {
    loadContacts(selectedState);
  }, [selectedState]);

  const generateEmergencyBrief = async (state: string, contactData: any) => {
    try {
      // In production, this would call your backend API which has OpenAI
      // For now, return a placeholder
      return `**Emergency Response Overview - ${state} State**

The ${state} State Police Command is headquartered in ${contactData.state_command}. In case of emergency, dial 112 (nationwide emergency), 199 (fire service), or contact the state police command directly.

**When to Call:**
- Police: Armed robbery, kidnapping, assault, theft, public disturbance
- Army (193): Terrorist activity, armed conflict, insurgency threats
- NSCDC: Critical infrastructure threats, vandalism, oil theft
- Emergency (112): Life-threatening situations, immediate danger

**Best Practices:**
- Save all numbers in your phone before traveling
- Call from a safe location when possible
- Provide exact location, nature of emergency, number of people involved
- Stay on the line until help arrives or operator advises otherwise`;
    } catch (err) {
      console.error('Brief generation error:', err);
      return `Emergency contacts loaded for ${state} State. Police command: ${contactData.state_command}.`;
    }
  };

  const loadContacts = async (state: string) => {
    setLoading(true);
    setAiBrief('');
    try {
      const res = await api.get(`/emergency/${state}`);
      const data = res.data.data;
      setContacts(data);

      const brief = await generateEmergencyBrief(state, data);
      setAiBrief(brief);
    } catch (err) {
      console.error('Failed to load emergency contacts:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="absolute top-16 left-3 z-[500] w-80 bg-panel border border-border shadow-2xl max-h-[calc(100vh-100px)] overflow-y-auto">
      <div className="flex items-center justify-between px-3 py-2 border-b border-border sticky top-0 bg-panel">
        <span className="mono text-xs uppercase tracking-wider text-heading">Emergency Contacts</span>
        <button onClick={onClose} className="text-muted-fg hover:text-heading">✕</button>
      </div>

      <div className="p-3 space-y-3">
        {/* State selector */}
        <div>
          <label className="block mono text-[10px] uppercase tracking-widest text-muted-fg mb-1">
            Select State
          </label>
          <select
            value={selectedState}
            onChange={(e) => setSelectedState(e.target.value)}
            className="w-full px-2 py-1.5 text-xs bg-background border border-border text-heading focus:border-accent-gold outline-none appearance-none cursor-pointer"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23b8b1a3' d='M6 9L1 4h10z'/%3E%3C/svg%3E")`,
              backgroundRepeat: 'no-repeat',
              backgroundPosition: 'right 8px center',
              paddingRight: '28px'
            }}
          >
            {NIGERIAN_STATES.map(state => (
              <option key={state} value={state}>{state}</option>
            ))}
          </select>
        </div>

        {loading && (
          <div className="text-xs text-muted-fg text-center py-4">Loading...</div>
        )}

        {contacts && !loading && (
          <div className="space-y-3">
            {/* AI Brief */}
            {aiBrief && (
              <div className="px-2 py-2 bg-background border border-accent-gold">
                <div className="mono text-[10px] uppercase tracking-widest text-accent-gold mb-2">
                  🤖 Emergency Response Guide
                </div>
                <div className="text-[11px] text-body leading-relaxed whitespace-pre-line">
                  {aiBrief}
                </div>
              </div>
            )}

            {/* Police */}
            {contacts.police && contacts.police.length > 0 && (
              <div>
                <div className="mono text-[10px] uppercase tracking-widest text-muted-fg mb-1">
                  🚓 Police ({contacts.state_command})
                </div>
                <div className="space-y-1">
                  {contacts.police.map((phone: string, i: number) => (
                    <a
                      key={i}
                      href={`tel:${phone}`}
                      className="block px-2 py-1.5 text-xs bg-background border border-border hover:border-accent-gold text-heading font-mono transition-colors"
                    >
                      {phone}
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Army */}
            {contacts.army && contacts.army.length > 0 && (
              <div>
                <div className="mono text-[10px] uppercase tracking-widest text-muted-fg mb-1">
                  🪖 Nigerian Army
                </div>
                <div className="space-y-1">
                  {contacts.army.map((phone: string, i: number) => (
                    <a
                      key={i}
                      href={`tel:${phone}`}
                      className="block px-2 py-1.5 text-xs bg-background border border-border hover:border-accent-gold text-heading font-mono transition-colors"
                    >
                      {phone}
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* NSCDC */}
            {contacts.nscdc && contacts.nscdc.length > 0 && (
              <div>
                <div className="mono text-[10px] uppercase tracking-widest text-muted-fg mb-1">
                  🛡️ NSCDC (Civil Defence)
                </div>
                <div className="space-y-1">
                  {contacts.nscdc.map((phone: string, i: number) => (
                    <a
                      key={i}
                      href={`tel:${phone}`}
                      className="block px-2 py-1.5 text-xs bg-background border border-border hover:border-accent-gold text-heading font-mono transition-colors"
                    >
                      {phone}
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Emergency */}
            {contacts.emergency && contacts.emergency.length > 0 && (
              <div>
                <div className="mono text-[10px] uppercase tracking-widest text-red-400 mb-1">
                  🚨 Emergency Hotlines
                </div>
                <div className="space-y-1">
                  {contacts.emergency.map((phone: string, i: number) => (
                    <a
                      key={i}
                      href={`tel:${phone}`}
                      className="block px-2 py-1.5 text-xs bg-red-900/20 border border-red-800 hover:border-red-600 text-red-400 font-mono font-bold transition-colors"
                    >
                      {phone}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
