import React, { useState, useEffect, useRef } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../contexts/authContextValue';
import { MapPin, Lock, User, AlertCircle } from 'lucide-react';
import { ApiError } from '../../lib/api';
import { parseRetryAfter } from '../../utils/retryAfter';

const AdminLogin: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Absolute end of the 429 countdown, so delayed timers never fall behind real time.
  const [retryDeadline, setRetryDeadline] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const { login, isAuthenticated, isLoading } = useAuth();
  const isSubmittingRef = useRef(false);

  useEffect(() => {
    if (retryDeadline === null) {
      return;
    }

    const intervalId = window.setInterval(() => {
      const remaining = Math.ceil((retryDeadline - Date.now()) / 1000);
      if (remaining > 0) {
        setSecondsLeft(remaining);
        return;
      }

      window.clearInterval(intervalId);
      setRetryDeadline(null);
      setSecondsLeft(0);
      // The only error shown during a countdown is the 429 message.
      setError('');
    }, 250);

    return () => window.clearInterval(intervalId);
  }, [retryDeadline]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary to-primary-dark flex items-center justify-center px-4">
        <p className="text-white">Memuat sesi admin...</p>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/admin/destinations" replace />;
  }

  const isCountingDown = retryDeadline !== null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || retryDeadline !== null) {
      return;
    }
    setError('');
    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      const success = await login(username, password);
      if (!success) {
        setError('Username atau password salah');
      }
    } catch (loginError) {
      if (loginError instanceof ApiError) {
        if (loginError.status === 429) {
          const now = Date.now();
          const seconds = parseRetryAfter(loginError.headers.get('Retry-After'), now);
          if (seconds !== null) {
            setRetryDeadline(now + seconds * 1000);
            setSecondsLeft(seconds);
          }
        }
        setError(loginError.message);
        return;
      }

      setError('Terjadi kesalahan saat login. Silakan coba lagi.');
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary to-primary-dark flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        <div className="bg-white rounded-lg shadow-xl p-8">
          <div className="text-center mb-8">
            <div className="flex justify-center mb-4">
              <div className="bg-primary p-3 rounded-full">
                <MapPin className="h-8 w-8 text-white" />
              </div>
            </div>
            <h1 className="text-2xl font-bold text-gray-800 mb-2">Admin Panel</h1>
            <p className="text-gray-600">Visit Temajuk</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-md p-4 flex items-center">
                <AlertCircle className="h-5 w-5 text-red-600 mr-2" />
                <span className="text-red-700 text-sm">{error}</span>
              </div>
            )}

            {isCountingDown && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4 flex items-center">
                <AlertCircle className="h-5 w-5 text-yellow-600 mr-2" />
                <span className="text-yellow-700 text-sm">
                  Silakan tunggu <strong>{secondsLeft} detik</strong> sebelum mencoba lagi.
                </span>
              </div>
            )}

            <div>
              <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-2">
                Username
              </label>
              <div className="relative">
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-4 py-3 pl-10 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                  placeholder="Masukkan username"
                  required
                />
                <User className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 pl-10 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                  placeholder="Masukkan password"
                  required
                />
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              </div>
            </div>

              <button
                type="submit"
              disabled={isSubmitting || isCountingDown}
              className="w-full bg-primary hover:bg-primary-dark text-white font-medium py-3 px-4 rounded-md transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Memproses...' : isCountingDown ? `Tunggu ${secondsLeft}s` : 'Login'}
            </button>
          </form>

        </div>
      </div>
    </div>
  );
};

export default AdminLogin;
