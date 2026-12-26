import React, { useState } from "react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";

interface SecurityFormProps {
  password: string;
  confirmPassword: string;
  onPasswordChange: (val: string) => void;
  onConfirmPasswordChange: (val: string) => void;
  onSubmit: (e: React.FormEvent) => Promise<void>;
  isSubmitting: boolean;
}

export default function SecurityForm({ password, confirmPassword, onPasswordChange, onConfirmPasswordChange, onSubmit, isSubmitting }: SecurityFormProps) {
  const [show, setShow] = useState(false);
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <TextField
        id="kata-sandi-baru"
        label="Kata sandi baru"
        required
        type={show ? "text" : "password"}
        minLength={6}
        value={password}
        onChange={(e) => onPasswordChange(e.target.value)}
        autoComplete="new-password"
      />
      <TextField
        id="kata-sandi-ulang"
        label="Ulangi kata sandi baru"
        required
        type={show ? "text" : "password"}
        minLength={6}
        value={confirmPassword}
        onChange={(e) => onConfirmPasswordChange(e.target.value)}
        autoComplete="new-password"
      />
      <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-base text-ink">
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="h-5 w-5 accent-[#0E6B5C]" />
        Tampilkan kata sandi
      </label>
      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? "Menyimpan..." : "Ganti Kata Sandi"}
      </Button>
    </form>
  );
}
