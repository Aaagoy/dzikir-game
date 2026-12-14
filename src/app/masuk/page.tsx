import type { Metadata } from "next";
import { AccountPageFrame } from "@/components/game/account-form-parts";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Masuk | Jariyah" };

export default function SignInPage() {
  return (
    <AccountPageFrame title="Masuk">
      <SignInForm />
    </AccountPageFrame>
  );
}
