import React, { useState } from 'react';
import { KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import type { TeamUser } from '../types/clinic';

interface TeamViewProps {
  users: TeamUser[];
  currentUser: TeamUser;
  onUpdateUser: (id: string, payload: { active?: boolean; password?: string }) => Promise<void>;
  onLockSession: () => void;
}

function getInitialsBadgeColor(role: TeamUser['role']): string {
  switch (role) {
    case 'gynecologue':
      return 'bg-slate-100 text-slate-700';
    case 'sage_femme':
      return 'bg-[#F5E8F7] text-[#8E1569]';
    case 'secretaire':
      return 'bg-[#E5F4FA] text-[#0E6BA8]';
    case 'comptable':
      return 'bg-sky-50 text-sky-700';
    case 'administrateur':
      return 'bg-slate-100 text-slate-700';
  }
}

export function TeamView({ users, currentUser, onUpdateUser, onLockSession }: TeamViewProps) {
  const [pwdModalUser, setPwdModalUser] = useState<TeamUser | null>(null);
  const [newPwd, setNewPwd] = useState('');
  const [pwdError, setPwdError] = useState<string | null>(null);

  const handleSavePwd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwdModalUser) return;
    if (newPwd.trim().length < 4) {
      setPwdError('Le mot de passe doit contenir au moins 4 caractères.');
      return;
    }
    await onUpdateUser(pwdModalUser.id, { password: newPwd.trim() });
    setPwdModalUser(null);
    setNewPwd('');
    setPwdError(null);
  };

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Équipe et accès</h1>
          <p className="text-xs text-slate-500">
            Vos données restent au cabinet — chaque membre de l'équipe dispose de droits adaptés
          </p>
        </div>

        <button
          type="button"
          onClick={onLockSession}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
        >
          <Lock className="h-3.5 w-3.5 text-slate-600" />
          Verrouiller la session
        </button>
      </div>

      {/* Team RBAC Table (matches 01:01) */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">Nom</th>
                <th className="px-4 py-3">Rôle</th>
                <th className="px-4 py-3">Droits</th>
                <th className="px-4 py-3">Statut</th>
                <th className="px-5 py-3 text-right">Sécurité</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const isSelf = u.id === currentUser.id;
                return (
                  <tr key={u.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${getInitialsBadgeColor(
                            u.role
                          )}`}
                        >
                          {u.initials}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">{u.name}</span>
                          {isSelf && (
                            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                              Vous
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                      {u.roleLabel}
                    </td>
                    <td className="px-4 py-3.5 text-xs leading-relaxed text-slate-600 max-w-md">
                      {u.permissionsSummary}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() => onUpdateUser(u.id, { active: !u.active })}
                        className={`rounded-md px-2.5 py-0.5 text-xs font-medium ${
                          u.active
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        } ${isSelf ? 'cursor-default' : 'hover:opacity-80'}`}
                      >
                        {u.active ? 'Actif' : 'Inactif'}
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setPwdModalUser(u);
                          setNewPwd('');
                          setPwdError(null);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        {u.hasPassword ? 'Modifier mot de passe' : 'Définir mot de passe'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1D6FD8]" />
        <div>
          Les droits de chaque rôle sont contrôlés côté serveur : la secrétaire gère l'accueil,
          les rendez-vous et les encaissements sans accéder aux dossiers médicaux ; la sage-femme
          suit les grossesses sans valider les analyses biologiques ; le comptable accède
          uniquement à la facturation et à la caisse.
        </div>
      </div>

      {/* Password Modal */}
      {pwdModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900">
                Mot de passe — {pwdModalUser.name}
              </h2>
              <button
                type="button"
                onClick={() => setPwdModalUser(null)}
                aria-label="Fermer"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSavePwd} className="mt-4 space-y-3 text-sm">
              {pwdError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {pwdError}
                </div>
              )}
              <label className="block">
                <span className="text-xs font-medium text-slate-700">
                  Nouveau mot de passe (min. 4 caractères)
                </span>
                <input
                  type="password"
                  required
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPwdModalUser(null)}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
