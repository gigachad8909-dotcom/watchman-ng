// Watchman-NG Frontend - Login Page
import { useState, useEffect } from 'react';
import { useAuthStore } from '../store/authStore';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login, isAuthenticated } = useAuthStore();

  useEffect(() => {
    if (isAuthenticated) {
      window.location.href = '/';
    }
  }, [isAuthenticated]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, password);
      window.location.href = '/';
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="w-full max-w-md px-6">
        <div className="bg-panel border border-border p-8 shadow-2xl">
          <div className="mb-6 text-center">
            <h1 className="text-2xl font-bold text-heading mb-2">Watchman-NG</h1>
            <p className="text-sm text-muted-fg">Personnel Distribution Module</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs mono uppercase tracking-wider text-body mb-2">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 bg-background border border-border text-body focus:border-accent-gold outline-none"
                placeholder="user@watchman.ng"
                required
                disabled={loading}
              />
            </div>

            <div>
              <label className="block text-xs mono uppercase tracking-wider text-body mb-2">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 bg-background border border-border text-body focus:border-accent-gold outline-none"
                placeholder="â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢"
                required
                disabled={loading}
              />
            </div>

            {error && (
              <div className="px-3 py-2 bg-red-900/20 border border-red-600 text-red-400 text-xs">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full px-4 py-2 bg-accent-gold text-background mono text-xs uppercase tracking-wider hover:bg-opacity-90 disabled:opacity-50"
            >
              {loading ? 'Authenticating...' : 'Login'}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-border text-xs text-muted-fg">
            <p className="mb-2">Test Credentials:</p>
            <p>Admin: admin@watchman.ng / admin123</p>
            <p>Analyst: analyst@watchman.ng / analyst123</p>
          </div>
        </div>
      </div>
    </div>
  );
}
