import React from "react";
import { Button } from "@/components/ui/Button";
import { SelectField, TextField } from "@/components/ui/Field";

interface FinancialFormProps {
  bankName: string;
  bankAccountNumber: string;
  bankAccountName: string;
  onBankNameChange: (val: string) => void;
  onBankAccountNumberChange: (val: string) => void;
  onBankAccountNameChange: (val: string) => void;
  onSubmit: (e: React.FormEvent) => Promise<void>;
  isSubmitting: boolean;
}

export default function FinancialForm({ bankName, bankAccountNumber, bankAccountName, onBankNameChange, onBankAccountNumberChange, onBankAccountNameChange, onSubmit, isSubmitting }: FinancialFormProps) {
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <SelectField id="rekening-bank" label="Nama bank" required value={bankName} onChange={(e) => onBankNameChange(e.target.value)}>
        <option value="" disabled>Pilih bank</option>
        <option value="BCA">BCA</option>
        <option value="Mandiri">Mandiri</option>
        <option value="BRI">BRI</option>
        <option value="BNI">BNI</option>
      </SelectField>
      <TextField id="rekening-nomor" label="Nomor rekening" help="Nomor penuh hanya tampil di formulir ini. Di layar ringkas rekening tampil tersamar." required inputMode="numeric" value={bankAccountNumber} onChange={(e) => onBankAccountNumberChange(e.target.value)} />
      <TextField id="rekening-nama" label="Atas nama pemilik rekening" required value={bankAccountName} onChange={(e) => onBankAccountNameChange(e.target.value)} />
      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? "Menyimpan..." : "Simpan Rekening"}
      </Button>
    </form>
  );
}
