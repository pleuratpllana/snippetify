import { useRouter } from "next/navigation";

const useNavigateBack = (fallback = "/") => {
  const router = useRouter();

  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.replace(fallback);
  };

  return goBack;
};

export default useNavigateBack;
