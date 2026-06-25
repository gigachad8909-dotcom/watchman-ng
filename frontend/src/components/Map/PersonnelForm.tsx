// Watchman-NG Frontend - Personnel Management Component
import { useState, useEffect } from 'react';
import api from '../../api/client';

interface PersonnelFormProps {
  onClose: () => void;
  onSuccess: () => void;
}

export default function PersonnelForm({ onClose, onSuccess }: PersonnelFormProps) {
  const [formData, setFormData] = useState({
    name: '',
    address: '',
    maritalStatus: 'single' as 'single' | 'married' | 'other',
    familySize: 0
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [geocoding, setGeocoding] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);

  const geocodeAddress = async (address: string) => {
    try {
      setGeocoding(true);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address + ' Nigeria')}&format=json&limit=1`,
        { headers: { 'User-Agent': 'Watchman-NG/1.0' } }
      );
      const data = await res.json();
      if (data && data.length > 0) {
        return {
          lat: parseFloat(data[0].lat),
          lng: parseFloat(data[0].lon)
        };
      }
      return null;
    } catch (err) {
      console.error('Geocoding error:', err);
      return null;
    } finally {
      setGeocoding(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!privacyAccepted) {
      setError('Please accept the data privacy notice');
      return;
    }

    if (!formData.name || !formData.address) {
      setError('Name and address are required');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // Geocode address
      const coords = await geocodeAddress(formData.address);

      if (!coords) {
        setError('Could not find location. Please enter a more specific address.');
        setLoading(false);
        return;
      }

      // Submit personnel data
      await api.post('/personnel', {
        ...formData,
        lat: coords.lat,
        lng: coords.lng
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to add personnel');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[600] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl bg-panel border border-border shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <h2 className="mono text-sm uppercase tracking-wider text-heading">
            Add Personnel
          </h2>
          <button onClick={onClose} className="text-muted-fg hover:text-heading text-xl">×</button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {/* Privacy Notice */}
          <div className="px-3 py-2 bg-background border border-accent-gold">
            <div className="mono text-[10px] uppercase tracking-widest text-accent-gold mb-2">
              📋 Data Privacy Notice
            </div>
            <div className="text-xs text-body leading-relaxed mb-2">
              Your home address and personal information will be used solely for security planning and emergency response purposes.
              Data is encrypted, access-controlled, and handled in compliance with data protection regulations.
            </div>
            <label className="flex items-center gap-2 text-xs text-body">
              <input
                type="checkbox"
                checked={privacyAccepted}
                onChange={(e) => setPrivacyAccepted(e.target.checked)}
                className="w-4 h-4"
              />
              I acknowledge and accept this privacy notice
            </label>
          </div>

          {/* Name */}
          <div>
            <label className="block mono text-[10px] uppercase tracking-widest text-muted-fg mb-1">
              Full Name *
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="John Doe"
              className="w-full px-3 py-2 text-sm bg-background border border-border text-heading focus:border-accent-gold outline-none"
              required
            />
          </div>

          {/* Address */}
          <div>
            <label className="block mono text-[10px] uppercase tracking-widest text-muted-fg mb-1">
              Home Address * {geocoding && <span className="text-accent-gold">Geocoding...</span>}
            </label>
            <input
              type="text"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              placeholder="123 Main Street, Lagos"
              className="w-full px-3 py-2 text-sm bg-background border border-border text-heading focus:border-accent-gold outline-none"
              required
            />
          </div>

          {/* Marital Status */}
          <div>
            <label className="block mono text-[10px] uppercase tracking-widest text-muted-fg mb-1">
              Marital Status
            </label>
            <select
              value={formData.maritalStatus}
              onChange={(e) => setFormData({ ...formData, maritalStatus: e.target.value as any })}
              className="w-full px-3 py-2 text-sm bg-background border border-border text-heading focus:border-accent-gold outline-none"
            >
              <option value="single">Single</option>
              <option value="married">Married</option>
              <option value="other">Other</option>
            </select>
          </div>

          {/* Family Size */}
          <div>
            <label className="block mono text-[10px] uppercase tracking-widest text-muted-fg mb-1">
              Family Size (excluding yourself)
            </label>
            <input
              type="number"
              min="0"
              max="20"
              value={formData.familySize}
              onChange={(e) => setFormData({ ...formData, familySize: parseInt(e.target.value) || 0 })}
              className="w-full px-3 py-2 text-sm bg-background border border-border text-heading focus:border-accent-gold outline-none"
            />
            <div className="text-[10px] text-muted-fg mt-1">
              Estimated household size: {formData.familySize + 1} persons
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="px-3 py-2 text-xs bg-red-900/20 border border-red-800 text-red-400">
              {error}
            </div>
          )}

          {/* Submit */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 text-sm mono uppercase tracking-wider bg-background border border-border hover:border-muted-fg text-body"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || geocoding || !privacyAccepted}
              className="flex-1 px-4 py-2 text-sm mono uppercase tracking-wider bg-accent-gold text-background hover:bg-accent-gold/90 disabled:opacity-50"
            >
              {loading ? 'Adding...' : 'Add Personnel'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
