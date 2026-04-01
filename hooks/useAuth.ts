import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuthStore } from "@/store/authStore";

interface UseAuthOptions {
  /** Redirect to this path if not authenticated. Set to false to disable redirect. */
  redirectTo?: string | false;
  /** Only allow these roles. Redirects to "/" if role doesn't match. */
  requiredRole?: "USER" | "ADMIN";
}

export function useAuth(options: UseAuthOptions = {}) {
  const { redirectTo = "/login", requiredRole } = options;
  const router = useRouter();
  const pathname = usePathname();
  const { user, token, isLoading, fetchMe, logout } = useAuthStore();

  // On mount, verify token is still valid
  useEffect(() => {
    if (token && !user && !isLoading) {
      fetchMe();
    }
  }, [token, user, isLoading, fetchMe]);

  // Handle redirects
  useEffect(() => {
    if (isLoading) return;

    // Not authenticated
    if (!user && redirectTo !== false) {
      router.push(redirectTo);
      return;
    }

    // Role check
    if (user && requiredRole && user.role !== requiredRole) {
      router.push("/");
      return;
    }
  }, [user, isLoading, redirectTo, requiredRole, router]);

  return {
    user,
    token,
    isLoading,
    isAuthenticated: !!user && !!token,
    isAdmin: user?.role === "ADMIN",
    logout: () => {
      logout();
      if (redirectTo !== false) {
        router.push(typeof redirectTo === "string" ? redirectTo : "/login");
      }
    },
  };
}
