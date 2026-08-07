export const onRequestPost: PagesFunction<{ GEMINI_API_KEY?: string }> = async (context) => {
  try {
    const { request, env } = context;
    const apiKey = env.GEMINI_API_KEY || "AQ.Ab8RN6J3KpS0w8i0IaWC9nG2o9aLDdax74qDlPcQmbG6XCvNng";
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: "GEMINI_API_KEY environment variable is not configured on Cloudflare." }),
        {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    const { path, payload } = (await request.json()) as { path: string; payload: any };
    if (!path) {
      return new Response(JSON.stringify({ error: "Missing 'path' parameter in request body." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Build the request URL to Google GenAI REST API
    const googleApiUrl = `https://generativelanguage.googleapis.com/v1beta/${path}?key=${apiKey}`;

    const response = await fetch(googleApiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    return new Response(JSON.stringify(data), {
      status: response.status,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message || "Proxy server error." }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};
