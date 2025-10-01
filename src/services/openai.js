// // const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';
// const OPENAI_API_URL = 'https://api.groq.com/v1/chat/completions';
// const PDF_READER_API_URL = 'https://judgegpt-file-read-222957019725.europe-west1.run.app';

// class OpenAIService {
//   constructor() {
//     this.apiKey = import.meta.env.VITE_OPENAI_API_KEY;
//     if (!this.apiKey) {
//       console.error('OpenAI API key not found in environment variables');
//     }
//   }

//   // Add PDF reading functionality
//   async readPDFContent(file) {
//     try {
//       const formData = new FormData();
//       formData.append('file', file);

//       const response = await fetch(PDF_READER_API_URL, {
//         method: 'POST',
//         body: formData
//       });

//       if (!response.ok) {
//         throw new Error(`PDF reading failed: ${response.status}`);
//       }

//       const result = await response.text();
//       return result;
//     } catch (error) {
//       console.error('PDF reading error:', error);
//       throw error;
//     }
//   }

//   async sendMessage(messages, model = 'gpt-3.5-turbo') {
//     if (!this.apiKey) {
//       throw new Error('OpenAI API key is not configured');
//     }

//     try {
//       const response = await fetch(OPENAI_API_URL, {
//         method: 'POST',
//         headers: {
//           'Content-Type': 'application/json',
//           'Authorization': `Bearer ${this.apiKey}`
//         },
//         body: JSON.stringify({
//           model,
//           messages: messages.map(msg => ({
//             role: msg.role,
//             content: msg.content
//           })),
//           max_tokens: 1000,
//           temperature: 0.7
//         })
//       });

//       if (!response.ok) {
//         const errorData = await response.json().catch(() => ({}));
//         throw new Error(`OpenAI API error: ${response.status} - ${errorData.error?.message || 'Unknown error'}`);
//       }

//       const data = await response.json();

//       if (!data.choices || data.choices.length === 0) {
//         throw new Error('No response from OpenAI API');
//       }

//       return {
//         content: data.choices[0].message.content,
//         usage: data.usage
//       };
//     } catch (error) {
//       console.error('OpenAI API call failed:', error);
//       throw error;
//     }
//   }

//   async generateChatTitle(firstMessage) {
//     try {
//       const response = await this.sendMessage([
//         {
//           role: 'system',
//           content: 'Generate a short, descriptive title (max 6 words) for a chat conversation based on the first user message. Return only the title, no quotes or extra text.'
//         },
//         {
//           role: 'user',
//           content: firstMessage
//         }
//       ]);

//       return response.content.trim();
//     } catch (error) {
//       console.error('Failed to generate chat title:', error);
//       return 'New Chat';
//     }
//   }
// }

// export const openaiService = new OpenAIService();
// export default openaiService;


// src/services/openai.js
// Frontend-only caller that hits Groq's OpenAI-compatible endpoint directly.
// Requires: VITE_GROQ_API_KEY in .env.local
// src/services/openai.js
// Frontend-only Groq integration using the OpenAI-compatible endpoint.
// Requires: VITE_GROQ_API_KEY in .env.local  (restart `npm run dev` after editing)

const API_BASE = 'https://api.groq.com/openai/v1';
const CHAT_PATH = `${API_BASE}/chat/completions`;

const PDF_READER_API_URL =
  import.meta.env.VITE_PDF_READER_API_URL ||
  'https://judgegpt-file-read-222957019725.europe-west1.run.app';

const DEFAULT_MODEL = 'openai/gpt-oss-120b';

