import LoginPage from "@/views/LoginPage";
import AuthLayout from "@/layouts/Auth";

export const metadata = { title: "Log in" };
export default function Page() { return <AuthLayout title="Welcome Back" subtitle="Dive back to your vault of snippets" showProductVisual><LoginPage /></AuthLayout>; }
