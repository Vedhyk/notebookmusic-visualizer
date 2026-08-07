import { LrcGenerationResult } from "../../types";

/**
 * Helper to call the Gemini API directly (in development with local key)
 * or via the Cloudflare Pages Function proxy (in production).
 */
async function callGemini(path: string, payload: any): Promise<any> {
    const apiKey = import.meta.env.VITE_GEMINI_API_KEY || "AQ.Ab8RN6J3KpS0w8i0IaWC9nG2o9aLDdax74qDlPcQmbG6XCvNng";

    if (apiKey && apiKey !== "PLACEHOLDER_API_KEY") {
        // Direct call in local development
        const url = `https://generativelanguage.googleapis.com/v1beta/${path}?key=${apiKey}`;
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
        });
        if (!response.ok) {
            const errBody = await response.json().catch(() => ({})) as any;
            throw new Error(errBody.error?.message || `HTTP error ${response.status}`);
        }
        return await response.json();
    } else {
        // Proxy call in production
        const response = await fetch('/api/gemini', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ path, payload }),
        });
        if (!response.ok) {
            const errBody = await response.json().catch(() => ({})) as any;
            throw new Error(errBody.error?.message || errBody.error || `HTTP error ${response.status}`);
        }
        return await response.json();
    }
}

/**
 * Retries a function with exponential backoff if it hits a rate limit (429).
 */
async function retryWithBackoff<T>(
    fn: () => Promise<T>,
    retries: number = 5,
    initialDelay: number = 2000,
    factor: number = 2
): Promise<T> {
    let delay = initialDelay;

    for (let i = 0; i < retries; i++) {
        try {
            return await fn();
        } catch (error: any) {
            const isRateLimit =
                error?.status === 429 ||
                error?.code === 429 ||
                error?.message?.includes("429") ||
                error?.message?.includes("quota") ||
                error?.message?.includes("RESOURCE_EXHAUSTED");

            if (isRateLimit && i < retries - 1) {
                console.warn(`Gemini API Rate Limit hit. Retrying in ${delay}ms... (Attempt ${i + 1}/${retries})`);
                await new Promise(res => setTimeout(res, delay));
                delay *= factor;
            } else {
                throw error;
            }
        }
    }
    throw new Error("Max retries exceeded.");
}

export const generateLrcFromAudio = async (
    base64Audio: string,
    mimeType: string,
    syncMode: 'auto' | 'karaoke' | 1 | 2 | 3 = 'auto'
): Promise<LrcGenerationResult> => {
    const prompt = `
      Listen to this audio track carefully. 
      Your task is to transcribe the lyrics and format them strictly as an LRC file.
      
      Rules:
      ${syncMode === 'karaoke'
            ? `1. ENABLE KARAOKE MODE (Word-level timestamps). 
           Format each line as: [mm:ss.xx] Word1 <mm:ss.xx> Word2 <mm:ss.xx> Word3
           - The line must start with a standard timestamp [mm:ss.xx] indicating the start of the first word.
           - EVERY subsequent word in the line MUST be preceded by a timestamp in angle brackets <mm:ss.xx> indicating exactly when that word is spoken.
           - Example: [00:12.50] Hello <00:12.90> world <00:13.40> this <00:13.80> is <00:14.20> me`
            : `1. Use the standard LRC timestamp format: [mm:ss.xx] Lyric line.
           - Ensure the timestamps are synchronized with the start of each line.`
        }
      2. If there is an instrumental section, you can mark it as [mm:ss.xx] (Instrumental) or skip it if it's short.
      3. Do NOT include any markdown code blocks (like \`\`\`), explanation, or conversational text. Return ONLY the raw LRC content.
      4. Try to identify the Artist and Title if possible and include them in the standard LRC tags [ar:Artist] and [ti:Title] at the top.
      5. If the audio is in a language other than English (e.g., Khmer, Spanish), transcribe it in the original language.
      ${typeof syncMode === 'number'
            ? `6. CRITICAL FORMATTING: Output exactly ${syncMode} word(s) per timestamp line. Do NOT combine long sentences into one line. Break them into lines of exactly ${syncMode} word(s).`
            : ``
        }
    `;

    try {
        const response = await retryWithBackoff(async () => {
            return await callGemini('models/gemini-2.5-flash:generateContent', {
                contents: [
                    {
                        parts: [
                            {
                                inlineData: {
                                    mimeType: mimeType,
                                    data: base64Audio,
                                },
                            },
                            {
                                text: prompt,
                            },
                        ],
                    }
                ],
                generationConfig: {
                    temperature: 0.2,
                },
            });
        });

        const text = response.candidates?.[0]?.content?.parts?.[0]?.text;

        if (!text) {
            throw new Error("No content generated from Gemini.");
        }

        const titleMatch = text.match(/\[ti:(.*?)\]/);
        const artistMatch = text.match(/\[ar:(.*?)\]/);

        return {
            lrcContent: text.trim(),
            songTitle: titleMatch ? titleMatch[1].trim() : undefined,
            artist: artistMatch ? artistMatch[1].trim() : undefined,
        };

    } catch (error) {
        console.error("Error generating LRC:", error);
        throw error;
    }
};

