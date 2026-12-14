import type { Metadata } from "next";
import { AccountPageFrame } from "@/components/game/account-form-parts";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Lupa password | Jariyah" };

export default function ForgotPasswordPage() {
  return (
    <AccountPageFrame title="Lupa password">
      <ResetForm />
    </AccountPageFrame>
  );
}
