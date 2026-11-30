import type { Metadata } from "next";
import ResetPasswordPage from "@/components/auth/reset-password-page";

export const metadata: Metadata = {
    title: "Reset Password | SnappyStrip",
    robots: {
        index: false,
        follow: false,
    },
};

export default function ResetPassword() {
    return <ResetPasswordPage />;
}