export const translateLrc = async (lrcContent: string, targetLanguage: string): Promise<string> => {
    const prompt = `
      You are a specialized subtitle translator.
      Translate the following LRC content into ${targetLanguage}.

      CRITICAL RULES:
      1. PRESERVE ALL TIMESTAMPS (e.g., [00:12.34]) exactly where they are. Do not change numbers.
      2. If the input has word-level timestamps (<00:12.34>), it is preferred to remove them and output a standard line-by-line translation with just the start timestamp [mm:ss.xx], unless the target language structure allows easy word-mapping (which is rare). 
         Recommendation: Convert to standard Line-by-Line LRC for translation safety.
      3. Only translate the lyrics text. 
      4. Do not include markdown code blocks. Return ONLY the raw LRC text.
      5. Translate the [ti:] and [ar:] tags if appropriate, or leave them.

      Input LRC:
      ${lrcContent}
    `;

    try {
        const response = await retryWithBackoff(async () => {
            return await callGemini('models/gemini-2.5-flash:generateContent', {
                contents: [
                    {
                        parts: [
                            {
                                text: prompt,
                            }
                        ]
                    }
                ],
            });
        });

        const text = response.candidates?.[0]?.content?.parts?.[0]?.text;

        if (!text) {
            throw new Error("Failed to translate content.");
        }

        return text.trim();
    } catch (error) {
        console.error("Error translating LRC:", error);
        throw error;
    }
};

export const analyzeTrackMoodAndMetadata = async (
    lyrics: string,
    title?: string,
    artist?: string
): Promise<any> => {
    const prompt = `
      You are an expert music director and synesthetic visualizer artist.
      Analyze the following lyrics and track information to determine the mood, visual intensity, and ideal color palette.
      Also, generate highly engaging social media metadata for a music visualizer video export.
      
      Track Info:
      Title: ${title || 'Unknown'}
      Artist: ${artist || 'Unknown'}
      
      Lyrics:
      ${lyrics || '(Instrumental track or lyrics unavailable. Make an educated guess based on the title, or default to a cool electronic vibe)'}
      
      CRITICAL INSTRUCTIONS:
      Return your analysis STRICTLY as a JSON object matching this schema exactly, with NO markdown formatting, NO backticks, and NO extra text:
      {
        "mood": "Short 2-3 word description of the mood (e.g., Dark Synthwave, Upbeat Pop, Sad Acoustic)",
        "intensity": 1.2,
        "colors": {
          "bgGradientStart": "#HEX_COLOR",
          "bgGradientEnd": "#HEX_COLOR",
          "particleColor": "#HEX_COLOR"
        },
        "social": {
          "youtubeTitle": "Engaging YouTube title",
          "description": "Short engaging description with a call to action",
          "tiktokHashtags": "#space #separated #hashtags"
        }
      }
    `;

    try {
        const response = await retryWithBackoff(async () => {
            return await callGemini('models/gemini-2.5-flash:generateContent', {
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: {
                    temperature: 0.7,
                    responseMimeType: "application/json",
                },
            });
        });

        const text = response.candidates?.[0]?.content?.parts?.[0]?.text;

        if (!text) {
            throw new Error("Failed to analyze content.");
        }

        return JSON.parse(text.trim());
    } catch (error) {
        console.error("Error analyzing track mood:", error);
        throw error;
    }
};

export const analyzeSongStructure = async (
    base64Audio: string,
    mimeType: string
): Promise<{ time: number, type: string }[]> => {
    const prompt = `
      Listen to this audio track carefully.
      Your task is to identify the structural changes and "beat drops" in the song.
      
      CRITICAL INSTRUCTIONS:
      Return your analysis STRICTLY as a JSON array of objects, with NO markdown formatting, NO backticks, and NO extra text.
      Each object must have:
      - "time": the timestamp in seconds (e.g., 45.5)
      - "type": the type of section starting at this time. Valid types: "intro", "verse", "chorus", "drop", "bridge", "outro".
      
      Example:
      [
        { "time": 0, "type": "intro" },
        { "time": 15.2, "type": "verse" },
        { "time": 45.0, "type": "drop" },
        { "time": 120.5, "type": "outro" }
      ]
      
      Make sure to accurately identify high-energy moments as "drop".
    `;

    try {
        const response = await retryWithBackoff(async () => {
            return await callGemini('models/gemini-2.5-flash:generateContent', {
                contents: [
                    {
                        parts: [
                            { inlineData: { mimeType, data: base64Audio } },
                            { text: prompt },
                        ],
                    }
                ],
                generationConfig: {
                    temperature: 0.2,
                    responseMimeType: "application/json",
                },
            });
        });

        const text = response.candidates?.[0]?.content?.parts?.[0]?.text;

        if (!text) {
            throw new Error("Failed to analyze song structure.");
        }

        return JSON.parse(text.trim());
    } catch (error) {
        console.error("Error analyzing song structure:", error);
        throw error;
    }
};
