import type { Metadata } from "next";
import { AccountPageFrame } from "@/components/game/account-form-parts";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Daftar | Jariyah" };

export default function RegisterPage() {
  return (
    <AccountPageFrame title="Daftar">
      <RegisterForm />
    </AccountPageFrame>
  );
}
