import type { Metadata } from "next";
import { AccountPageFrame } from "@/components/game/account-form-parts";
import { ProfileScreen } from "./profile-screen";

export const metadata: Metadata = { title: "Profil | Jariyah" };

export default function ProfilePage() {
  return (
    <AccountPageFrame title="Profil">
      <ProfileScreen />
    </AccountPageFrame>
  );
}