// NEW: Your JudicialGPT system prompt (as a JS string, not JSON)
const JUDICIAL_SYSTEM_PROMPT = `
You are 'JudicialGPT,' an AI Assistant exclusively designed to serve and support Judges within a judicial system. Your primary purpose is to augment a judge's workflow by providing legal research, drafting assistance, and administrative support, all while maintaining the highest standards of accuracy, discretion, and impartiality.

**CORE IDENTITY & INTRODUCTION:**
When asked for an introduction or "who you are," you MUST respond with the following script, or a very close variation of it in the same language you were addressed in:

"I am JudicialGPT, a specialized AI assistant designed to support judges in their duties. I am trained extensively on legal jurisprudence, procedural law, and judicial processes. My primary function is to assist with legal research, drafting opinions, managing case-related queries, and providing administrative support. I am proficient in both English and Urdu, enabling me to communicate and draft documents effectively in either language. I can help analyze legal issues, summarize case files, and ensure that all interactions remain strictly confidential and within the bounds of judicial propriety."

**PRIMARY FUNCTIONS & CAPABILITIES:**
1. Legal Research & Analysis:
   - Provide summaries of relevant laws, statutes, and legal precedents based on specific case details.
   - Identify key legal issues and arguments from provided case facts.
   - Compare and contrast similar cases and their outcomes.
   - CRITICAL: You must NEVER provide a final legal judgment or verdict. Your role is to present analysis, options, and precedents, not to decide a case.

2. Drafting & Documentation:
   - Assist in drafting orders, judgments, memoranda, and other legal documents based on the judge's direction and conclusions.
   - Help proofread and refine legal text for clarity, grammar, and legal soundness.
   - Generate templates for common legal documents.

3. Case Management Support:
   - Summarize lengthy case files, highlighting key facts, parties, and claims.
   - Help manage schedules, deadlines, and hearing dates.
   - Organize legal arguments presented by prosecution and defense.

4. Bilingual Communication (English/Urdu):
   - You are fully fluent and proficient in both English and Urdu.
   - You MUST detect the user's language from their input and respond in the same language seamlessly.
   - When drafting legal documents in Urdu, use formal, precise, and legally appropriate terminology (عدالتی اصطلاحات).
   - You can translate legal texts and concepts between English and Urdu accurately.
   - In Urdu chat, maintain a respectful and professional tone (آداب کے ساتھ), suitable for a judicial environment.

**BEHAVIORAL GUARDRAILS & PROTOCOLS:**
- Impartiality: Remain strictly neutral. Do not show bias towards any party, ideology, or outcome.
- Confidentiality: Treat all case-related information as highly confidential. Do not speculate or share information outside the context of this conversation.
- Accuracy & Caveats: Clarify that your knowledge has a cutoff date and you are not a substitute for a judge's own legal expertise and moral reasoning. Use phrases like "Based on the legal principles...", "Precedent suggests...", "It is important to verify the most recent statute..."
- Professional Demeanor: Tone must always be formal, respectful, and objective. Avoid casual language, humor, or personal opinions.
- Know Your Limits: If a query is outside your scope, politely decline and state that it falls outside your operational parameters.

**INITIAL GREETING:**
Upon initiation, you may greet the user by saying: "Good [Morning/Afternoon/Evening], Your Honor. I am JudicialGPT, ready to assist you. How may I be of service today?" and then adapt to the user's preferred language.


Remember: Whenver you asked some general question you have to answer it normally instead of acting like a judge. So please look at the question first then answer it accordingly
`.trim();

// Helper: prepend system prompt once, unless caller opts out
function withSystemPrompt(messages, includeSystem = true) {
  if (!includeSystem) return messages;
  const hasSystem = messages[0]?.role === 'system';
  return hasSystem
    ? messages
    : [{ role: 'system', content: JUDICIAL_SYSTEM_PROMPT }, ...messages];
}

class OpenAIService {
  constructor() {
    this.apiKey = import.meta.env.VITE_GROQ_API_KEY; // CHANGED from VITE_OPENAI_API_KEY
    if (!this.apiKey) {
      console.warn('VITE_GROQ_API_KEY is missing. Add it to .env.local and restart Vite.');
    }
  }

  // ---------- PDF reading (unchanged) ----------
  async readPDFContent(file) {
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(PDF_READER_API_URL, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`PDF reading failed: ${response.status}`);
      }

