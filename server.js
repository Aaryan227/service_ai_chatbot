const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';

// Use express.json for normal endpoints
app.use(express.json());

// Serve static files from the public folder
app.use(express.static(path.join(__dirname, 'public')));

// Helper to choose the best available Ollama model
async function getAvailableModel() {
  try {
    const response = await fetch(`${OLLAMA_HOST}/api/tags`);
    if (!response.ok) return null;
    const data = await response.json();
    if (!data.models || data.models.length === 0) return null;
    
    // Prioritize llama3.2:1b, then llama3:latest, then any available model
    const names = data.models.map(m => m.name);
    if (names.includes('llama3.2:1b')) return 'llama3.2:1b';
    if (names.includes('llama3:latest')) return 'llama3:latest';
    // Match partial names
    const oneB = names.find(n => n.includes('1b'));
    if (oneB) return oneB;
    const llama3 = names.find(n => n.includes('llama3'));
    if (llama3) return llama3;
    return names[0]; // fallback to first model
  } catch (error) {
    return null;
  }
}

// API endpoint to check backend and Ollama status
app.get('/api/status', async (req, res) => {
  const model = await getAvailableModel();
  if (model) {
    res.json({ online: true, model });
  } else {
    res.json({ online: false, message: 'Ollama is offline. Running in Demo Mode with fallback responses.' });
  }
});

// API endpoint to generate a greeting from Ollama or fallback
app.post('/api/greet', async (req, res) => {
  const model = await getAvailableModel();
  
  const systemPrompt = "You are ApexBot, the AI assistant for ApexDigital. Greet the website visitor who just tapped your logo. Write a single, warm, welcoming sentence speaking DIRECTLY to the visitor. Do NOT output any introductory explanation, meta-text, or quotation marks. Output ONLY the words you are saying to the visitor. Keep it under two sentences.";
  
  if (!model) {
    // Simulated streaming response for fallback greeting
    const fallbackGreetings = [
      "Hello! Welcome to ApexDigital. I'm your AI Assistant. How's your day going?",
      "Hi there! Welcome to ApexDigital. Ready to elevate your digital presence today?",
      "Welcome! I'm the ApexDigital Assistant. It's great to have you here—how can I help you shine online?",
      "Greetings! Welcome to ApexDigital. Let's make something amazing together today!"
    ];
    const greeting = fallbackGreetings[Math.floor(Math.random() * fallbackGreetings.length)];
    
    // We will stream this greeting back
    return streamMockResponse(res, greeting);
  }

  try {
    const response = await fetch(`${OLLAMA_HOST}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: model,
        prompt: systemPrompt,
        stream: true,
        options: {
          temperature: 0.8,
          top_k: 40,
          top_p: 0.9
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Ollama responded with status ${response.status}`);
    }

    // Stream the response back to client
    streamOllamaResponse(response, res);

  } catch (error) {
    console.error('Error contacting Ollama for greeting:', error);
    streamMockResponse(res, "Welcome to ApexDigital! I'm here to help you discover our premium website, application, SEO, and marketing services. How can I assist you today?");
  }
});

