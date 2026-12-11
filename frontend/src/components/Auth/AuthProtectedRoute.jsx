import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../context/AuthContext";

const ProtectedRoute = ({ children }) => {
  const { session, user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && (!session || !user)) router.replace("/login");
  }, [loading, session, user, router]);

  if (loading) {
    return <div className="p-8 text-center" role="status" aria-live="polite">Authenticating...</div>;
  }

  if (!session || !user) {
    return <div className="p-8 text-center" role="status" aria-live="polite">Redirecting to sign in…</div>;
  }

  if (!user.emailConfirmed) {
    return (
      <div className="text-center mt-8 text-[var(--color-text)]">
        Please verify your email before continuing.
      </div>
    );
  }

  return children;
};

export default ProtectedRoute;
