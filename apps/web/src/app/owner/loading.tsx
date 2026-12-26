import { LoadingState } from "@/components/ui/States";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
      <LoadingState label="Memuat data halaman" />
    </div>
  );
}