// API endpoint for chatbot query (handles services selection and custom messages)
app.post('/api/chat', async (req, res) => {
  const { message, service } = req.body;
  const model = await getAvailableModel();

  let prompt = "";
  
  if (service) {
    // Prompt tailoring for specific services
    const serviceDescriptions = {
      website: "Create a stunning explanation of our custom Website Design & Development service. Mention high-performance code, custom animations, SEO-friendly architecture, and conversion-focused design. Keep it friendly, persuasive, and under 3 sentences. End with a subtle prompt asking if they want to build a new site or revamp an old one.",
      application: "Create a thrilling description of our Web & Mobile Application Development service. Mention building cross-platform apps (iOS, Android, Web) using technologies like React Native and Node, emphasizing sleek UI, offline capability, and scaling. Keep it under 3 sentences. End with a prompt asking about their app idea.",
      seo: "Explain our Search Engine Optimization (SEO) service in a highly impactful way. Mention keyword research, technical SEO, on-page optimization, content strategy, and driving high-intent organic traffic that actually converts. Keep it under 3 sentences. End by asking for their website URL to analyze.",
      "digital marketing": "Pitch our Digital Marketing services. Focus on high-converting paid ads (Google, Meta), data-driven social campaigns, lead generation, and maximizing return on ad spend (ROAS). Keep it under 3 sentences. End by asking about their target audience.",
      marketing: "Describe our Brand Marketing & Strategy services. Mention positioning, identity design, marketing funnels, and building a loyal community around their brand. Keep it under 3 sentences. End by asking what their core business goal is."
    };
    
    const key = service.toLowerCase();
    prompt = serviceDescriptions[key] || `Explain our ${service} services in 2-3 sentences. Keep it professional and welcoming.`;
  } else {
    prompt = message;
  }

  // Pre-configured fallback messages if Ollama is not available
  if (!model) {
    let mockReply = "";
    if (service) {
      const key = service.toLowerCase();
      if (key === 'website') {
        mockReply = "We build high-performance, bespoke websites tailored to grow your business. Our solutions are fully responsive, SEO-optimized, and built with modern UI/UX principles. Would you like to build a new site from scratch or redesign an existing one?";
      } else if (key === 'application') {
        mockReply = "We design and build state-of-the-art mobile and web applications. From iOS and Android apps to complex web dashboards, we deliver scalable, secure, and intuitive platforms. Do you have a project brief or app idea you'd like to share?";
      } else if (key === 'seo') {
        mockReply = "Our Search Engine Optimization (SEO) services help your business rank at the top of Google. We handle technical audits, keyword optimization, and link-building to drive high-intent organic traffic. What is your website's URL? We'd love to run a free audit.";
      } else if (key === 'digital marketing') {
        mockReply = "We craft data-driven digital marketing campaigns that maximize ROI. By leveraging targeted social media ads, search ads, and remarketing, we turn browsers into loyal customers. Which platform (Meta, Google, LinkedIn) are you looking to advertise on?";
      } else if (key === 'marketing') {
        mockReply = "Our brand marketing services establish a powerful voice and visual identity for your business. We build cohesive marketing funnels, brand guidelines, and high-impact design assets. What is the main message you want your brand to convey?";
      } else {
        mockReply = `That sounds interesting! We offer comprehensive ${service} solutions. Could you tell me a bit more about what you're hoping to achieve?`;
      }
    } else {
      mockReply = "I am currently running in Demo Mode since my Ollama connection is offline. However, I can still guide you through our standard digital services! Feel free to choose one of the options.";
    }

    return streamMockResponse(res, mockReply);
  }

  try {
    const systemInstruction = "You are 'ApexBot', the helpful AI assistant for ApexDigital agency. Answer the user prompt directly, concisely, and professionally. Speak directly to the user. Do NOT start your response with introductory phrases like 'Here is an explanation' or 'Sure, here is...'. Keep your response under 3 sentences.";
    const fullPrompt = `${systemInstruction}\n\nUser Query: ${prompt}\n\nResponse:`;

    const response = await fetch(`${OLLAMA_HOST}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: model,
        prompt: fullPrompt,
        stream: true,
        options: {
          temperature: 0.7,
          top_k: 40,
          top_p: 0.9
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Ollama responded with status ${response.status}`);
    }

    streamOllamaResponse(response, res);

  } catch (error) {
    console.error('Error contacting Ollama for chat:', error);
    streamMockResponse(res, "I apologize, but I encountered a small issue connecting to my brain. We specialize in high-end Web Development, App Development, SEO, and Marketing solutions. How can we help you today?");
  }
});

// Helper to stream Ollama responses to the client
async function streamOllamaResponse(ollamaRes, clientRes) {
  clientRes.setHeader('Content-Type', 'text/event-stream');
  clientRes.setHeader('Cache-Control', 'no-cache');
  clientRes.setHeader('Connection', 'keep-alive');

  const reader = ollamaRes.body.getReader();
  const decoder = new TextDecoder('utf-8');

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      // Ollama returns JSON objects separated by newlines
      const lines = chunk.split('\n');
      for (const line of lines) {
        if (line.trim() === '') continue;
        try {
          const parsed = JSON.parse(line);
          if (parsed.response) {
            clientRes.write(`data: ${JSON.stringify({ text: parsed.response })}\n\n`);
          }
        } catch (e) {
          // Incomplete JSON or noise, ignore
        }
      }
    }
  } catch (err) {
    console.error('Stream reading error:', err);
  } finally {
    clientRes.write('data: [DONE]\n\n');
    clientRes.end();
  }
}

// Helper to simulate a streaming response with delays
function streamMockResponse(res, text) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  // Split text into words to simulate chunked word-by-word streaming
  const words = text.split(' ');
  let index = 0;

  const interval = setInterval(() => {
    if (index < words.length) {
      const word = words[index] + (index === words.length - 1 ? '' : ' ');
      res.write(`data: ${JSON.stringify({ text: word })}\n\n`);
      index++;
    } else {
      clearInterval(interval);
      res.write('data: [DONE]\n\n');
      res.end();
    }
  }, 80); // Send a word every 80ms for a nice natural typing pace
}

// Start the server
app.listen(PORT, () => {
  console.log(`==================================================`);
  console.log(`🚀 ApexDigital Server is running on port ${PORT}`);
  console.log(`🔗 Local Address: http://localhost:${PORT}`);
  console.log(`🧠 Querying Ollama at: ${OLLAMA_HOST}`);
  console.log(`==================================================`);
});
