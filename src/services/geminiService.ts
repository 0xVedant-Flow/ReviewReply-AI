import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface ReviewInput {
  text: string;
  rating: number;
  platform: string;
  tone: string;
  brandVoice?: string;
  keywords?: string[];
}

export interface GeneratedResponse {
  text: string;
  tone: string;
}

export async function generateReviewResponses(input: ReviewInput): Promise<GeneratedResponse[]> {
  const model = "gemini-3-flash-preview";
  
  const prompt = `
    Generate 5 distinct variations of a response to the following customer review.
    
    Review Details:
    - Platform: ${input.platform}
    - Rating: ${input.rating} stars
    - Review Text: "${input.text}"
    - Desired Tone: ${input.tone}
    ${input.brandVoice ? `- Brand Voice: ${input.brandVoice}` : ""}
    ${input.keywords?.length ? `- Keywords to include: ${input.keywords.join(", ")}` : ""}
    
    Requirements:
    1. Match the desired tone perfectly.
    2. If the review is negative, be empathetic and offer a solution.
    3. If the review is positive, be grateful and encouraging.
    4. Optimize for the specific platform's style.
    5. Detect the language of the review and respond in the SAME language.
    6. Include SEO keywords naturally if provided.
  `;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            text: { type: Type.STRING, description: "The generated response text" },
            tone: { type: Type.STRING, description: "The tone used for this variation" }
          },
          required: ["text", "tone"]
        }
      }
    }
  });

  try {
    return JSON.parse(response.text || "[]");
  } catch (e) {
    console.error("Failed to parse Gemini response", e);
    return [];
  }
}

export async function saveToHistory(data: {
  platform: string;
  review_text: string;
  rating: number;
  response_text: string;
  tone: string;
}) {
  const res = await fetch("/api/history", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return res.json();
}

export async function getHistory() {
  const res = await fetch("/api/history");
  return res.json();
}

export async function deleteHistoryItem(id: number) {
  const res = await fetch(`/api/history/${id}`, { method: "DELETE" });
  return res.json();
}

export async function getSettings() {
  const res = await fetch("/api/settings");
  return res.json();
}

export async function updateSetting(key: string, value: string) {
  const res = await fetch("/api/settings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key, value }),
  });
  return res.json();
}

export async function getConnectedPlatforms() {
  const res = await fetch("/api/tokens");
  return res.json();
}

export async function getGoogleAuthUrl() {
  const res = await fetch("/api/auth/google/url");
  return res.json();
}

export async function getFacebookAuthUrl() {
  const res = await fetch("/api/auth/facebook/url");
  return res.json();
}

export async function getConfigStatus() {
  const res = await fetch("/api/config-status");
  return res.json();
}

export async function getDrafts() {
  const res = await fetch("/api/drafts");
  return res.json();
}

export async function approveDraft(id: number) {
  const res = await fetch(`/api/drafts/${id}/approve`, { method: "POST" });
  return res.json();
}

export async function deleteDraft(id: number) {
  const res = await fetch(`/api/drafts/${id}`, { method: "DELETE" });
  return res.json();
}

export async function createDraft(data: {
  platform: string;
  review_text: string;
  rating: number;
  suggested_response: string;
}) {
  const res = await fetch("/api/drafts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return res.json();
}
