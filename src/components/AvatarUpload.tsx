import { useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import { removeAdminAvatar, uploadAdminAvatar } from '../services/storageService';
import type { AdminUserPublic } from '../types';
import { safeHttpUrl } from '../utils/format';

interface AvatarUploadProps {
  targetUser: AdminUserPublic;
  actor: AdminUserPublic;
  onUpdated: (avatarUrl: string, avatarPath: string) => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AvatarUpload({
  targetUser,
  actor,
  onUpdated,
  onSuccess,
  onError,
}: AvatarUploadProps) {
  const [busy, setBusy] = useState(false);
  const previewUrl = safeHttpUrl(targetUser.avatarUrl);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusy(true);
    try {
      const result = await uploadAdminAvatar(
        targetUser.adminId,
        file,
        actor,
        targetUser.avatarPath || undefined
      );
      onUpdated(result.avatarUrl, result.avatarPath);
      onSuccess(`Foto profil ${targetUser.fullName} berhasil diperbarui.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mengunggah foto profil.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    if (!targetUser.avatarPath && !targetUser.avatarUrl) return;
    setBusy(true);
    try {
      await removeAdminAvatar(targetUser.adminId, targetUser.avatarPath, actor);
      onUpdated('', '');
      onSuccess(`Foto profil ${targetUser.fullName} dihapus.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menghapus foto profil.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-4">
      {previewUrl ? (
        <img
          src={previewUrl}
          alt={targetUser.fullName}
          className="h-14 w-14 rounded-full border border-[#E5E5E5] object-cover dark:border-[#333333]"
        />
      ) : (
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#D71920]/10 font-display text-lg font-bold text-[#D71920] dark:bg-[#EF4444]/15 dark:text-[#EF4444]">
          {targetUser.fullName.slice(0, 1).toUpperCase()}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333]">
          <Camera className="h-3.5 w-3.5" />
          {busy ? 'Menyimpan...' : previewUrl ? 'Ganti Foto' : 'Unggah Foto'}
          <input
            type="file"
            className="hidden"
            disabled={busy}
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
          />
        </label>

        {previewUrl && (
          <button
            type="button"
            disabled={busy}
            onClick={handleRemove}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D71920]/40 bg-white px-2.5 py-1.5 text-xs font-medium text-[#D71920] hover:bg-[#D71920]/10 disabled:opacity-50 dark:border-[#EF4444]/40 dark:bg-[#1B1B1B] dark:text-[#EF4444]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Hapus
          </button>
        )}
      </div>
    </div>
  );
}
