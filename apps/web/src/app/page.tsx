import type { Metadata } from "next";
import HomePage from "@/components/home/HomePage";
import { getHomePackagesAction } from "./home-actions";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default async function Home() {
  const result = await getHomePackagesAction();
  return <HomePage packages={result.packages ?? []} loadFailed={!result.success} />;
}
