import { createAuthClient } from "better-auth/client";
import { appOrigin } from "@/lib/config";
import { authClientBaseURL } from "@/lib/auth-origin.mjs";

export const authClient = createAuthClient({
  baseURL: authClientBaseURL(
    typeof window === "undefined" ? undefined : window.location.origin,
    appOrigin(),
  ),
});
