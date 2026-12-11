"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabaseClient";

export default function AuthCallback() {
  const router = useRouter();

  useEffect(() => {
    let active = true;

    const routeFromSession = (session) => {
      if (!active) return;
      const user = session?.user;
      if (!session || !user) {
        router.replace("/login");
        return;
      }

      router.replace(user.email_confirmed_at ? "/dashboard" : "/login");
    };

    supabase.auth.getSession().then(({ data }) => {
      routeFromSession(data.session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      routeFromSession(session);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router]);

  return (
    <div className="text-center mt-8">
      <p>Signing you in...</p>
    </div>
  );
}
