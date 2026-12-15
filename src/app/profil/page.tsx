import type { Metadata } from "next";
import { AccountPageFrame } from "@/components/game/account-form-parts";
import { SiteNav } from "@/components/game/site-nav";
import { ProfileScreen } from "./profile-screen";

export const metadata: Metadata = { title: "Profil | Jariyah" };

export default function ProfilePage() {
  return (
    <AccountPageFrame title="Profil" nav={<SiteNav current="profile" />} wide>
      <ProfileScreen />
    </AccountPageFrame>
  );
}
