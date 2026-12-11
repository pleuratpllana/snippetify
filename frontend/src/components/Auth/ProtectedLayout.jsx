"use client";

import { Suspense } from "react";
import { SnippetProvider } from "@/context/SnippetContext";
import { FolderProvider } from "@/context/FolderContext";
import ProtectedRoute from "./AuthProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import { SnippetFilterProvider } from "@/context/SnippetFilterContext";
import AppLayout from "@/layouts/Shared";

export default function ProtectedLayout({ children }) {
  const { user } = useAuth();
  return (
    <ProtectedRoute>
      <SnippetProvider key={user?.id || "anonymous"}>
        <FolderProvider key={user?.id || "anonymous"}>
          <SnippetFilterProvider>
            <Suspense fallback={<div className="p-8 text-center" role="status">Loading your workspace…</div>}>
              <AppLayout>{children}</AppLayout>
            </Suspense>
          </SnippetFilterProvider>
        </FolderProvider>
      </SnippetProvider>
    </ProtectedRoute>
  );
}
