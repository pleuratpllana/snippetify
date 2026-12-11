import { createClient } from "npm:@supabase/supabase-js@2";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Max-Age": "86400",
};

const jsonResponse = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return jsonResponse(405, { error: "Method not allowed." });
  }

  const authorization = req.headers.get("Authorization");
  const accessToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  const supabaseUrl = Deno.env.get("SUPABASE_URL");

  let publishableKey = Deno.env.get("SUPABASE_ANON_KEY");
  let secretKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  try {
    const publishableKeys = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
    if (publishableKeys) {
      publishableKey = JSON.parse(publishableKeys).default || publishableKey;
    }

    const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
    if (secretKeys) {
      secretKey = JSON.parse(secretKeys).default || secretKey;
    }
  } catch (error) {
    console.error("Supabase key configuration is invalid.", error);
    return jsonResponse(500, { error: "Account deletion is not configured." });
  }

  if (!accessToken) {
    return jsonResponse(401, { error: "Sign in to delete your account." });
  }

  if (!supabaseUrl || !publishableKey || !secretKey) {
    console.error("Required Supabase function keys are missing.");
    return jsonResponse(500, { error: "Account deletion is not configured." });
  }

  const userClient = createClient(supabaseUrl, publishableKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });

  const { data, error: userError } = await userClient.auth.getUser(accessToken);
  if (userError || !data.user) {
    return jsonResponse(401, { error: "Your session is invalid. Sign in again." });
  }

  const adminClient = createClient(supabaseUrl, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(
    data.user.id,
  );

  if (deleteError) {
    console.error("Failed to delete authenticated user.", deleteError);
    return jsonResponse(500, { error: "Could not delete your account." });
  }

  return jsonResponse(200, { deleted: true });
});
