import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Moon,
  Sun,
  Monitor,
  Lock,
  LogOut,
  Camera,
  Mail,
  Briefcase,
  CalendarDays,
  ShieldCheck,
  Check,
  KeyRound,
  UserRound,
  Palette,
  Loader2,
  type LucideIcon,
} from 'lucide-react';
import { Seo } from '@/components/common/Seo';
import { Card } from '@/components/ui/Card';
import { Avatar } from '@/components/ui/Avatar';
import { Input } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useAvatar } from '@/hooks/useAvatar';
import { useStaffPermissions } from '@/hooks/useStaff';
import { authService } from '@/services/authService';
import { getFriendlyErrorMessage } from '@/lib/firebaseErrors';
import { PERMISSION_KEYS, PERMISSION_LABELS } from '@/lib/staffPermissions';
import { cn, formatDate } from '@/lib/utils';

const THEME_OPTIONS = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
] as const;

/** Section header shared by every card on this page — icon tile + title + optional one-line hint. */
function SectionHeader({ icon: Icon, title, hint, action }: { icon: LucideIcon; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-acc-primary/10 text-acc-primary">
          <Icon size={17} />
        </div>
        <div>
          <h2 className="text-base font-bold text-acc-text dark:text-white">{title}</h2>
          {hint && <p className="mt-0.5 text-xs text-acc-text-secondary">{hint}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

/** Read-only detail row — used for values the Admin controls (email, role), so they read as
 *  information rather than as disabled form fields the user might try to edit. */
function InfoRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-acc-bg px-4 py-3 dark:bg-surface-dark">
      <Icon size={16} className="shrink-0 text-acc-text-secondary" />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium uppercase tracking-wide text-acc-text-secondary">{label}</p>
        <p className="truncate text-sm font-medium text-acc-text dark:text-white">{value}</p>
      </div>
      <Lock size={13} className="shrink-0 text-primary-300" aria-label="Managed by your admin" />
    </div>
  );
}

/** A staff account's own profile — deliberately scoped to identity/appearance/password only.
 *  No Danger Zone (account deletion is Admin-only, via removeStaff) and no push-notification
 *  opt-in (out of scope for the product-management-only Staff role). Permissions are shown
 *  read-only so staff can see what they're allowed to do; only the Admin can change them.
 *
 *  Layout: one column on phones (and in the Android app) with the editable sections first;
 *  on large screens a two-column layout with access/appearance on the left. */
export function StaffProfilePage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const { avatarUrl, uploadAvatar, isUploading } = useAvatar();
  const { themePreference, setThemePreference } = useTheme();
  const { data: permissions, isLoading: isLoadingPermissions } = useStaffPermissions();

  const [fullName, setFullName] = useState(user?.full_name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [isEditingPassword, setIsEditingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const grantedKeys = useMemo(() => PERMISSION_KEYS.filter((key) => permissions?.[key]), [permissions]);

  if (!user) return null;

  const roleLabel = user.store_name ? `Staff · ${user.store_name}` : 'Staff';
  const isProfileDirty = fullName.trim() !== (user.full_name ?? '') || phone.trim() !== (user.phone ?? '');
  const passwordMismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;
  const passwordTooShort = newPassword.length > 0 && newPassword.length < 8;

  const handleSaveProfile = async () => {
    if (!fullName.trim()) {
      toast.error('Name cannot be empty');
      return;
    }
    setIsSavingProfile(true);
    try {
      await authService.updateProfile(user.id, { full_name: fullName.trim(), phone: phone.trim() || null });
      toast.success('Profile updated');
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error, 'Could not update profile'));
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleResetProfile = () => {
    setFullName(user.full_name ?? '');
    setPhone(user.phone ?? '');
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      await uploadAvatar(file);
      toast.success('Profile photo updated');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update photo');
    }
  };

  const closePasswordForm = () => {
    setIsEditingPassword(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
  };

  const handleChangePassword = async () => {
    if (!currentPassword) {
      toast.error('Enter your current password');
      return;
    }
    if (newPassword.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    setIsSavingPassword(true);
    try {
      await authService.changeOwnPassword(currentPassword, newPassword);
      toast.success('Password updated');
      closePasswordForm();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update password');
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Seo title="Profile" />

      <div className="hidden md:block">
        <h1 className="text-2xl font-bold text-acc-text dark:text-white">Profile</h1>
        <p className="mt-1 text-sm text-acc-text-secondary">Manage your personal details, password and app appearance.</p>
      </div>

      {/* Identity hero */}
      <Card hover={false} className="overflow-hidden p-0">
        <div className="relative h-24 bg-gradient-to-r from-acc-primary via-orange-500 to-amber-400 md:h-28">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_-20%,rgba(255,255,255,0.35),transparent_55%)]" />
        </div>
        <div className="flex flex-col items-center gap-4 px-5 pb-6 text-center md:flex-row md:items-end md:px-8 md:text-left">
          <label
            className="relative -mt-12 cursor-pointer rounded-full ring-4 ring-white focus-within:ring-acc-primary md:-mt-14 dark:ring-card-dark"
            aria-label="Change profile photo"
          >
            <Avatar src={avatarUrl} name={user.full_name} size="xl" className="h-24 w-24 text-3xl md:h-28 md:w-28" />
            {/* Always-visible camera badge — a hover-only overlay is undiscoverable on touch screens. */}
            <span className="absolute bottom-0.5 right-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-acc-primary text-white shadow-md ring-2 ring-white dark:ring-card-dark">
              {isUploading ? <Loader2 size={15} className="animate-spin" /> : <Camera size={15} />}
            </span>
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={handleAvatarChange} disabled={isUploading} />
          </label>

          <div className="min-w-0 flex-1 md:pb-1">
            <h2 className="truncate text-xl font-bold text-acc-text md:text-2xl dark:text-white">{user.full_name}</h2>
            <p className="truncate text-sm text-acc-text-secondary">{user.email}</p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 md:justify-start">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-acc-primary/10 px-3 py-1 text-xs font-semibold text-acc-primary">
                <Briefcase size={12} /> {roleLabel}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Active
              </span>
              {user.created_at && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-acc-bg px-3 py-1 text-xs font-medium text-acc-text-secondary dark:bg-surface-dark">
                  <CalendarDays size={12} /> Since {formatDate(user.created_at)}
                </span>
              )}
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Editable sections — first on mobile, right-hand 2/3 on desktop */}
        <div className="space-y-6 lg:order-2 lg:col-span-2">
          <Card hover={false}>
            <SectionHeader icon={UserRound} title="Personal Details" hint="This is how you appear to your admin and team." />
            <div className="grid gap-4 md:grid-cols-2">
              <Input floating label="Full Name" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
              <Input
                floating
                label="Phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <InfoRow icon={Mail} label="Email" value={user.email} />
              <InfoRow icon={Briefcase} label="Role" value={roleLabel} />
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-acc-text-secondary">
              <Lock size={11} /> Email and role are managed by your admin.
            </p>
            <div className="mt-5 flex flex-col-reverse gap-3 border-t border-acc-border pt-4 sm:flex-row sm:justify-end dark:border-primary-700">
              {isProfileDirty && (
                <Button variant="ghost" onClick={handleResetProfile} disabled={isSavingProfile}>
                  Discard
                </Button>
              )}
              <Button variant="account" onClick={handleSaveProfile} isLoading={isSavingProfile} disabled={!isProfileDirty} className="sm:min-w-[160px]">
                Save Changes
              </Button>
            </div>
          </Card>

          <Card hover={false}>
            <SectionHeader
              icon={KeyRound}
              title="Password & Security"
              hint={isEditingPassword ? 'Use at least 8 characters.' : 'Keep your account secure with a strong password.'}
              action={
                !isEditingPassword && (
                  <Button variant="outline" size="sm" onClick={() => setIsEditingPassword(true)}>
                    Change
                  </Button>
                )
              }
            />
            {isEditingPassword ? (
              <div className="space-y-4">
                <PasswordInput
                  floating
                  label="Current Password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
                <div className="grid gap-4 md:grid-cols-2">
                  <PasswordInput
                    floating
                    label="New Password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    error={passwordTooShort ? 'At least 8 characters' : undefined}
                  />
                  <PasswordInput
                    floating
                    label="Confirm New Password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    error={passwordMismatch ? 'Passwords do not match' : undefined}
                  />
                </div>
                <div className="flex flex-col-reverse gap-3 border-t border-acc-border pt-4 sm:flex-row sm:justify-end dark:border-primary-700">
                  <Button variant="ghost" onClick={closePasswordForm} disabled={isSavingPassword}>
                    Cancel
                  </Button>
                  <Button variant="account" onClick={handleChangePassword} isLoading={isSavingPassword} className="sm:min-w-[160px]">
                    Update Password
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-xl bg-acc-bg px-4 py-3 dark:bg-surface-dark">
                <Lock size={16} className="shrink-0 text-acc-text-secondary" />
                <span className="flex-1 font-mono text-sm tracking-[0.3em] text-acc-text dark:text-white">••••••••</span>
              </div>
            )}
          </Card>
        </div>

        {/* Access, appearance, sign-out — after the forms on mobile, left 1/3 on desktop */}
        <div className="space-y-6 lg:order-1">
          <Card hover={false}>
            <SectionHeader
              icon={ShieldCheck}
              title="Your Access"
              hint={permissions ? `${grantedKeys.length} of ${PERMISSION_KEYS.length} permissions granted` : 'Set by your admin'}
            />
            {isLoadingPermissions ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-5 w-3/4" />
                ))}
              </div>
            ) : grantedKeys.length === 0 ? (
              <p className="text-sm text-acc-text-secondary">No permissions granted yet. Ask your admin for access.</p>
            ) : (
              <ul className="space-y-2.5">
                {grantedKeys.map((key) => (
                  <li key={key} className="flex items-center gap-2.5 text-sm text-acc-text dark:text-white">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400">
                      <Check size={12} strokeWidth={3} />
                    </span>
                    {PERMISSION_LABELS[key]}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card hover={false}>
            <SectionHeader icon={Palette} title="Appearance" />
            <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-1 rounded-2xl bg-acc-bg p-1 dark:bg-surface-dark">
              {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
                const isActive = themePreference === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    onClick={() => setThemePreference(value)}
                    className={cn(
                      'flex flex-col items-center gap-1 rounded-xl px-2 py-2.5 text-xs font-medium transition-all',
                      isActive
                        ? 'bg-white text-acc-primary shadow-sm dark:bg-card-dark'
                        : 'text-acc-text-secondary hover:text-acc-text dark:hover:text-white',
                    )}
                  >
                    <Icon size={17} />
                    {label}
                  </button>
                );
              })}
            </div>
          </Card>

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-red-200 bg-white py-3.5 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 active:scale-[0.99] dark:border-red-900/40 dark:bg-card-dark dark:text-red-400 dark:hover:bg-red-900/20"
          >
            <LogOut size={16} /> Log out
          </button>
        </div>
      </div>
    </div>
  );
}
