import { createClient } from "npm:@supabase/supabase-js@2";

// Supabase Edge Function - Ask AI

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Max-Age": "86400",
};

Deno.serve(async (req) => {
  try {
    if (req.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (req.method !== "POST") {
      return new Response(JSON.stringify({ result: "// Method not allowed" }), {
        status: 405,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    const authHeader = req.headers.get("Authorization");
    const accessToken = authHeader?.match(/^Bearer\s+(.+)$/i)?.[1];
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    let SUPABASE_PUBLISHABLE_KEY = Deno.env.get("SUPABASE_ANON_KEY");

    if (!SUPABASE_PUBLISHABLE_KEY) {
      try {
        const keys = JSON.parse(
          Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}",
        );
        SUPABASE_PUBLISHABLE_KEY = keys.default;
      } catch (error) {
        console.error("Supabase publishable key configuration is invalid.", error);
      }
    }

    if (!accessToken || !SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
      return new Response(JSON.stringify({ result: "// Unauthorized" }), {
        status: 401,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    const userResponse = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        apikey: SUPABASE_PUBLISHABLE_KEY,
      },
    });

    if (!userResponse.ok) {
      return new Response(JSON.stringify({ result: "// Unauthorized" }), {
        status: 401,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    const user = await userResponse.json();
    if (!user?.id) {
      return new Response(JSON.stringify({ result: "// Unauthorized" }), {
        status: 401,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    if (!user.email_confirmed_at) {
      return new Response(JSON.stringify({ result: "// Confirm your email to use Ask AI" }), {
        status: 403,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    let body: { prompt?: unknown };
    try {
      const maxBodyBytes = 100 * 1024;
      const declaredLength = Number(req.headers.get("Content-Length") || 0);
      if (declaredLength > maxBodyBytes) {
        return new Response(JSON.stringify({ result: "// Request body is too large" }), {
          status: 413,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        });
      }

      const reader = req.body?.getReader();
      if (!reader) throw new Error("Request body is missing");
      const chunks: Uint8Array[] = [];
      let totalBytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > maxBodyBytes) {
          await reader.cancel();
          return new Response(JSON.stringify({ result: "// Request body is too large" }), {
            status: 413,
            headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
          });
        }
        chunks.push(value);
      }
      const bytes = new Uint8Array(totalBytes);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
      }
      body = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      return new Response(JSON.stringify({ result: "// Invalid JSON body" }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    if (!body || typeof body !== "object") {
      return new Response(JSON.stringify({ result: "// Invalid JSON body" }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt) {
      return new Response(JSON.stringify({ result: "// No prompt provided" }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    if (prompt.length > 20000) {
      return new Response(JSON.stringify({ result: "// Prompt is too long" }), {
        status: 413,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    if (!GEMINI_API_KEY) {
      return new Response(
        JSON.stringify({ result: "// GEMINI_API_KEY missing. Set it in Supabase Edge Function secrets." }),
        {
          status: 500,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        },
      );
    }

    let secretKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    try {
      const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
      secretKey = secretKeys.default || secretKey;
    } catch (error) {
      console.error("Supabase secret key configuration is invalid.", error);
      return new Response(JSON.stringify({ result: "// Ask AI is not configured" }), {
        status: 503,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    if (!secretKey) {
      return new Response(JSON.stringify({ result: "// Ask AI is not configured" }), {
        status: 503,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(SUPABASE_URL, secretKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: allowed, error: limitError } = await adminClient.rpc(
      "consume_ask_ai_prompt",
      { p_user_id: user.id, p_limit: 5, p_window_seconds: 43200 },
    );
    if (limitError) {
      console.error("Ask AI prompt limit check failed:", limitError.message);
      return new Response(JSON.stringify({ result: "// Ask AI is temporarily unavailable" }), {
        status: 503,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    if (!allowed) {
      return new Response(JSON.stringify({ result: "// You have reached your free limit of 5 prompts. Try again in 12 hours." }), {
        status: 429,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    const retryableStatuses = new Set([429, 500, 502, 503, 504]);
    let generatedText = "";
    let lastStatus = 0;
    let stopRetrying = false;
    try {
      for (const model of ["gemini-3.8-flash", "gemini-3.6-flash"]) {
        for (let attempt = 0; attempt < 2; attempt += 1) {
          const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
            {
              method: "POST",
              headers: {
                "x-goog-api-key": GEMINI_API_KEY,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: {
                  temperature: 0.7,
                  maxOutputTokens: 512,
                },
              }),
              signal: AbortSignal.timeout(20000),
            },
          );

          if (response.ok) {
            const data = await response.json();
            generatedText =
              data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
              "// No response from AI";
            break;
          }

          lastStatus = response.status;
          const errText = await response.text();
          console.error("Gemini API error:", model, lastStatus, errText);

          if (!retryableStatuses.has(lastStatus)) {
            stopRetrying = true;
            break;
          }

          if (attempt === 0) {
            await new Promise((resolve) => setTimeout(resolve, 800));
          }
        }

        if (generatedText || stopRetrying) break;
      }

      if (!generatedText) {
        return new Response(JSON.stringify({ result: `// Gemini API call failed (${lastStatus}). Check key access and function logs.` }), {
          status: lastStatus || 502,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        });
      }
    } catch (apiErr) {
      console.error("Gemini fetch error:", apiErr);
      return new Response(JSON.stringify({ result: "// Failed to fetch AI response. Check Supabase function logs." }), {
        status: 502,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ result: generatedText }), {
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    console.error("Critical Error:", err.message);
    return new Response(
      JSON.stringify({ result: "// Critical server error. Check logs." }),
      {
        status: 500,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      }
    );
  }
});
