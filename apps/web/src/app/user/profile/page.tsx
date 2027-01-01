"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import PageLoader from "@/components/ui/PageLoader";
import { ErrorState } from "@/components/ui/States";
import CustomerNav from "@/components/user/CustomerNav";
import { createClient } from "@/utils/supabase/client";
import { updateUserPreferencesAction, uploadAvatarAction } from "./actions";
import NotificationsTab, { type NotificationPreferences } from "./components/NotificationsTab";
import ProfileTab, { type ProfileData } from "./components/ProfileTab";
import SecurityTab from "./components/SecurityTab";
import SidebarMenu from "./components/SidebarMenu";

/**
 * Profil customer (PR-29, Bagian 6.2): nama, email, WhatsApp,
 * alamat, kontak darurat, keamanan ganti kata sandi, notifikasi
 * dengan Simpan Pengaturan nyata. Keadaan loading, kosong data, dan
 * error tampil di halaman.
 */
export default function UserProfilePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState("profile");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [profileData, setProfileData] = useState<ProfileData>({
    full_name: "",
    email: "",
    phone: "",
    address: "",
    emergency_contact: "",
  });
  const [passwordChangedAt, setPasswordChangedAt] = useState<string | null>(null);
  const [isEmailUser, setIsEmailUser] = useState(true);
  const [preferences, setPreferences] = useState<NotificationPreferences>({
    notifications_email: true,
    notifications_whatsapp: true,
  });
  const [prefSaving, setPrefSaving] = useState(false);
  const [prefSuccess, setPrefSuccess] = useState(false);
  const [prefError, setPrefError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function loadData() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push("/auth/login?next=/user/profile");
        return;
      }
      try {
        if (!cancelled) {
          setPasswordChangedAt(user.user_metadata?.password_changed_at || null);
          const providers = user.app_metadata?.providers || [];
          const hasEmailProvider =
            providers.includes("email") || user.identities?.some((identity) => identity.provider === "email");
          setIsEmailUser(Boolean(hasEmailProvider));
        }
        const [{ data: profile, error: profileError }, { data: prefs }] = await Promise.all([
          supabase.from("users").select("full_name, email, phone, avatar_url").eq("id", user.id).single(),
          supabase
            .from("user_preferences")
            .select("notifications_email, notifications_whatsapp")
            .eq("user_id", user.id)
            .maybeSingle(),
        ]);
        if (cancelled) return;
        if (profileError || !profile) {
          setLoadError("Data profil gagal dimuat. Muat ulang halaman, atau hubungi admin.");
        } else {
          setProfileData({
            full_name: profile.full_name || "",
            email: profile.email || user.email || "",
            phone: profile.phone || "",
            address: user.user_metadata?.address || "",
            emergency_contact: user.user_metadata?.emergency_contact || "",
          });
          setAvatarUrl(profile.avatar_url || user.user_metadata?.avatar_url || user.user_metadata?.picture || null);
        }
        if (prefs) {
          setPreferences({
            notifications_email: prefs.notifications_email !== false,
            notifications_whatsapp: prefs.notifications_whatsapp !== false,
          });
        }
      } catch {
        if (!cancelled) setLoadError("Data profil gagal dimuat. Muat ulang halaman, atau hubungi admin.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadData();
    return () => {
      cancelled = true;
    };
  }, [router]);

  function handleChange(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    setProfileData((prev) => ({ ...prev, [event.target.name]: event.target.value }));
    setSaveSuccess(false);
  }

  async function handleSaveProfile() {
    setSaveSuccess(false);
    setSaveError("");
    if (profileData.full_name.trim().length < 3) {
      setSaveError("Nama lengkap minimal 3 karakter.");
      return;
    }
    if (!/^[0-9+\-\s]{8,15}$/.test(profileData.phone.trim())) {
      setSaveError("Nomor WhatsApp tidak valid. Isi 8 sampai 15 digit format Indonesia.");
      return;
    }
    setIsSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Sesi masuk berakhir. Masuk lagi lalu coba lagi.");
      const { error: profileError } = await supabase
        .from("users")
        .update({ full_name: profileData.full_name.trim(), phone: profileData.phone.trim() })
        .eq("id", user.id);
      if (profileError) throw new Error("Profil gagal disimpan. Coba lagi.");
      const { error: authError } = await supabase.auth.updateUser({
        data: {
          address: profileData.address.trim(),
          emergency_contact: profileData.emergency_contact.trim(),
        },
      });
      if (authError) throw new Error("Alamat dan kontak darurat gagal disimpan. Coba lagi.");
      setSaveSuccess(true);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Profil gagal disimpan. Coba lagi.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleAvatarChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setSaveError("");
    if (!file.type.startsWith("image/")) {
      setSaveError("Berkas foto harus gambar JPG, PNG, atau GIF.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setSaveError("Ukuran foto profil maksimum 2 MB. Perkecil berkas lalu coba lagi.");
      return;
    }
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const result = await uploadAvatarAction(formData);
      if (!result.success) throw new Error(result.error || "Foto profil gagal diunggah.");
      setAvatarUrl(result.publicUrl || null);
      setSaveSuccess(true);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Foto profil gagal diunggah.");
    } finally {
      setIsUploading(false);
    }
  }

  async function handleSavePreferences() {
    setPrefSaving(true);
    setPrefSuccess(false);
    setPrefError("");
    try {
      const result = await updateUserPreferencesAction({
        notifications_email: preferences.notifications_email,
        notifications_whatsapp: preferences.notifications_whatsapp,
      });
      if (!result.success) throw new Error(result.error || "Pengaturan gagal disimpan.");
      setPrefSuccess(true);
    } catch (error) {
      setPrefError(error instanceof Error ? error.message : "Pengaturan gagal disimpan. Coba lagi.");
    } finally {
      setPrefSaving(false);
    }
  }

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-page pt-16">
        <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:px-8">
          <CustomerNav />
          <div className="min-w-0 flex-1">
            <h1 className="text-[32px] leading-[1.15] font-extrabold text-ink">Profil Saya</h1>
            <p className="mt-1 text-base text-muted">
              Data kontak, keamanan akun, dan pengaturan notifikasi Anda.
            </p>

            {loading ? (
              <div className="mt-6">
                <PageLoader label="Memuat data profil" />
              </div>
            ) : loadError ? (
              <div className="mt-6">
                <ErrorState
                  title="Data profil gagal dimuat"
                  description={loadError}
                  onRetry={() => window.location.reload()}
                />
              </div>
            ) : (
              <div className="mt-6 flex flex-col gap-6 lg:flex-row">
                <SidebarMenu activeTab={activeTab} setActiveTab={setActiveTab} />
                <div className="min-w-0 flex-1">
                  {activeTab === "profile" ? (
                    <ProfileTab
                      profileData={profileData}
                      handleChange={handleChange}
                      handleSaveProfile={handleSaveProfile}
                      isSaving={isSaving}
                      saveSuccess={saveSuccess}
                      saveError={saveError}
                      avatarUrl={avatarUrl}
                      handleAvatarClick={() => fileInputRef.current?.click()}
                      isUploading={isUploading}
                      fileInputRef={fileInputRef}
                      handleAvatarChange={handleAvatarChange}
                    />
                  ) : null}
                  {activeTab === "security" ? (
                    <SecurityTab
                      isEmailUser={isEmailUser}
                      passwordChangedAt={passwordChangedAt}
                      onPasswordChanged={setPasswordChangedAt}
                    />
                  ) : null}
                  {activeTab === "notifications" ? (
                    <NotificationsTab
                      preferences={preferences}
                      onChangePreference={(key, value) => {
                        setPreferences((prev) => ({ ...prev, [key]: value }));
                        setPrefSuccess(false);
                      }}
                      onSave={handleSavePreferences}
                      isSaving={prefSaving}
                      saveSuccess={prefSuccess}
                      saveError={prefError}
                    />
                  ) : null}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
      <div className="bg-brand-deep pb-28 lg:pb-0">
        <Footer />
      </div>
    </>
  );
}
