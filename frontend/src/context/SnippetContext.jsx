import { createContext, useState, useContext, useEffect } from "react";
import { toast } from "react-toastify";
import { normalizeAndSortItems, normalizeDateValue } from "../utils/DateUtils";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "./AuthContext";

const SnippetContext = createContext();

const toSnippet = (row) => ({
  id: row.id,
  title: row.title,
  subtitle: row.subtitle,
  codeContent: row.code_content ?? row.codeContent ?? "",
  tags: row.tags || ["No tags"],
  language: row.language || "plaintext",
  createdAt: normalizeDateValue(row.created_at || row.createdAt),
  isStarred: row.is_starred ?? row.isStarred ?? false,
  usageCount: row.usage_count ?? row.usageCount ?? 0,
});

const toSnippetRow = (snippet, userId) => ({
  id: snippet.id,
  user_id: userId,
  title: snippet.title,
  subtitle: snippet.subtitle,
  code_content: snippet.codeContent,
  language: snippet.language || "plaintext",
  tags: snippet.tags?.length ? snippet.tags : ["No tags"],
  created_at: normalizeDateValue(snippet.createdAt),
  is_starred: snippet.isStarred || false,
  usage_count: snippet.usageCount || 0,
});

export const SnippetProvider = ({ children }) => {
  const { user, loading: authLoading } = useAuth();
  const [snippets, rawSetSnippets] = useState([]);
  const [loadingSnippets, setLoadingSnippets] = useState(true);
  const [snippetLoadError, setSnippetLoadError] = useState(null);

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      Promise.resolve().then(() => {
        rawSetSnippets([]);
        setLoadingSnippets(false);
      });
      return;
    }

    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        rawSetSnippets([]);
        setLoadingSnippets(true);
        setSnippetLoadError(null);
      }
    });

    const loadSnippets = async () => {
      const { data, error } = await supabase
        .from("snippets")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (!active) return;

      if (error) {
        console.error("Failed to load snippets:", error);
        setSnippetLoadError("Your snippets could not be loaded. Please refresh and try again.");
        setLoadingSnippets(false);
        return;
      }

      rawSetSnippets(
        normalizeAndSortItems((data || []).map(toSnippet), "createdAt")
      );
      setLoadingSnippets(false);
    };

    loadSnippets();

    return () => {
      active = false;
    };
  }, [authLoading, user]);

  const persistSnippet = async (snippet) => {
    if (!user) return;
    const { error } = await supabase
      .from("snippets")
      .upsert(toSnippetRow(snippet, user.id));

    if (error) {
      console.error("Failed to save snippet:", error);
      toast.error("Failed to save snippet.", { className: "toast-error" });
    }
  };

  const freePlanLimitSnippets = 50;

  const getNextId = () =>
    snippets.length === 0
      ? 1
      : Math.max(...snippets.map((s) => Number(s.id)).filter(Number.isFinite)) +
        1;

  const addSnippet = (snippetData) => {
    if (!user) {
      toast.error("Please sign in to save snippets.", {
        className: "toast-error",
      });
      return null;
    }

    if (snippets.length >= freePlanLimitSnippets) {
      toast.error("Free plan limit reached. Upgrade to add more snippets.", {
        className: "toast-error",
      });
      return null;
    }

    const newSnippet = {
      id: snippetData.id || getNextId(),
      ...snippetData,
      tags: snippetData.tags?.length ? snippetData.tags : ["No tags"],
      createdAt: snippetData.createdAt || new Date().toISOString(),
      isStarred: snippetData.isStarred || false,
    };

    rawSetSnippets((prev) =>
      normalizeAndSortItems([newSnippet, ...prev], "createdAt")
    );
    persistSnippet(newSnippet);
    return newSnippet;
  };

  const updateSnippet = (id, updatedData) => {
    const updatedSnippet = snippets.find((snippet) => String(snippet.id) === String(id));
    if (!updatedSnippet) return;
    const nextSnippet = { ...updatedSnippet, ...updatedData };

    rawSetSnippets((prev) =>
      normalizeAndSortItems(
        prev.map((snippet) =>
          String(snippet.id) === String(id) ? nextSnippet : snippet
        ),
        "createdAt"
      )
    );
    persistSnippet(nextSnippet);
  };

  const deleteAllSnippets = async () => {
    if (!user) return;
    const { error } = await supabase.from("snippets").delete().eq("user_id", user.id);
    if (error) {
      console.error("Failed to delete snippets:", error);
      toast.error("Failed to delete snippets.", { className: "toast-error" });
      return;
    }
    rawSetSnippets([]);
  };

  const deleteSnippet = async (id, folderId = null, removeGlobally = false) => {
    if (removeGlobally) {
      if (user) {
        const { error } = await supabase
          .from("snippets")
          .delete()
          .eq("id", id)
          .eq("user_id", user.id);

        if (error) {
          console.error("Failed to delete snippet:", error);
          toast.error("Failed to delete snippet.", { className: "toast-error" });
          return;
        }
      }
      rawSetSnippets((prev) =>
        normalizeAndSortItems(
          prev.filter((snippet) => String(snippet.id) !== String(id)),
          "createdAt"
        )
      );
    }

    window.dispatchEvent(
      new CustomEvent("snippetsUpdated", {
        detail: { snippetId: id, folderId },
      })
    );

    toast.success("Snippet has been successfully deleted", {
      className: "toast-success",
    });
  };

  const toggleStar = (id) => {
    const snippet = snippets.find((s) => String(s.id) === String(id));
    if (!snippet) return;

    const newStarred = !snippet.isStarred;
    updateSnippet(id, { isStarred: newStarred });

    toast.success(
      newStarred
        ? `"${snippet.title}" added to favorites`
        : `"${snippet.title}" removed from favorites"`,
      { className: "toast-success" }
    );
  };

  const incrementUsage = (id) => {
    const snippet = snippets.find((s) => String(s.id) === String(id));
    if (!snippet) return;
    updateSnippet(id, { usageCount: (snippet.usageCount || 0) + 1 });
  };

  const [activeFilter, setActiveFilter] = useState("snippets");
  const favoritesCount = snippets.filter((s) => s.isStarred).length;
  const [languageFilter, setLanguageFilter] = useState("All");

  return (
    <SnippetContext.Provider
      value={{
        snippets,
        loadingSnippets,
        snippetLoadError,
        addSnippet,
        updateSnippet,
        deleteSnippet,
        deleteAllSnippets,
        toggleStar,
        incrementUsage,
        activeFilter,
        setActiveFilter,
        favoritesCount,
        languageFilter,
        setLanguageFilter,
        getNextId,
      }}
    >
      {children}
    </SnippetContext.Provider>
  );
};

export const useSnippets = () => useContext(SnippetContext);
