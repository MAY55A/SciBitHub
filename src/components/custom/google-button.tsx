'use client'

import { useState } from "react";
import { Button } from "@/src/components/ui/button";
import { FormMessage } from "@/src/components/custom/form-message";
import useSupabaseClient from "@/src/utils/supabase/client";

// Supabase redirects to a raw JSON error page when the provider is disabled (e.g. in local development),
// so check the project's auth settings before starting the OAuth flow
const isGoogleProviderEnabled = async () => {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
    });
    if (!res.ok) return true; // settings unavailable: let Supabase handle the redirect as before
    const settings = await res.json();
    return settings?.external?.google === true;
  } catch {
    return true;
  }
};

export function GoogleButton({ text }: { text: string }) {
  const supabase = useSupabaseClient();
  const [error, setError] = useState<string | null>(null);
  const [isRedirecting, setIsRedirecting] = useState(false);

  const loginWithGoogle = async () => {
    setError(null);
    setIsRedirecting(true);

    if (!(await isGoogleProviderEnabled())) {
      setError("Google sign-in is not available right now. Please use your email and password.");
      setIsRedirecting(false);
      return;
    }

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`, // `window` ensures client-side only
      },
    });

    if (error) {
      console.error("Error signing in with Google:", error.message);
      setError("Could not start Google sign-in. Please try again.");
      setIsRedirecting(false);
    }
  };
  return (
    <>
    <Button
      type="button"
      variant="outline"
      className="w-full opacity-50"
      onClick={loginWithGoogle}
      disabled={isRedirecting}
    >
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="w-5 h-5 mr-2">
        <path
          d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"
          fill="currentColor"
        />
      </svg>
      {text}
    </Button>
    {error && <FormMessage message={{ error }} />}
    </>
  );
}
