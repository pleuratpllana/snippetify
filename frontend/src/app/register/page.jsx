import RegisterPage from "@/views/RegisterPage";
import AuthLayout from "@/layouts/Auth";

export const metadata = { title: "Create your account" };
export default function Page() { return <AuthLayout title="Create Your Account" subtitle="Sign up in a few clicks" showProductVisual><RegisterPage /></AuthLayout>; }
