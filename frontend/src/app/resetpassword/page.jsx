import ResetPassword from "@/views/ResetPassword";
import AuthLayout from "@/layouts/Auth";

export const metadata = { title: "Reset password" };
export default function Page() { return <AuthLayout title="Reset Password" subtitle="Let us instruct you how to reset it"><ResetPassword /></AuthLayout>; }