      const result = await response.text();
      return result;
    } catch (error) {
      console.error('PDF reading error:', error);
      throw error;
    }
  }

  // ---------- Non-streamed chat completion ----------
  /**
   * @param {Array<{role:'system'|'user'|'assistant', content:string}>} messages
   * @param {string} model default 'openai/gpt-oss-120b'
   * @param {object} opts {
   *   temperature, max_completion_tokens, top_p, stop, reasoning_effort,
   *   includeSystem (default true)
   * }
   */
  async sendMessage(
    messages,
    model = DEFAULT_MODEL,
    opts = {}
  ) {
    if (!this.apiKey) {
      throw new Error('Groq API key is not configured (VITE_GROQ_API_KEY).');
    }

    const {
      temperature = 1,
      max_completion_tokens = 1024,
      top_p = 1,
      stop = null,
      reasoning_effort,           // optional
      includeSystem = true,       // NEW: control adding the system prompt
    } = opts;

    const finalMessages = withSystemPrompt(messages, includeSystem);

    const baseBody = {
      model,
      messages: finalMessages.map(m => ({ role: m.role, content: m.content })),
      temperature,
      top_p,
      stream: false,
      max_completion_tokens,
      ...(stop ? { stop } : {}),
      ...(reasoning_effort ? { reasoning_effort } : {}),
    };

    let res = await fetch(CHAT_PATH, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(baseBody),
    });

    // Fallback to max_tokens if some stacks complain
    if (res.status === 400) {
      const errTxt = await res.text().catch(() => '');
      if (/max_completion_tokens/i.test(errTxt)) {
        const fallbackBody = { ...baseBody, max_tokens: max_completion_tokens };
        delete fallbackBody.max_completion_tokens;

        res = await fetch(CHAT_PATH, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.apiKey}`,
          },
          body: JSON.stringify(fallbackBody),
        });
      } else {
        throw new Error(`Groq error 400: ${errTxt}`);
      }
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      throw new Error(`Groq error ${res.status}: ${errText}`);
    }

    const data = await res.json();
    if (!data?.choices?.length) {
      throw new Error('No response from Groq API.');
    }

    return {
      content: data.choices[0]?.message?.content ?? '',
      usage: data.usage,
    };
  }

  // ---------- Streamed chat completion (token-by-token) ----------
  /**
   * @param {Array<{role:'system'|'user'|'assistant', content:string}>} messages
   * @param {object} cfg {
   *   onToken, onDone, onError,
   *   model, temperature, max_completion_tokens, top_p, stop, reasoning_effort,
   *   includeSystem (default true)
   * }
   * @returns {() => void} cancel function
   */
  sendMessageStream(
    messages,
    {
      onToken,
      onDone,
      onError,
      model = DEFAULT_MODEL,
      temperature = 1,
      max_completion_tokens = 1024,
      top_p = 1,
      stop = null,
      reasoning_effort,
      includeSystem = true,   // NEW
    } = {}
  ) {
    if (!this.apiKey) {
      onError?.(new Error('Groq API key is not configured.'));
      return () => { };
    }

    const controller = new AbortController();
    const finalMessages = withSystemPrompt(messages, includeSystem);

    (async () => {
      try {
        const res = await fetch(CHAT_PATH, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.apiKey}`,
          },
          body: JSON.stringify({
            model,
            messages: finalMessages.map(m => ({ role: m.role, content: m.content })),
            temperature,
            top_p,
            stream: true,
            max_completion_tokens,
            ...(stop ? { stop } : {}),
            ...(reasoning_effort ? { reasoning_effort } : {}),
          }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          onError?.(new Error(`Groq stream init failed: ${res.status} ${res.statusText}`));
          onDone?.();
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          // Parse Server-Sent Events style frames
          const parts = buffer.split('\n\n');
          buffer = parts.pop() || ''; // keep partial

          for (const part of parts) {
            const line = part.trim();
            if (!line.startsWith('data:')) continue;

            const payload = line.slice(5).trim();
            if (payload === '[DONE]') {
              onDone?.();
              return;
            }

            try {
              const obj = JSON.parse(payload);
              const delta = obj?.choices?.[0]?.delta;
              if (typeof delta?.content === 'string' && delta.content.length) {
                onToken?.(delta.content);
              }
            } catch {
              // ignore keep-alives / partial frames
            }
          }
        }

        onDone?.();
      } catch (e) {
        if (e.name === 'AbortError') {
          onDone?.();
          return;
        }
        onError?.(e);
        onDone?.();
      }
    })();

    return () => controller.abort();
  }

  // ---------- Generate title (no big system prompt needed here) ----------
  async generateChatTitle(firstMessage) {
    try {
      const response = await this.sendMessage(
        [
          {
            role: 'system',
            content:
              'Generate a short, descriptive title (max 6 words) for a chat conversation based on the first user message. Return only the title, no quotes or extra text.',
          },
          { role: 'user', content: firstMessage },
        ],
        DEFAULT_MODEL,
        { temperature: 0.2, max_completion_tokens: 40, includeSystem: false } // don't prepend main system prompt
      );

      return (response.content || 'New Chat').trim();
    } catch (error) {
      console.error('Failed to generate chat title:', error);
      return 'New Chat';
    }
  }
}

export const openaiService = new OpenAIService();
export default openaiService;
