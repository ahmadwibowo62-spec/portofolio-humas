import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Lock,
  MailPlus,
  Pencil,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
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
    isPrimaryAdmin,
    staffAccounts,
    adminCredentials,
    roleInvites,
    roleRequests,
    createStaffUserByAdmin,
    inviteStaffByEmail,
    assignStaffAuto,
    updateStaffAccount,
    updateStaffCredential,
    deleteStaffCredential,
    requestPasswordReset,
    removeStaffAccount,
    revokeRoleInvite,
    approveRoleRequest,
    rejectRoleRequest,
    deleteRoleRequest,
    spreadsheetUrl,
    sheetSyncing,
    syncAllStaffToSpreadsheet,
  } = useHumas();

  const [provisionMode, setProvisionMode] = useState<'create' | 'email' | 'uid'>(
    isGoogleHostedStarterProject ? 'email' : 'create'
  );
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showCreatePass, setShowCreatePass] = useState(true);
  const [uidInput, setUidInput] = useState('');
  const [manualUidMode, setManualUidMode] = useState(false);
  const [roleInput, setRoleInput] = useState<StaffRole>('humas');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  // Filter & Search users
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | StaffRole>('all');

  // Per-row & global password visibility & copy feedback
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});
  const [showAllPasswords, setShowAllPasswords] = useState(false);
  const [copiedUid, setCopiedUid] = useState<string | null>(null);

  // Dedicated "Lihat Sandi" Modal state
  const [inspectingAccount, setInspectingAccount] = useState<StaffAccount | null>(null);
  const [inspectPassVisible, setInspectPassVisible] = useState(true);
  const [inspectNewPassword, setInspectNewPassword] = useState('');
  const [inspectMsg, setInspectMsg] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [inspectSaving, setInspectSaving] = useState(false);

  // Edit User & Role Modal
  const [editingAccount, setEditingAccount] = useState<StaffAccount | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<StaffRole>('humas');
  const [editActive, setEditActive] = useState(true);
  const [editPassword, setEditPassword] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editMsg, setEditMsg] = useState('');

  // Confirm Delete Dialog
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'staff' | 'invite' | 'reject' | 'delete_request';
    id: string;
    email?: string;
    label: string;
    description: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const pendingRequests = roleRequests.filter((r) => r.status === 'Menunggu');
  const processedRequests = roleRequests.filter((r) => r.status !== 'Menunggu');

  const filteredAccounts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return staffAccounts.filter((acc) => {
      if (roleFilter !== 'all' && acc.role !== roleFilter) return false;
      if (!q) return true;
      return (
        acc.name.toLowerCase().includes(q) ||
        acc.email.toLowerCase().includes(q) ||
        acc.uid.toLowerCase().includes(q)
      );
    });
  }, [staffAccounts, searchTerm, roleFilter]);

  const toggleShowAllPasswords = () => {
    const next = !showAllPasswords;
    setShowAllPasswords(next);
    const updated: Record<string, boolean> = {};
    staffAccounts.forEach((acc) => {
      updated[acc.uid] = next;
    });
    setVisiblePasswords(updated);
  };

  const generateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#';
    let pass = 'Humas';
    for (let i = 0; i < 6; i++) {
      pass += chars[Math.floor(Math.random() * chars.length)];
    }
    setPasswordInput(pass);
    setShowCreatePass(true);
  };

  const knownUidDirectory = useMemo(() => {
    const byEmail = new Map<
      string,
      { uid: string; email: string; name: string; source: 'aktif' | 'permintaan' }
    >();
    staffAccounts.forEach((acc) => {
      const cleanEmail = acc.email.trim().toLowerCase();
      if (cleanEmail && cleanEmail !== PRIMARY_ADMIN_EMAIL) {
        byEmail.set(cleanEmail, {
          uid: acc.uid,
          email: cleanEmail,
          name: acc.name,
          source: 'aktif',
        });
      }
    });
    roleRequests.forEach((req) => {
      const cleanEmail = req.email.trim().toLowerCase();
      if (cleanEmail && cleanEmail !== PRIMARY_ADMIN_EMAIL && !byEmail.has(cleanEmail)) {
        byEmail.set(cleanEmail, {
          uid: req.uid,
          email: cleanEmail,
          name: req.name,
          source: 'permintaan',
        });
      }
    });
    return Array.from(byEmail.values());
  }, [staffAccounts, roleRequests]);

  const autoMatchedEntry = useMemo(() => {
    const cleanEmail = emailInput.trim().toLowerCase();
    if (!cleanEmail) return null;
    return knownUidDirectory.find((item) => item.email === cleanEmail) || null;
  }, [emailInput, knownUidDirectory]);

  const resolvedAutoUid = manualUidMode
    ? uidInput.trim()
    : autoMatchedEntry?.uid || '';

  const handleEmailChange = (val: string) => {
    setEmailInput(val);
    const clean = val.trim().toLowerCase();
    const match = knownUidDirectory.find((item) => item.email === clean);
    if (match && !nameInput.trim()) {
      setNameInput(match.name);
    }
  };

  const handleQuickPickKnownUser = (selectedEmail: string) => {
    const match = knownUidDirectory.find((item) => item.email === selectedEmail);
    if (!match) return;
    setEmailInput(match.email);
    setNameInput(match.name);
    setManualUidMode(false);
    setUidInput('');
  };

  const [staffSyncFeedback, setStaffSyncFeedback] = useState<string>('');

  const handleSyncStaffNow = async () => {
    setStaffSyncFeedback('');
    const ok = await syncAllStaffToSpreadsheet();
    setStaffSyncFeedback(
      ok
        ? 'Seluruh daftar user (aktif, undangan Google, & permintaan) berhasil disinkronkan ke sheet 05_Daftar_Staf_Role.'
        : 'Gagal menyinkronkan ke Spreadsheet. Pastikan Code.gs terbaru sudah di-deploy di Pengaturan & Integrasi.'
    );
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      const roleLabel = roleInput === 'admin' ? 'Admin Sekolah' : 'Staf HUMAS';
      const cleanEmail = emailInput.trim().toLowerCase();
      if (provisionMode === 'create') {
        const res = await createStaffUserByAdmin(
          nameInput,
          emailInput,
          passwordInput,
          roleInput
        );
        if (res.mode === 'created_auth') {
          setFeedback({
            type: 'ok',
            text: `Akun ${nameInput} (${cleanEmail}) berhasil dibuat otomatis (UID: ${res.uid}) dengan role ${roleLabel} dan tercatat ke Google Spreadsheet. Sandi tersimpan di menu Lihat Sandi.`,
          });
        } else if (res.mode === 'linked_existing') {
          setFeedback({
            type: 'ok',
            text: `Akun ${nameInput} (${cleanEmail}) sudah terdaftar sebelumnya dan langsung ditetapkan sebagai ${roleLabel} serta disinkronkan ke Spreadsheet.`,
          });
        } else {
          setFeedback({
            type: 'ok',
            text: `Staf ${nameInput} (${cleanEmail}) berhasil ditambahkan sebagai ${roleLabel} & terekam di Google Spreadsheet! Karena proyek Firebase ini memakai Login Google Sekolah, staf langsung masuk menggunakan tombol "Masuk Cepat dengan Google Sekolah" tanpa sandi terpisah.`,
          });
        }
      } else if (provisionMode === 'email') {
        await inviteStaffByEmail(emailInput, nameInput, roleInput);
        setFeedback({
          type: 'ok',
          text: `Staf ${nameInput} (${cleanEmail}) berhasil ditambahkan dengan role ${roleLabel} dan disinkronkan ke Google Spreadsheet. Staf dapat langsung login dengan Google Sekolah (UID aktif otomatis).`,
        });
      } else {
        const result = await assignStaffAuto({
          email: emailInput,
          name: nameInput,
          role: roleInput,
          uid: manualUidMode ? uidInput : undefined,
          password: passwordInput,
        });
        if (result.mode === 'uid_linked') {
          setFeedback({
            type: 'ok',
            text: `Role ${roleLabel} untuk ${nameInput} berhasil ditetapkan dengan UID otomatis (${result.uid}).`,
          });
        } else if (result.mode === 'created_auth') {
          setFeedback({
            type: 'ok',
            text: `Akun ${nameInput} berhasil dibuat dengan UID otomatis (${result.uid}) dan role ${roleLabel}.`,
          });
        } else {
          setFeedback({
            type: 'ok',
            text: `Email ${emailInput.trim().toLowerCase()} belum pernah login sehingga undangan role ${roleLabel} disimpan. Firebase Auth UID akan tertaut otomatis saat staf login pertama kali.`,
          });
        }
      }
      setNameInput('');
      setEmailInput('');
      setPasswordInput('');
      setUidInput('');
      setManualUidMode(false);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan pengguna.',
      });
    } finally {
      setSaving(false);
    }
  };

  const openInspectPasswordModal = (acc: StaffAccount) => {
    setInspectingAccount(acc);
    setInspectPassVisible(true);
    setInspectNewPassword(adminCredentials[acc.uid]?.initialPassword || '');
    setInspectMsg(null);
  };

  const handleSaveInspectPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectingAccount) return;
    setInspectSaving(true);
    setInspectMsg(null);
    try {
      await updateStaffCredential(
        inspectingAccount.uid,
        inspectingAccount.email,
        inspectNewPassword.trim()
      );
      setInspectMsg({
        type: 'ok',
        text: 'Catatan sandi awal berhasil diperbarui dan hanya dapat dilihat oleh Admin.',
      });
    } catch (err) {
      setInspectMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan catatan sandi.',
      });
    } finally {
      setInspectSaving(false);
    }
  };

  const handleClearInspectPassword = async () => {
    if (!inspectingAccount) return;
    setInspectSaving(true);
    setInspectMsg(null);
    try {
      await deleteStaffCredential(inspectingAccount.uid);
      setInspectNewPassword('');
      setInspectMsg({
        type: 'ok',
        text: 'Catatan sandi awal telah dihapus dari arsip Admin.',
      });
    } catch (err) {
      setInspectMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menghapus catatan sandi.',
      });
    } finally {
      setInspectSaving(false);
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

  const handleSendResetForUser = async (email: string, inInspectModal = false) => {
    if (inInspectModal) {
      setInspectMsg(null);
    } else {
      setEditMsg('');
    }
    try {
      await requestPasswordReset(email);
      if (inInspectModal) {
        setInspectMsg({
          type: 'ok',
          text: `Tautan ubah kata sandi resmi telah dikirim ke ${email}.`,
        });
      } else {
        setEditMsg(`Tautan ubah sandi resmi telah dikirim ke ${email}.`);
      }
    } catch (err) {
      const text = err instanceof Error ? err.message : 'Gagal mengirim email reset sandi.';
      if (inInspectModal) {
        setInspectMsg({ type: 'error', text });
      } else {
        setEditMsg(text);
      }
    }
  };

  const handleCopyCredentials = async (acc: StaffAccount, pass?: string) => {
    const text = pass
      ? `Portal HumasLoka\nNama: ${acc.name}\nEmail: ${acc.email}\nRole: ${
          acc.role === 'admin' ? 'Admin Sekolah' : 'Staf HUMAS'
        }\nSandi Awal: ${pass}`
      : `Portal HumasLoka\nNama: ${acc.name}\nEmail: ${acc.email}\nRole: ${
          acc.role === 'admin' ? 'Admin Sekolah' : 'Staf HUMAS'
        }\nMetode Masuk: Akun Google Sekolah`;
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
        await removeStaffAccount(deleteTarget.id, deleteTarget.email);
      } else if (deleteTarget.type === 'invite') {
        await revokeRoleInvite(deleteTarget.id);
      } else if (deleteTarget.type === 'reject') {
        await rejectRoleRequest(deleteTarget.id);
      } else {
        await deleteRoleRequest(deleteTarget.id);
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
      {/* 1. Ringkasan Keamanan & Matriks Role */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-sky-50/50 dark:bg-sky-950/20 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-sky-100 dark:bg-sky-900/50 text-[#0284C7] dark:text-sky-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#0F172A] dark:text-white">
              Proteksi Role Admin &amp; Isolasi Kredensial Aktif
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
              Setiap role divalidasi oleh aturan keamanan database berdasarkan kecocokan UID dan email terverifikasi. Akun Admin Utama dilindungi permanen, menonaktifkan/menghapus user langsung memutus akses di server, dan arsip sandi hanya dapat dibuka oleh Admin aktif.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0F172A] dark:text-slate-200 shrink-0">
          <Lock className="w-3.5 h-3.5 text-[#0284C7]" />
          <span>{isPrimaryAdmin ? 'Mode Admin Utama' : 'Mode Admin Terverifikasi'}</span>
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center gap-2 text-[#0F172A] dark:text-white font-display font-bold text-base">
            <Shield className="w-4 h-4 text-[#0284C7]" />
            <span>Admin Sekolah (`admin`)</span>
          </div>
          <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Mengelola seluruh user, menetapkan dan mencabut role HUMAS/Admin, mengakses menu Lihat Sandi &amp; Hapus User, menyetujui permintaan akses, serta mengatur integrasi Google Drive.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center gap-2 text-[#0F172A] dark:text-white font-display font-bold text-base">
            <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Staf HUMAS Sekolah (`humas`)</span>
          </div>
          <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Mengelola dokumen MoU, galeri dokumentasi, bukti publikasi media, dan kotak masuk mitra sesuai role aktif, tanpa akses ke Pengaturan User, menu Lihat Sandi, atau Penghapusan User.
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
                setProvisionMode('email');
                setFeedback(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                provisionMode === 'email'
                  ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Tambah Staf (Login Google)
            </button>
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
                setProvisionMode('uid');
                setFeedback(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                provisionMode === 'uid'
                  ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Auto UID / Sinkronisasi
            </button>
          </div>
        </div>

        {provisionMode === 'create' && isGoogleHostedStarterProject && (
          <div className="mb-4 rounded-xl border border-sky-200 dark:border-sky-900/60 bg-sky-50/70 dark:bg-sky-950/30 px-4 py-3 text-xs text-sky-900 dark:text-sky-200 leading-relaxed">
            <strong>Info Login Praktis:</strong> Pada proyek Firebase bawaan ini, provider sandi terpisah tidak aktif sehingga saat Anda menyimpan user, sistem otomatis mendaftarkannya sebagai akun <strong>Login Google Sekolah</strong> dan langsung merekapnya ke Google Spreadsheet. Staf cukup masuk memakai tombol <strong>Masuk Cepat dengan Google Sekolah</strong>.
          </div>
        )}

        {provisionMode === 'uid' && knownUidDirectory.length > 0 && (
          <div className="mb-4 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-col sm:flex-row sm:items-center gap-3">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0">
              Isi cepat dari akun terdaftar:
            </span>
            <select
              value={autoMatchedEntry?.email || ''}
              onChange={(e) => handleQuickPickKnownUser(e.target.value)}
              className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-[#0F172A] dark:text-slate-100"
            >
              <option value="">-- Pilih staf atau pemohon akses (UID otomatis terisi) --</option>
              {knownUidDirectory.map((item) => (
                <option key={item.uid} value={item.email}>
                  {item.name} ({item.email}) — {item.source === 'permintaan' ? 'Permintaan Akses' : 'Terdaftar'}
                </option>
              ))}
            </select>
          </div>
        )}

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
              onChange={(e) => handleEmailChange(e.target.value)}
              placeholder="humas@sekolah.sch.id"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          {provisionMode === 'uid' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Firebase Auth UID
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setManualUidMode((prev) => !prev);
                    setUidInput('');
                  }}
                  className="text-[11px] font-semibold text-[#0284C7] hover:underline cursor-pointer"
                >
                  {manualUidMode ? 'Gunakan Otomatis' : 'Isi Manual'}
                </button>
              </div>
              {manualUidMode ? (
                <input
                  type="text"
                  required
                  maxLength={128}
                  value={uidInput}
                  onChange={(e) => setUidInput(e.target.value)}
                  placeholder="Tempel UID Firebase Auth"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                />
              ) : (
                <div
                  className={`w-full px-3 py-2 rounded-lg border text-xs font-mono truncate h-[38px] flex items-center ${
                    resolvedAutoUid
                      ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400'
                  }`}
                  title={resolvedAutoUid || 'UID otomatis terisi dari email atau saat login pertama'}
                >
                  {resolvedAutoUid
                    ? `Auto: ${resolvedAutoUid}`
                    : 'Otomatis (dari Email / Login Pertama)'}
                </div>
              )}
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
                    className="inline-flex items-center gap-1 text-rose-600 hover:underline shrink-0 cursor-pointer font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Undangan</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 4. Daftar Akun Terdaftar, Menu Lihat Sandi, & Aksi Hapus User */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <UserCog className="w-5 h-5 text-[#0284C7] shrink-0" />
            <div>
              <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-white">
                Daftar Pengguna, Menu Lihat Sandi &amp; Hapus User
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Kelola hak akses Admin/HUMAS, lihat atau catat sandi awal staf, serta hapus akses user yang tidak aktif.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={sheetSyncing}
              onClick={handleSyncStaffNow}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{sheetSyncing ? 'Menyinkronkan...' : 'Rekap User ke Spreadsheet'}</span>
            </button>
            {spreadsheetUrl && (
              <a
                href={spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0F172A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span>Buka Sheet</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={toggleShowAllPasswords}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0F172A] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              {showAllPasswords ? (
                <EyeOff className="w-3.5 h-3.5 text-[#0284C7]" />
              ) : (
                <Eye className="w-3.5 h-3.5 text-[#0284C7]" />
              )}
              <span>{showAllPasswords ? 'Sembunyikan Semua Sandi' : 'Lihat Semua Sandi'}</span>
            </button>
            <span className="text-xs font-mono tabular-nums text-slate-500 px-2">
              {filteredAccounts.length} / {staffAccounts.length} user
            </span>
          </div>
        </div>

        {staffSyncFeedback && (
          <div className="px-6 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-medium text-[#0284C7] dark:text-sky-400">
            {staffSyncFeedback}
          </div>
        )}

        {/* Search & Role Filter Bar */}
        <div className="px-6 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari nama, email, atau UID pengguna..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-[#0F172A] dark:text-white"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | StaffRole)}
            aria-label="Filter role pengguna"
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-[#0F172A] dark:text-white"
          >
            <option value="all">Semua Role</option>
            <option value="admin">Admin Sekolah (admin)</option>
            <option value="humas">Staf HUMAS (humas)</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Nama &amp; Email</th>
                <th className="px-5 py-3.5 font-semibold">Menu Lihat Sandi</th>
                <th className="px-5 py-3.5 font-semibold">Role</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 font-semibold text-right">Aksi User</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    Tidak ada pengguna yang cocok dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                filteredAccounts.map((acc) => {
                  const isRootAdmin = acc.email === PRIMARY_ADMIN_EMAIL;
                  const isSelf = acc.uid === user?.uid;
                  const isPeerAdminLocked = acc.role === 'admin' && !isPrimaryAdmin;
                  const canManageTarget = !isRootAdmin && !isSelf && !isPeerAdminLocked;
                  const cred = adminCredentials[acc.uid];
                  const isShown = Boolean(visiblePasswords[acc.uid]);

                  return (
                    <tr key={acc.uid} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-[#0F172A] dark:text-white">
                          {acc.name} {isRootAdmin && '(Admin Utama)'} {isSelf && !isRootAdmin && '(Anda)'}
                        </p>
                        <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                          {acc.email}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        {cred?.initialPassword ? (
                          <div className="flex flex-wrap items-center gap-1.5">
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
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[#0284C7] hover:text-[#0284C7] cursor-pointer"
                            >
                              {isShown ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                              <span>{isShown ? 'Tutup' : 'Lihat Sandi'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopyCredentials(acc, cred.initialPassword)}
                              aria-label={`Salin kredensial ${acc.email}`}
                              className="p-1.5 rounded-md text-slate-500 hover:text-[#0284C7] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              {copiedUid === acc.uid ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openInspectPasswordModal(acc)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-[#0284C7] hover:text-[#0284C7] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Lihat Sandi / Catat</span>
                          </button>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <select
                          value={acc.role}
                          disabled={!canManageTarget}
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
                          disabled={!canManageTarget}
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
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openInspectPasswordModal(acc)}
                            aria-label={`Lihat sandi ${acc.name}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#0284C7] hover:text-[#0284C7] cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>Lihat Sandi</span>
                          </button>

                          {!canManageTarget ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 text-xs text-slate-400">
                              <ShieldAlert className="w-3.5 h-3.5" />
                              <span>{isPeerAdminLocked ? 'Khusus Admin Utama' : 'Terlindungi'}</span>
                            </span>
                          ) : (
                            <>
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
                                    email: acc.email,
                                    label: `${acc.name} (${acc.email})`,
                                    description:
                                      'Akun akan langsung kehilangan seluruh akses Portal Admin/HUMAS dan catatan sandi serta undangannya akan dihapus permanen.',
                                  });
                                }}
                                aria-label={`Hapus user ${acc.email}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/60 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Hapus User</span>
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Riwayat Permintaan Akses (Disetujui / Ditolak) agar Admin dapat membersihkan data */}
      {processedRequests.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-white">
              Riwayat Permintaan Akses ({processedRequests.length})
            </h3>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {processedRequests.map((req) => (
              <div
                key={req.uid}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div>
                  <span className="font-semibold text-[#0F172A] dark:text-white">{req.name}</span>{' '}
                  · <span className="font-mono text-slate-500">{req.email}</span> ·{' '}
                  <span
                    className={`font-semibold ${
                      req.status === 'Disetujui'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {req.status}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteError('');
                    setDeleteTarget({
                      type: 'delete_request',
                      id: req.uid,
                      label: `${req.name} (${req.email})`,
                      description: 'Riwayat permintaan akses ini akan dihapus dari daftar Admin.',
                    });
                  }}
                  className="inline-flex items-center gap-1 text-rose-600 hover:underline font-semibold cursor-pointer self-start sm:self-auto"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Riwayat</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL MENU LIHAT SANDI & DETAIL KREDENSIAL */}
      {inspectingAccount && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu Lihat Sandi Pengguna"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
          onClick={() => !inspectSaving && setInspectingAccount(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-900/60 flex items-center justify-center text-[#0284C7] dark:text-sky-400 shrink-0">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-white">
                    Menu Lihat Sandi Pengguna
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Hanya dapat diakses oleh Admin Sekolah aktif.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={inspectSaving}
                onClick={() => setInspectingAccount(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Nama Pengguna</span>
                <span className="font-semibold text-[#0F172A] dark:text-white text-right">
                  {inspectingAccount.name}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Email Login</span>
                <span className="font-mono text-[#0F172A] dark:text-white text-right">
                  {inspectingAccount.email}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Role &amp; Status</span>
                <span className="font-semibold text-[#0284C7] dark:text-sky-400 text-right">
                  {inspectingAccount.role === 'admin' ? 'Admin Sekolah' : 'Staf HUMAS'} ·{' '}
                  {inspectingAccount.isActive ? 'Aktif' : 'Nonaktif'}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                <span className="text-slate-500 block mb-1.5">Sandi Awal Tercatat</span>
                {adminCredentials[inspectingAccount.uid]?.initialPassword ? (
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <code className="font-mono text-sm font-semibold text-[#0F172A] dark:text-white select-all">
                      {inspectPassVisible
                        ? adminCredentials[inspectingAccount.uid].initialPassword
                        : '••••••••••••'}
                    </code>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setInspectPassVisible((v) => !v)}
                        className="p-1.5 rounded text-slate-500 hover:text-[#0284C7] cursor-pointer"
                        aria-label="Tampilkan atau sembunyikan sandi"
                      >
                        {inspectPassVisible ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyCredentials(
                            inspectingAccount,
                            adminCredentials[inspectingAccount.uid].initialPassword
                          )
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#0284C7] text-white text-[11px] font-semibold cursor-pointer"
                      >
                        {copiedUid === inspectingAccount.uid ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedUid === inspectingAccount.uid ? 'Tersalin' : 'Salin'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Belum ada catatan sandi lokal (pengguna masuk via Google Sekolah atau belum dicatat).
                  </p>
                )}
              </div>
            </div>

            <form onSubmit={handleSaveInspectPassword} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Simpan / Perbarui Catatan Sandi Awal (Min. 6 Karakter)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    minLength={6}
                    maxLength={128}
                    value={inspectNewPassword}
                    onChange={(e) => setInspectNewPassword(e.target.value)}
                    placeholder="Masukkan catatan sandi awal"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                  />
                  <button
                    type="submit"
                    disabled={inspectSaving}
                    className="px-3.5 py-2 rounded-lg bg-[#0F172A] dark:bg-[#0284C7] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {inspectSaving ? 'Menyimpan...' : 'Simpan'}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleSendResetForUser(inspectingAccount.email, true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7] hover:underline cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Kirim Email Reset Sandi</span>
                </button>

                {adminCredentials[inspectingAccount.uid]?.initialPassword && (
                  <button
                    type="button"
                    disabled={inspectSaving}
                    onClick={handleClearInspectPassword}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Catatan Sandi</span>
                  </button>
                )}
              </div>
            </form>

            {inspectMsg && (
              <p
                className={`text-xs font-medium ${
                  inspectMsg.type === 'error'
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {inspectMsg.text}
              </p>
            )}
          </div>
        </div>
      )}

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

      {/* KONFIRMASI HAPUS USER / UNDANGAN / PENOLAKAN / RIWAYAT */}
      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title={
          deleteTarget?.type === 'staff'
            ? 'Hapus User Secara Permanen?'
            : deleteTarget?.type === 'invite'
              ? 'Batalkan & Hapus Undangan Role?'
              : deleteTarget?.type === 'delete_request'
                ? 'Hapus Riwayat Permintaan Akses?'
                : 'Tolak Permintaan Akses?'
        }
        itemName={deleteTarget?.label || ''}
        description={deleteTarget?.description}
        loading={deleting}
        error={deleteError}
        confirmLabel={
          deleteTarget?.type === 'reject'
            ? 'Ya, Tolak'
            : deleteTarget?.type === 'staff'
              ? 'Ya, Hapus User'
              : 'Ya, Hapus'
        }
        onConfirm={executeConfirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
};
