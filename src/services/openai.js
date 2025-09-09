const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';

class OpenAIService {
  constructor() {
    this.apiKey = import.meta.env.VITE_OPENAI_API_KEY;
    if (!this.apiKey) {
      console.error('OpenAI API key not found in environment variables');
    }
  }

  async sendMessage(messages, model = 'gpt-3.5-turbo') {
    if (!this.apiKey) {
      throw new Error('OpenAI API key is not configured');
    }

    try {
      const response = await fetch(OPENAI_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: JSON.stringify({
          model,
          messages: messages.map(msg => ({
            role: msg.role,
            content: msg.content
          })),
          max_tokens: 1000,
          temperature: 0.7
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`OpenAI API error: ${response.status} - ${errorData.error?.message || 'Unknown error'}`);
      }

      const data = await response.json();
      
      if (!data.choices || data.choices.length === 0) {
        throw new Error('No response from OpenAI API');
      }

      return {
        content: data.choices[0].message.content,
        usage: data.usage
      };
    } catch (error) {
      console.error('OpenAI API call failed:', error);
      throw error;
    }
  }

  async generateChatTitle(firstMessage) {
    try {
      const response = await this.sendMessage([
        {
          role: 'system',
          content: 'Generate a short, descriptive title (max 6 words) for a chat conversation based on the first user message. Return only the title, no quotes or extra text.'
        },
        {
          role: 'user',
          content: firstMessage
        }
      ]);
      
      return response.content.trim();
    } catch (error) {
      console.error('Failed to generate chat title:', error);
      return 'New Chat';
    }
  }
}

export const openaiService = new OpenAIService();
export default openaiService;