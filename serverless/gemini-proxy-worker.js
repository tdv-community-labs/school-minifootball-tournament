/**
 * Cloudflare Worker: Secure Gemini AI Proxy for TDV BTL Mini-Football
 *
 * ENV VARS / SECRETS:
 * - GEMINI_API_KEY (required secret): Google Gemini API Key
 * - ALLOWED_ORIGINS (optional var): Comma-separated allowed origins (e.g. "https://your-site.vercel.app,http://localhost:3000")
 * - PROXY_SECRET (optional secret): Shared token checked via X-Proxy-Token header
 */

const ALLOWED_MODELS = new Set([
  "gemini-3.8-flash",
  "gemini-3.7-flash",
  "gemini-2.5-flash",
  "gemini-2.0-flash"
]);
const MAX_PROMPT_LENGTH = 12000;
const MAX_SYSTEM_LENGTH = 4000;

const DEFAULT_SYSTEM_INSTRUCTIONS = {
  public: "Sən TDV Bakı Türk Liseyinin Mini-Futbol Turnirinin rəsmi virtual bələdçisisən. Yalnız verilən turnir məlumatlarına əsaslanaraq Azərbaycan dilində nəzakətli və dəqiq cavab ver.",
  admin: "Sən TDV BTL Məktəb Mini-Futbol Turnirinin baş analitikisən. Anomaliyaları və səhvləri aşkar edib Azərbaycan dilində strukturlaşdırılmış məsləhətlər ver."
};

function getAllowedOrigins(env) {
  const raw = env.ALLOWED_ORIGINS || "";
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function buildCorsHeaders(origin, allowedOrigins) {
  const headers = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Proxy-Token",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
  if (origin && (allowedOrigins.length === 0 ? false : allowedOrigins.includes(origin))) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

function jsonResponse(body, status, corsHeaders) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders,
    },
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowedOrigins = getAllowedOrigins(env);
    const corsHeaders = buildCorsHeaders(origin, allowedOrigins);

    if (request.method === "OPTIONS") {
      if (allowedOrigins.length > 0 && origin && !allowedOrigins.includes(origin)) {
        return new Response(null, { status: 403, headers: { "Vary": "Origin" } });
      }
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return jsonResponse({ error: "Yalnız POST sorğuları qəbul edilir." }, 405, corsHeaders);
    }

    if (allowedOrigins.length === 0) {
      return jsonResponse({ error: "Serverdə ALLOWED_ORIGINS təyin edilməyib." }, 503, corsHeaders);
    }
    if (!origin || !allowedOrigins.includes(origin)) {
      return jsonResponse({ error: "İcazəsiz mənbə (origin)." }, 403, corsHeaders);
    }

    if (env.PROXY_SECRET) {
      const provided = request.headers.get("X-Proxy-Token") || "";
      if (provided !== env.PROXY_SECRET) {
        return jsonResponse({ error: "İcazəsiz sorğu (token yanlışdır)." }, 401, corsHeaders);
      }
    }

    try {
      const apiKey = env.GEMINI_API_KEY;
      if (!apiKey) {
        return jsonResponse({ error: "Serverdə GEMINI_API_KEY təyin edilməyib." }, 500, corsHeaders);
      }

      const body = await request.json();
      const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
      const requestedModel = typeof body.model === "string" ? body.model.trim() : "gemini-3.8-flash";
      const mode = body.mode === "admin" ? "admin" : "public";
      const systemInstruction = DEFAULT_SYSTEM_INSTRUCTIONS[mode];

      if (!prompt) {
        return jsonResponse({ error: "Prompt mətni boşdur." }, 400, corsHeaders);
      }
      if (prompt.length > MAX_PROMPT_LENGTH) {
        return jsonResponse({ error: "Prompt həddindən artıq uzundur." }, 413, corsHeaders);
      }
      if (systemInstruction.length > MAX_SYSTEM_LENGTH) {
        return jsonResponse({ error: "systemInstruction həddindən artıq uzundur." }, 413, corsHeaders);
      }

      const primaryModel = ALLOWED_MODELS.has(requestedModel) ? requestedModel : "gemini-3.8-flash";

      const callModel = async (targetModel) => {
        const googleUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const payload = {
          contents: [{ parts: [{ text: prompt }] }],
          systemInstruction: { parts: [{ text: systemInstruction }] },
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 2500,
          },
        };

        const res = await fetch(googleUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          const err = new Error(errData?.error?.message || "Google API xətası");
          err.status = res.status;
          throw err;
        }

        const resData = await res.json();
        return resData?.candidates?.[0]?.content?.parts?.[0]?.text || "Cavab boşdur.";
      };

      let text;
      try {
        text = await callModel(primaryModel);
      } catch (err) {
        if ((err.status === 503 || err.status === 404) && primaryModel === "gemini-3.8-flash") {
          try {
            text = await callModel("gemini-3.7-flash");
          } catch {
            text = await callModel("gemini-2.5-flash");
          }
        } else {
          return jsonResponse({ error: err.message }, err.status || 500, corsHeaders);
        }
      }

      return jsonResponse({ text }, 200, corsHeaders);
    } catch (err) {
      return jsonResponse({ error: "Daxili xəta: " + err.message }, 500, corsHeaders);
    }
  },
};
