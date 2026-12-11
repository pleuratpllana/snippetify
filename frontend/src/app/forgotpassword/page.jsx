import ForgotPassword from "@/views/ForgotPassword";
import AuthLayout from "@/layouts/Auth";

export const metadata = { title: "Forgot password" };
export default function Page() { return <AuthLayout title="Forgot Password?" subtitle="Let us instruct you how to reset it"><ForgotPassword /></AuthLayout>; }
