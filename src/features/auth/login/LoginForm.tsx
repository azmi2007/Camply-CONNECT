import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, User, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button } from '../../../components/ui/Button';

interface LoginFormProps {
  isLoading: boolean;
  error: string | null;
  successMessage: string | null;
  onSubmit: (identifier: string, password: string) => void;
}

export const LoginForm: React.FC<LoginFormProps> = ({
  isLoading,
  error,
  successMessage,
  onSubmit
}) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onSubmit(identifier, password);
  };

  return (
    <div className="flex flex-col gap-5">
      {error && (
        <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle aria-hidden="true" className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div role="status" className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 aria-hidden="true" className="w-4 h-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="login-identifier" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
            Email atau ID Institusi
          </label>
          <div className="relative">
            <User aria-hidden="true" className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="login-identifier"
              type="text"
              required
              autoComplete="username"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              placeholder="Email, NIM, NIDN, atau NIP"
              className="w-full text-sm pl-10 pr-4 py-2.5 rounded-xl border border-[#EAEAEA] dark:border-[#2C2F38] focus:outline-none focus:border-[#7865F5]"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="login-password" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              Kata sandi
            </label>
            <Link to="/forgot-password" className="text-xs text-[#6252C0] dark:text-[#A69CFF] font-semibold hover:underline">
              Lupa kata sandi?
            </Link>
          </div>
          <div className="relative">
            <Lock aria-hidden="true" className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Masukkan kata sandi"
              className="w-full text-sm pl-10 pr-12 py-2.5 rounded-xl border border-[#EAEAEA] dark:border-[#2C2F38] focus:outline-none focus:border-[#7865F5]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              aria-pressed={showPassword}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
            >
              {showPassword
                ? <EyeOff aria-hidden="true" className="w-4 h-4" />
                : <Eye aria-hidden="true" className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <p className="text-[11px] leading-relaxed text-neutral-500 dark:text-neutral-400">
          Sesi masuk dikelola Supabase dan tetap tersimpan di perangkat ini sampai Anda keluar.
        </p>

        <Button
          variant="primary"
          size="lg"
          type="submit"
          isLoading={isLoading}
          className="mt-1 w-full"
          icon={<ArrowRight aria-hidden="true" className="w-4 h-4" />}
        >
          Masuk
        </Button>
      </form>
    </div>
  );
};
