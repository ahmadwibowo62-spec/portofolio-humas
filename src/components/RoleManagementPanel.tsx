import React, { useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  MailPlus,
  Pencil,
  RefreshCw,
  Shield,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserCog,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import { useHumas } from '../context/HumasContext';
import { PRIMARY_ADMIN_EMAIL, isGoogleHostedStarterProject } from '../firebase';
import { StaffAccount, StaffRole } from '../types/humas';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

export const RoleManagementPanel: React.FC = () => {
  const {
    user,
    staffAccounts,
    adminCredentials,
    roleInvites,
    roleRequests,
    createStaffUserByAdmin,
    inviteStaffByEmail,
    assignStaffByUid,
    updateStaffAccount,
    updateStaffCredential,
    requestPasswordReset,
    removeStaffAccount,
    revokeRoleInvite,
    approveRoleRequest,
    rejectRoleRequest,
  } = useHumas();

  const [provisionMode, setProvisionMode] = useState<'create' | 'email' | 'uid'>(
    isGoogleHostedStarterProject ? 'email' : 'create'
  );
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showCreatePass, setShowCreatePass] = useState(true);
  const [uidInput, setUidInput] = useState('');
  const [roleInput, setRoleInput] = useState<StaffRole>('humas');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  // Per-row password visibility & copy feedback
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});
  const [copiedUid, setCopiedUid] = useState<string | null>(null);

  // Edit User & Password Modal
  const [editingAccount, setEditingAccount] = useState<StaffAccount | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<StaffRole>('humas');
  const [editActive, setEditActive] = useState(true);
  const [editPassword, setEditPassword] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editMsg, setEditMsg] = useState('');

  // Confirm Delete Dialog
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'staff' | 'invite' | 'reject';
    id: string;
    label: string;
    description: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const pendingRequests = roleRequests.filter((r) => r.status === 'Menunggu');

  const generateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#';
    let pass = 'Humas';
    for (let i = 0; i < 6; i++) {
      pass += chars[Math.floor(Math.random() * chars.length)];
    }
    setPasswordInput(pass);
    setShowCreatePass(true);
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      if (provisionMode === 'create') {
        await createStaffUserByAdmin(nameInput, emailInput, passwordInput, roleInput);
        setFeedback({
          type: 'ok',
          text: `Akun ${nameInput} (${emailInput.trim().toLowerCase()}) berhasil dibuat dengan role ${
            roleInput === 'admin' ? 'Admin Sekolah' : 'Staf HUMAS'
          }. Sandi awal tersimpan di tabel pengguna dan email verifikasi telah dikirim.`,
        });
      } else if (provisionMode === 'email') {
        await inviteStaffByEmail(emailInput, nameInput, roleInput);
        setFeedback({
          type: 'ok',
          text: `Undangan role ${roleInput === 'admin' ? 'Admin Sekolah' : 'Staf HUMAS'} untuk ${emailInput
            .trim()
            .toLowerCase()} telah disimpan. Role aktif otomatis saat login dengan Google/Email terverifikasi.`,
        });
      } else {
        await assignStaffByUid(uidInput, emailInput, nameInput, roleInput, passwordInput);
        setFeedback({
          type: 'ok',
          text: `Role ${roleInput === 'admin' ? 'Admin Sekolah' : 'Staf HUMAS'} untuk ${nameInput} berhasil ditetapkan.`,
        });
      }
      setNameInput('');
      setEmailInput('');
      setPasswordInput('');
      setUidInput('');
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan pengguna.',
      });
    } finally {
      setSaving(false);
    }
  };

  const openEditModal = (acc: StaffAccount) => {
    setEditingAccount(acc);
    setEditName(acc.name);
    setEditRole(acc.role);
    setEditActive(acc.isActive);
    setEditPassword(adminCredentials[acc.uid]?.initialPassword || '');
    setEditMsg('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount) return;
    setEditSaving(true);
    setEditMsg('');
    try {
      await updateStaffAccount(editingAccount.uid, {
        name: editName,
        role: editRole,
        isActive: editActive,
      });
      if (editPassword.trim().length >= 6) {
        await updateStaffCredential(
          editingAccount.uid,
          editingAccount.email,
          editPassword.trim()
        );
      }
      setEditingAccount(null);
    } catch (err) {
      setEditMsg(err instanceof Error ? err.message : 'Gagal memperbarui data pengguna.');
    } finally {
      setEditSaving(false);
    }
  };

  const handleSendResetForUser = async (email: string) => {
    setEditMsg('');
    try {
      await requestPasswordReset(email);
      setEditMsg(`Tautan ubah sandi resmi telah dikirim ke ${email}.`);
    } catch (err) {
      setEditMsg(err instanceof Error ? err.message : 'Gagal mengirim email reset sandi.');
    }
  };

  const handleCopyCredentials = async (acc: StaffAccount, pass: string) => {
    const text = `Portal HumasLoka\nNama: ${acc.name}\nEmail: ${acc.email}\nRole: ${
      acc.role === 'admin' ? 'Admin Sekolah' : 'Staf HUMAS'
    }\nSandi Awal: ${pass}`;
    await navigator.clipboard.writeText(text);
    setCopiedUid(acc.uid);
    setTimeout(() => setCopiedUid(null), 2000);
  };

  const executeConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      if (deleteTarget.type === 'staff') {
        await removeStaffAccount(deleteTarget.id);
      } else if (deleteTarget.type === 'invite') {
        await revokeRoleInvite(deleteTarget.id);
      } else {
        await rejectRoleRequest(deleteTarget.id);
      }
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus data.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* 1. Ringkasan Matriks Role */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center gap-2 text-[#0F172A] dark:text-white font-display font-bold text-base">
            <Shield className="w-4 h-4 text-[#0284C7]" />
            <span>Admin Sekolah (`admin`)</span>
          </div>
          <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Mengelola seluruh user, menetapkan dan mencabut role HUMAS/Admin, melihat catatan sandi awal staf, menyetujui permintaan akses, serta mengatur integrasi Google Drive.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center gap-2 text-[#0F172A] dark:text-white font-display font-bold text-base">
            <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Staf HUMAS Sekolah (`humas`)</span>
          </div>
          <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Mengelola dokumen MoU, galeri dokumentasi, bukti publikasi media, dan kotak masuk mitra sesuai role yang ditetapkan Admin, tanpa akses ke Pengaturan User &amp; Role.
          </p>
        </div>
      </div>

      {/* 2. Permintaan Akses Masuk */}
      {pendingRequests.length > 0 && (
        <div className="rounded-2xl border border-sky-200 dark:border-sky-900/50 bg-sky-50/40 dark:bg-sky-950/20 p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
                Permintaan Akses Staf Menunggu Persetujuan
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Guru atau staf HUMAS yang telah mendaftar dan memverifikasi email.
              </p>
            </div>
            <span className="font-mono tabular-nums text-xs font-semibold text-[#0284C7] dark:text-sky-400">
              {pendingRequests.length} menunggu
            </span>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
            {pendingRequests.map((req) => (
              <div
                key={req.uid}
                className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-[#0F172A] dark:text-white">
                    {req.name}
                  </p>
                  <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {req.email}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    Catatan: {req.requestedNote}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => approveRoleRequest(req, 'humas')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Setujui sebagai HUMAS</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => approveRoleRequest(req, 'admin')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-[#0F172A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <span>Setujui sebagai Admin</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError('');
                      setDeleteTarget({
                        type: 'reject',
                        id: req.uid,
                        label: req.name,
                        description: `Permintaan akses dari ${req.email} akan ditolak.`,
                      });
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Tolak</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Tambah User & Sandi Baru / Undang Email / Tetapkan UID */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
          <div>
            <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
              Tambah User &amp; Pengaturan Role
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Buat akun login lengkap dengan kata sandi untuk staf HUMAS/Admin, atau undang melalui email Google sekolah.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => {
                setProvisionMode('create');
                setFeedback(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                provisionMode === 'create'
                  ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Buat User &amp; Sandi
            </button>
            <button
              type="button"
              onClick={() => {
                setProvisionMode('email');
                setFeedback(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                provisionMode === 'email'
                  ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Undang Email Google
            </button>
            <button
              type="button"
              onClick={() => {
                setProvisionMode('uid');
                setFeedback(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                provisionMode === 'uid'
                  ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Via UID Langsung
            </button>
          </div>
        </div>

        <form onSubmit={handleAssignSubmit} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nama Lengkap Staf
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Contoh: Siti Rahma, S.Pd"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Email Login Staf
            </label>
            <input
              type="email"
              required
              maxLength={150}
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="humas@sekolah.sch.id"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          {provisionMode === 'uid' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Firebase Auth UID
              </label>
              <input
                type="text"
                required
                maxLength={128}
                value={uidInput}
                onChange={(e) => setUidInput(e.target.value)}
                placeholder="UID dari Firebase Auth"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>
          )}

          {(provisionMode === 'create' || provisionMode === 'uid') && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {provisionMode === 'create' ? 'Kata Sandi Awal' : 'Catatan Sandi (Opsional)'}
                </label>
                <button
                  type="button"
                  onClick={generateRandomPassword}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0284C7] hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Buat Otomatis</span>
                </button>
              </div>
              <div className="relative">
                <input
                  type={showCreatePass ? 'text' : 'password'}
                  required={provisionMode === 'create'}
                  minLength={6}
                  maxLength={128}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Min. 6 karakter"
                  className="w-full pl-3 pr-9 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowCreatePass((p) => !p)}
                  aria-label="Lihat/Sembunyikan sandi"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showCreatePass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Tetapkan Role
            </label>
            <select
              value={roleInput}
              onChange={(e) => setRoleInput(e.target.value as StaffRole)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="humas">Staf HUMAS Sekolah (humas)</option>
              <option value="admin">Admin Sekolah (admin)</option>
            </select>
          </div>

          <div className="flex items-end md:col-span-2 lg:col-span-1">
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#0F172A] dark:bg-[#0284C7] text-white text-xs font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer h-[38px]"
            >
              {provisionMode === 'create' ? (
                <UserPlus className="w-4 h-4" />
              ) : (
                <MailPlus className="w-4 h-4" />
              )}
              <span>
                {saving
                  ? 'Menyimpan...'
                  : provisionMode === 'create'
                    ? 'Buat Akun User'
                    : 'Simpan Role'}
              </span>
            </button>
          </div>
        </form>

        {feedback && (
          <p
            className={`mt-4 text-xs font-medium ${
              feedback.type === 'error'
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {feedback.text}
          </p>
        )}

        {/* Daftar Undangan Email Tertunda */}
        {roleInvites.length > 0 && (
          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
            <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">
              Undangan Email Menunggu Login Pertama ({roleInvites.length})
            </h4>
            <div className="space-y-2">
              {roleInvites.map((inv) => (
                <div
                  key={inv.email}
                  className="flex items-center justify-between gap-4 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-[#0F172A] dark:text-white">
                      {inv.name}
                    </span>{' '}
                    · <span className="font-mono text-slate-500">{inv.email}</span> ·{' '}
                    <span className="font-semibold text-[#0284C7] dark:text-sky-400">
                      {inv.role === 'admin' ? 'Admin Sekolah' : 'Staf HUMAS'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError('');
                      setDeleteTarget({
                        type: 'invite',
                        id: inv.email,
                        label: inv.email,
                        description: `Undangan role ${inv.role} untuk ${inv.name} akan dibatalkan.`,
                      });
                    }}
                    className="text-rose-600 hover:underline shrink-0 cursor-pointer"
                  >
                    Batalkan
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 4. Daftar Akun Terdaftar, Sandi Terlihat Admin, & Kontrol Role */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserCog className="w-4 h-4 text-[#0284C7]" />
            <div>
              <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-white">
                Daftar User &amp; Sandi Awal (Khusus Admin)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Hanya Admin Sekolah yang dapat melihat, menyalin, mengubah role, atau menghapus akun pengguna.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {staffAccounts.length} akun
          </span>
        </div>

        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <tr>
              <th className="px-5 py-3.5 font-semibold">Nama &amp; Email</th>
              <th className="px-5 py-3.5 font-semibold">Sandi Awal (Admin)</th>
              <th className="px-5 py-3.5 font-semibold">Role</th>
              <th className="px-5 py-3.5 font-semibold">Status</th>
              <th className="px-5 py-3.5 font-semibold text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {staffAccounts.map((acc) => {
              const isRootAdmin = acc.email === PRIMARY_ADMIN_EMAIL;
              const isSelf = acc.uid === user?.uid;
              const cred = adminCredentials[acc.uid];
              const isShown = Boolean(visiblePasswords[acc.uid]);

              return (
                <tr key={acc.uid} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-4">
                    <p className="font-semibold text-[#0F172A] dark:text-white">
                      {acc.name} {isRootAdmin && '(Admin Utama)'}
                    </p>
                    <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {acc.email}
                    </p>
                  </td>

                  <td className="px-5 py-4">
                    {cred?.initialPassword ? (
                      <div className="flex items-center gap-2">
                        <code className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-xs font-mono text-[#0F172A] dark:text-slate-100">
                          {isShown ? cred.initialPassword : '••••••••'}
                        </code>
                        <button
                          type="button"
                          onClick={() =>
                            setVisiblePasswords((prev) => ({
                              ...prev,
                              [acc.uid]: !prev[acc.uid],
                            }))
                          }
                          aria-label={isShown ? 'Sembunyikan sandi' : 'Lihat sandi'}
                          className="p-1 rounded text-slate-500 hover:text-[#0284C7] cursor-pointer"
                        >
                          {isShown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyCredentials(acc, cred.initialPassword)}
                          aria-label={`Salin kredensial ${acc.email}`}
                          className="p-1 rounded text-slate-500 hover:text-[#0284C7] cursor-pointer"
                        >
                          {copiedUid === acc.uid ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">
                        Login Google / belum dicatat
                      </span>
                    )}
                  </td>

                  <td className="px-5 py-4">
                    <select
                      value={acc.role}
                      disabled={isRootAdmin || isSelf}
                      aria-label={`Ubah role untuk ${acc.email}`}
                      onChange={(e) =>
                        updateStaffAccount(acc.uid, {
                          name: acc.name,
                          role: e.target.value as StaffRole,
                          isActive: acc.isActive,
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold disabled:opacity-60 cursor-pointer"
                    >
                      <option value="humas">Staf HUMAS (humas)</option>
                      <option value="admin">Admin Sekolah (admin)</option>
                    </select>
                  </td>

                  <td className="px-5 py-4">
                    <button
                      type="button"
                      disabled={isRootAdmin || isSelf}
                      onClick={() =>
                        updateStaffAccount(acc.uid, {
                          name: acc.name,
                          role: acc.role,
                          isActive: !acc.isActive,
                        })
                      }
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold disabled:opacity-60 cursor-pointer ${
                        acc.isActive
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {acc.isActive ? (
                        <>
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Aktif</span>
                        </>
                      ) : (
                        <>
                          <UserX className="w-3.5 h-3.5" />
                          <span>Nonaktif</span>
                        </>
                      )}
                    </button>
                  </td>

                  <td className="px-5 py-4 text-right">
                    {isRootAdmin || isSelf ? (
                      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>Terlindungi</span>
                      </span>
                    ) : (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(acc)}
                          aria-label={`Ubah user ${acc.name}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0284C7] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError('');
                            setDeleteTarget({
                              type: 'staff',
                              id: acc.uid,
                              label: `${acc.name} (${acc.email})`,
                              description:
                                'Akun akan langsung kehilangan akses masuk ke Portal Admin/HUMAS dan catatan sandinya akan dihapus.',
                            });
                          }}
                          aria-label={`Hapus user ${acc.email}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* MODAL EDIT USER & CATATAN SANDI */}
      {editingAccount && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
          onClick={() => !editSaving && setEditingAccount(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
                  Edit User &amp; Sandi
                </h3>
                <p className="text-xs font-mono text-slate-500 mt-0.5">
                  {editingAccount.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingAccount(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Role</label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as StaffRole)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option value="humas">Staf HUMAS</option>
                    <option value="admin">Admin Sekolah</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Status Akun</label>
                  <select
                    value={editActive ? 'aktif' : 'nonaktif'}
                    onChange={(e) => setEditActive(e.target.value === 'aktif')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option value="aktif">Aktif</option>
                    <option value="nonaktif">Nonaktif</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Catatan Sandi Awal (Terlihat Admin)
                </label>
                <input
                  type="text"
                  minLength={6}
                  maxLength={128}
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="Isi min. 6 karakter untuk mencatat sandi"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                />
                <button
                  type="button"
                  onClick={() => handleSendResetForUser(editingAccount.email)}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7] hover:underline cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Kirim Email Reset Sandi Resmi ke Staf</span>
                </button>
              </div>

              {editMsg && (
                <p className="text-xs font-medium text-[#0284C7] dark:text-sky-400">{editMsg}</p>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingAccount(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="px-4 py-2 rounded-lg bg-[#0F172A] dark:bg-[#0284C7] text-white text-xs font-semibold cursor-pointer"
                >
                  {editSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* KONFIRMASI HAPUS USER / UNDANGAN / PENOLAKAN */}
      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title={
          deleteTarget?.type === 'staff'
            ? 'Hapus Akses User'
            : deleteTarget?.type === 'invite'
              ? 'Batalkan Undangan Role'
              : 'Tolak Permintaan Akses'
        }
        itemName={deleteTarget?.label || ''}
        description={deleteTarget?.description}
        loading={deleting}
        error={deleteError}
        confirmLabel={
          deleteTarget?.type === 'reject' ? 'Ya, Tolak' : 'Ya, Hapus'
        }
        onConfirm={executeConfirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
};
