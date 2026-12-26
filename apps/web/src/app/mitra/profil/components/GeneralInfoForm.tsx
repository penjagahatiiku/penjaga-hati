import React from "react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";

interface GeneralInfoFormProps {
  fullName: string;
  phone: string;
  email: string;
  onFullNameChange: (val: string) => void;
  onPhoneChange: (val: string) => void;
  onSubmit: (e: React.FormEvent) => Promise<void>;
  isSubmitting: boolean;
}

export default function GeneralInfoForm({ fullName, phone, email, onFullNameChange, onPhoneChange, onSubmit, isSubmitting }: GeneralInfoFormProps) {
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <TextField id="profil-nama" label="Nama tampil" required value={fullName} onChange={(e) => onFullNameChange(e.target.value)} autoComplete="name" />
      <TextField id="profil-telepon" label="Nomor telepon WhatsApp" required type="tel" value={phone} onChange={(e) => onPhoneChange(e.target.value)} autoComplete="tel" />
      <TextField id="profil-email" label="Email" help="Hubungi admin untuk mengubah email." type="email" value={email} disabled />
      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? "Menyimpan..." : "Simpan Profil"}
      </Button>
    </form>
  );
}
