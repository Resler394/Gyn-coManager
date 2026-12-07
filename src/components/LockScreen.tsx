import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import type { TeamUser } from '../types/clinic';

interface LockScreenProps {
  currentUser: TeamUser;
  users: TeamUser[];
  onUnlock: (userId: string, password: string) => Promise<void>;
}

export function LockScreen({ currentUser, users, onUnlock }: LockScreenProps) {
  const [selectedUserId, setSelectedUserId] = useState(currentUser.id);
  const [switchingUser, setSwitchingUser] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const selectedUser = users.find((u) => u.id === selectedUserId) || currentUser;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await onUnlock(selectedUser.id, password);
      setPassword('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A0B3B]/95 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="lock-user-name"
        className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-7 shadow-2xl"
      >
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-700">
            {selectedUser.initials}
          </div>
          <h2 id="lock-user-name" className="mt-3 text-base font-bold text-slate-900">
            {selectedUser.name}
          </h2>
          <div className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-500">
            <Lock className="h-3.5 w-3.5" />
            Session verrouillée
          </div>
        </div>

        {switchingUser && (
          <div className="mt-4 space-y-1.5">
            <div className="text-xs font-medium text-slate-600">Sélectionner un utilisateur</div>
            <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
              {users
                .filter((u) => u.active)
                .map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      setSelectedUserId(u.id);
                      setSwitchingUser(false);
                      setError(null);
                    }}
                    className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-slate-50 ${
                      u.id === selectedUser.id ? 'bg-slate-50 font-semibold' : ''
                    }`}
                  >
                    <span className="text-slate-900">{u.name}</span>
                    <span className="text-slate-500">{u.roleLabel}</span>
                  </button>
                ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <label className="block">
            <span className="text-xs font-medium text-slate-700">Mot de passe</span>
            <input
              type="password"
              required
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                selectedUser.hasPassword
                  ? 'Saisissez votre mot de passe'
                  : 'Définir votre mot de passe (min. 4 car.)'
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
            />
          </label>

          {!selectedUser.hasPassword && (
            <p className="text-[11px] text-slate-500">
              Premier verrouillage : le mot de passe saisi sécurisera ce profil sur cet ordinateur.
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#1D6FD8] py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#175BB3] disabled:opacity-60"
          >
            {loading ? 'Vérification...' : 'Déverrouiller'}
          </button>
        </form>

        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => setSwitchingUser((v) => !v)}
            className="text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            {switchingUser ? 'Masquer la liste' : "Changer d'utilisateur"}
          </button>
        </div>
      </div>
    </div>
  );
}
