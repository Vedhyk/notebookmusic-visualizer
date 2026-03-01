import { GoogleGenAI } from "@google/genai";
import { LrcGenerationResult } from "../../types";

const apiKey = import.meta.env.VITE_GEMINI_API_KEY;

// Only init if key exists to avoid crash, though we expect it.
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

/**
 * Retries a function with exponential backoff if it hits a rate limit (429).
 */
async function retryWithBackoff<T>(
    fn: () => Promise<T>,
    retries: number = 5, // Increased retries for stability
    initialDelay: number = 2000,
    factor: number = 2
): Promise<T> {
    let delay = initialDelay;

    for (let i = 0; i < retries; i++) {
        try {
            return await fn();
        } catch (error: any) {
            // Check for 429 (Resource Exhausted) or 503 (Service Unavailable)
            // The error object struct from GoogleGenAI might vary, so we check various properties
            const isRateLimit =
                error?.status === 429 ||
                error?.code === 429 ||
                error?.message?.includes("429") ||
                error?.message?.includes("quota") ||
                error?.message?.includes("RESOURCE_EXHAUSTED");

            if (isRateLimit && i < retries - 1) {
                console.warn(`Gemini API Rate Limit hit. Retrying in ${delay}ms... (Attempt ${i + 1}/${retries})`);
                await new Promise(res => setTimeout(res, delay));
                delay *= factor; // Exponential backoff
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
    isWordByWord: boolean = false
): Promise<LrcGenerationResult> => {
    if (!ai) throw new Error("Missing VITE_GEMINI_API_KEY");

    const prompt = `
      Listen to this audio track carefully. 
      Your task is to transcribe the lyrics and format them strictly as an LRC file.
      
      Rules:
      ${isWordByWord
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
    `;

    try {
        const response = await retryWithBackoff(async () => {
            return await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: {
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
                },
                config: {
                    temperature: 0.2, // Lower temperature for more deterministic timestamps
                },
            });
        });

        const text = response.text;

        if (!text) {
            throw new Error("No content generated from Gemini.");
        }

        // Basic parsing to try and extract metadata if Gemini added it, 
        // though we mostly just return the raw text.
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
    if (!ai) throw new Error("Missing VITE_GEMINI_API_KEY");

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
            return await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: prompt,
            });
        });

        const text = response.text;

        if (!text) {
            throw new Error("Failed to translate content.");
        }

        return text.trim();
    } catch (error) {
        console.error("Error translating LRC:", error);
        throw error;
    }
};

