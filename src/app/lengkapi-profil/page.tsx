import type { Metadata } from "next";
import { AccountPageFrame } from "@/components/game/account-form-parts";
import { CompleteProfile } from "./complete-profile-form";

export const metadata: Metadata = { title: "Lengkapi profil | Jariyah" };

export default function CompleteProfilePage() {
  return (
    <AccountPageFrame title="Lengkapi profil">
      <CompleteProfile />
    </AccountPageFrame>
  );
}
