'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useAuthStore } from '@/store/auth.store';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export const AI_PERMISSION_META: Array<{ key: string; label: string; desc: string }> = [
  { key: 'canEditProfile', label: 'Editar Perfil', desc: 'Alterar nome, bio e status' },
  { key: 'canCreatePosts', label: 'Criar Publicações', desc: 'Publicar no feed do Lazer' },
  { key: 'canDeletePosts', label: 'Eliminar Publicações', desc: 'Remover publicações existentes' },
  { key: 'canManageFriends', label: 'Gerir Amigos', desc: 'Aceitar, recusar ou enviar pedidos' },
  { key: 'canEditTheme', label: 'Personalizar Tema', desc: 'Alterar cores, banner e tipografia' },
  { key: 'canEditAI', label: 'Auto-Edição', desc: 'Atualizar a própria identidade' },
];

interface AIPermissionsPanelProps {
  accentColor?: string;
  isLight?: boolean;
  compact?: boolean;
  onPermissionsChange?: (perms: Record<string, boolean>) => void;
}

export function AIPermissionsPanel({
  accentColor = '#fbbf24',
  isLight = false,
  compact = false,
  onPermissionsChange,
}: AIPermissionsPanelProps) {
  const { accessToken } = useAuthStore();
  const [permissions, setPermissions] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    fetch(`${API}/api/v1/alpha/permissions`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active) return;
        const perms = d?.data?.permissions ?? d?.data ?? {};
        setPermissions(perms);
        onPermissionsChange?.(perms);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [accessToken]);

  const updatePerms = useCallback(
    async (patch: Record<string, boolean>, loadingId: string) => {
      if (!accessToken) return;
      const previous = permissions;
      const optimistic = { ...permissions, ...patch };
      setPermissions(optimistic);
      onPermissionsChange?.(optimistic);
      setSavingKey(loadingId);
      try {
        const res = await fetch(`${API}/api/v1/alpha/permissions`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify(patch),
        });
        if (!res.ok) throw new Error('failed');
        const json = await res.json();
        const serverPerms = json?.data?.permissions ?? json?.data ?? optimistic;
        setPermissions(serverPerms);
        onPermissionsChange?.(serverPerms);
      } catch {
        setPermissions(previous);
        onPermissionsChange?.(previous);
      } finally {
        setSavingKey(null);
      }
    },
    [accessToken, permissions, onPermissionsChange]
  );

  const toggleAll = (value: boolean) => {
    const patch: Record<string, boolean> = {};
    AI_PERMISSION_META.forEach((p) => {
      patch[p.key] = value;
    });
    updatePerms(patch, '__all__');
  };

  if (loading) {
    return (
      <div className={`py-6 text-center text-xs font-bold ${isLight ? 'text-slate-500' : 'text-white/50'}`}>
        A carregar permissões...
      </div>
    );
  }

  const enabledCount = AI_PERMISSION_META.filter((p) => Boolean(permissions[p.key])).length;

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-3.5'}>
      <div className="flex items-center justify-between gap-2">
        <span className={`text-[10px] font-black uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-white/50'}`}>
          {enabledCount}/{AI_PERMISSION_META.length} ativas
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={savingKey !== null}
            onClick={() => toggleAll(true)}
            className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-300 cursor-pointer disabled:opacity-40 transition-colors"
          >
            Ativar todas
          </button>
          <button
            type="button"
            disabled={savingKey !== null}
            onClick={() => toggleAll(false)}
            className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-300 cursor-pointer disabled:opacity-40 transition-colors"
          >
            Revogar
          </button>
        </div>
      </div>

      <div className={compact ? 'flex flex-col gap-1.5' : 'grid grid-cols-1 sm:grid-cols-2 gap-2.5'}>
        {AI_PERMISSION_META.map((perm) => {
          const enabled = Boolean(permissions[perm.key]);
          const isSaving = savingKey === perm.key || savingKey === '__all__';
          return (
            <button
              key={perm.key}
              type="button"
              disabled={isSaving}
              onClick={() => updatePerms({ [perm.key]: !enabled }, perm.key)}
              className={`w-full text-left rounded-2xl border flex items-center justify-between gap-3 transition-all cursor-pointer disabled:opacity-60 ${
                compact ? 'p-2.5' : 'p-3'
              } ${
                enabled
                  ? 'bg-emerald-500/10 border-emerald-400/30'
                  : isLight
                  ? 'bg-black/[0.03] border-black/10 hover:bg-black/[0.06]'
                  : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.07]'
              }`}
            >
              <div className="min-w-0">
                <p className={`text-xs font-black truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  {perm.label}
                </p>
                <p className={`text-[10px] truncate ${isLight ? 'text-slate-500' : 'text-white/50'}`}>
                  {perm.desc}
                </p>
              </div>

              <div
                className="w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center"
                style={{
                  background: enabled ? accentColor : isLight ? 'rgba(15,23,42,0.18)' : 'rgba(255,255,255,0.16)',
                  justifyContent: enabled ? 'flex-end' : 'flex-start',
                }}
              >
                <div className="w-4 h-4 rounded-full bg-white shadow-sm" />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
