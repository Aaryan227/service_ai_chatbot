document.addEventListener('DOMContentLoaded', () => {
  // DOM Elements
  const chatbotWrapper = document.getElementById('chatbot-wrapper');
  const chatLauncher = document.getElementById('chat-launcher');
  const chatWindow = document.getElementById('chat-window');
  const closeChatBtn = document.getElementById('close-chat-btn');
  const refreshChatBtn = document.getElementById('refresh-chat-btn');
  const talkAssistantBtn = document.getElementById('talk-assistant-btn');
  const welcomeCard = document.getElementById('welcome-card');
  const welcomeChatTrigger = document.getElementById('welcome-chat-trigger');
  const chatMessages = document.getElementById('chat-messages');
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  const statusDot = document.getElementById('status-dot');
  const statusText = document.getElementById('status-text');
  
  // App State
  let isChatOpen = false;
  let hasGreeted = false;
  let isAiResponding = false;
  let isOllamaOnline = false;

  // Initialize Lucide icons on load
  if (window.lucide) {
    window.lucide.createIcons();
  }

  // Check Ollama status on load
  checkServerStatus();

  // Event Listeners
  chatLauncher.addEventListener('click', toggleChat);
  closeChatBtn.addEventListener('click', closeChat);
  refreshChatBtn.addEventListener('click', resetChat);
  talkAssistantBtn.addEventListener('click', openChatAndGreet);
  welcomeChatTrigger.addEventListener('click', triggerInitialGreeting);

  chatForm.addEventListener('submit', handleFormSubmit);

  // Close chat when clicking outside the chat window, but not on launcher
  document.addEventListener('click', (e) => {
    if (isChatOpen && !chatbotWrapper.contains(e.target) && e.target !== talkAssistantBtn && !e.target.closest('.service-card')) {
      closeChat();
    }
  });

  // Enable Service Card AI Clicks
  const serviceCards = document.querySelectorAll('.service-card');
  serviceCards.forEach(card => {
    // Add dynamic cursor coordinates for modern border glowing effect
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      card.style.setProperty('--x', `${x}px`);
      card.style.setProperty('--y', `${y}px`);
    });

    card.addEventListener('click', () => {
      const serviceName = card.getAttribute('data-service');
      openChatWithService(serviceName);
    });
  });

  // ==================== Core Functions ====================

  // Check backend server status for Ollama connection
  async function checkServerStatus() {
    try {
      const res = await fetch('/api/status');
      const data = await res.json();
      
      statusDot.className = 'status-dot pulsing';
      if (data.online) {
        statusDot.classList.add('online');
        statusText.textContent = `Online (${data.model})`;
        isOllamaOnline = true;
      } else {
        statusDot.classList.add('demo');
        statusText.textContent = 'Demo Mode';
        isOllamaOnline = false;
      }
    } catch (err) {
      console.error('Failed to fetch server status:', err);
      statusDot.className = 'status-dot pulsing demo';
      statusText.textContent = 'Demo Mode (Offline)';
      isOllamaOnline = false;
    }
  }

  // Toggle Chat window view
  function toggleChat() {
    if (isChatOpen) {
      closeChat();
    } else {
      openChat();
    }
  }

  function openChat() {
    chatbotWrapper.classList.add('active');
    isChatOpen = true;
    chatInput.focus();
    
    // Automatically trigger greeting if first open
    if (!hasGreeted) {
      triggerInitialGreeting();
    }
  }

  function closeChat() {
    chatbotWrapper.classList.remove('active');
    isChatOpen = false;
  }

  function openChatAndGreet() {
    openChat();
    if (!hasGreeted) {
      triggerInitialGreeting();
    }
  }

  // Resets the chat history and starts a new session
  function resetChat() {
    if (isAiResponding) return; // Prevent reset during AI answer stream
    
    // Clear messages save for welcome-card
    chatMessages.innerHTML = '';
    chatMessages.appendChild(welcomeCard);
    welcomeCard.style.display = 'flex';
    
    hasGreeted = false;
    triggerInitialGreeting();
  }

  // Trigger greeting from Ollama
  async function triggerInitialGreeting() {
    if (hasGreeted || isAiResponding) return;
    
    hasGreeted = true;
    welcomeCard.style.display = 'none';

    // Check status again to be fresh
    await checkServerStatus();

    // Create bot message placeholder for streaming greeting
    const botMessageEl = createMessageElement('bot', '');
    const bubbleEl = botMessageEl.querySelector('.message-bubble');
    chatMessages.appendChild(botMessageEl);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    isAiResponding = true;
    setTypingState(true);

    try {
      const response = await fetch('/api/greet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      if (!response.ok) throw new Error('Failed to fetch greeting');
      
      setTypingState(false);
      await readStream(response, bubbleEl);
      
    } catch (err) {
      console.error(err);
      setTypingState(false);
      bubbleEl.textContent = "Welcome to ApexDigital! Gearing up to build amazing products. How can I help you today?";
    } finally {
      isAiResponding = false;
      // Offer services after greeting
      showServicesRadioButtons();
    }
  }

  // Open Chat window and trigger a query directly for a clicked service card
  function openChatWithService(serviceName) {
    openChat();
    
    // If not greeted, greet first, then query service. Otherwise just query service.
    if (!hasGreeted) {
      hasGreeted = true;
      welcomeCard.style.display = 'none';
      
      // Perform inline greeting followed by the service query
      // First, get a fast simulated greeting
      const botMessageEl = createMessageElement('bot', "Hello! Thanks for clicking on our services. I'd love to tell you more.");
      chatMessages.appendChild(botMessageEl);
      chatMessages.scrollTop = chatMessages.scrollHeight;
      
      setTimeout(() => {
        handleServiceSelection(serviceName);
      }, 1000);
    } else {
      handleServiceSelection(serviceName);
    }
  }

  // Renders the interactive radio button menu in the chatbot
  function showServicesRadioButtons() {
    const servicesId = 'services-' + Date.now();
    const serviceDiv = document.createElement('div');
    serviceDiv.className = 'message bot';
    serviceDiv.innerHTML = `
      <div class="message-bubble">
        <p class="services-radio-title">Explore Our Services</p>
        <p style="margin-bottom: 12px; font-size: 0.85rem; color: var(--text-muted);">Select a service using the options below to learn details:</p>
        <div class="services-radio-container" id="${servicesId}">
          <label class="service-radio-item">
            <input type="radio" name="chat-service" value="Website">
            <span class="radio-card">
              <span class="radio-circle"></span>
              <span class="radio-label"><i data-lucide="globe"></i> Website Development</span>
            </span>
          </label>
          <label class="service-radio-item">
            <input type="radio" name="chat-service" value="Application">
            <span class="radio-card">
              <span class="radio-circle"></span>
              <span class="radio-label"><i data-lucide="smartphone"></i> Application Development</span>
            </span>
          </label>
          <label class="service-radio-item">
            <input type="radio" name="chat-service" value="SEO">
            <span class="radio-card">
              <span class="radio-circle"></span>
              <span class="radio-label"><i data-lucide="trending-up"></i> SEO Optimization</span>
            </span>
          </label>
          <label class="service-radio-item">
            <input type="radio" name="chat-service" value="Digital Marketing">
            <span class="radio-card">
              <span class="radio-circle"></span>
              <span class="radio-label"><i data-lucide="megaphone"></i> Digital Marketing</span>
            </span>
          </label>
          <label class="service-radio-item">
            <input type="radio" name="chat-service" value="Marketing">
            <span class="radio-card">
              <span class="radio-circle"></span>
              <span class="radio-label"><i data-lucide="layers"></i> Brand Marketing</span>
            </span>
          </label>
        </div>
      </div>
      <span class="message-time">${getCurrentTime()}</span>
    `;
    
    chatMessages.appendChild(serviceDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    // Refresh icons inside dynamic content
    if (window.lucide) {
      window.lucide.createIcons();
    }

    // Attach listener to radio container
    const container = document.getElementById(servicesId);
    const radios = container.querySelectorAll('input[type="radio"]');
    
    radios.forEach(radio => {
      radio.addEventListener('change', (e) => {
        if (isAiResponding) {
          radio.checked = false; // block inputs during streaming response
          return;
        }
        
        const selectedValue = e.target.value;
        
        // Disable and style this radio group to lock in choice
        radios.forEach(r => {
          r.disabled = true;
          r.closest('.service-radio-item').classList.add('submitted');
        });

        // Trigger selection flow
        handleServiceSelection(selectedValue);
      });
    });
  }

  // Handles the selection of a service
  async function handleServiceSelection(serviceName) {
    if (isAiResponding) return;

    // Append User selection bubble
    const userMessageEl = createMessageElement('user', `Tell me about your ${serviceName} service.`);
    chatMessages.appendChild(userMessageEl);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    // Show bot typing indicator
    isAiResponding = true;
    setTypingState(true);

    // Create placeholder for bot response
    const botMessageEl = createMessageElement('bot', '');
    const bubbleEl = botMessageEl.querySelector('.message-bubble');
    chatMessages.appendChild(botMessageEl);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ service: serviceName })
      });

      if (!response.ok) throw new Error('Service query failed');

      setTypingState(false);
      await readStream(response, bubbleEl);

    } catch (err) {
      console.error(err);
      setTypingState(false);
      bubbleEl.textContent = `Apologies, I couldn't load details for ${serviceName}. However, you can email our digital specialist team to discuss your project!`;
    } finally {
      isAiResponding = false;
      // Offer radio selection again
      setTimeout(() => {
        showServicesRadioButtons();
      }, 1000);
    }
  }

  // Handling manual text input submits
  async function handleFormSubmit(e) {
    e.preventDefault();
    if (isAiResponding) return;

    const query = chatInput.value.trim();
    if (!query) return;

    // Clear input box
    chatInput.value = '';

    // Append User message
    const userMessageEl = createMessageElement('user', query);
    chatMessages.appendChild(userMessageEl);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    // Toggle typing indicator
    isAiResponding = true;
    setTypingState(true);

    // Create bot answer placeholder
    const botMessageEl = createMessageElement('bot', '');
    const bubbleEl = botMessageEl.querySelector('.message-bubble');
    chatMessages.appendChild(botMessageEl);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: query })
      });

      if (!response.ok) throw new Error('Chat failed');

      setTypingState(false);
      await readStream(response, bubbleEl);

    } catch (err) {
      console.error(err);
      setTypingState(false);
      bubbleEl.textContent = "I'm having trouble connecting to Ollama right now. Please select one of our quick options or try again later!";
    } finally {
      isAiResponding = false;
      // Scroll bottom
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }
  }

  // ==================== Streams & UI Helpers ====================

  // Helper to read and decode streaming event sources from Express backend
  async function readStream(response, containerElement) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop(); // save incomplete line back to buffer

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const dataStr = line.slice(6).trim();
          if (dataStr === '[DONE]') {
            break;
          }
          
          try {
            const parsed = JSON.parse(dataStr);
            if (parsed.text) {
              containerElement.textContent += parsed.text;
              chatMessages.scrollTop = chatMessages.scrollHeight;
            }
          } catch (e) {
            // Noise parsing error
          }
        }
      }
    }
  }

  // Helper to construct a chat message element structure
  function createMessageElement(sender, text) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender}`;
    messageDiv.innerHTML = `
      <div class="message-bubble">${escapeHtml(text)}</div>
      <span class="message-time">${getCurrentTime()}</span>
    `;
    return messageDiv;
  }

  // Control the typing state indicator
  function setTypingState(show) {
    // Check if indicator already exists
    const existingIndicator = document.getElementById('chat-typing-indicator');
    
    if (show && !existingIndicator) {
      const indicatorDiv = document.createElement('div');
      indicatorDiv.className = 'message bot';
      indicatorDiv.id = 'chat-typing-indicator';
      indicatorDiv.innerHTML = `
        <div class="message-bubble typing-indicator">
          <span class="typing-dot"></span>
          <span class="typing-dot"></span>
          <span class="typing-dot"></span>
        </div>
      `;
      chatMessages.appendChild(indicatorDiv);
      chatMessages.scrollTop = chatMessages.scrollHeight;
    } else if (!show && existingIndicator) {
      existingIndicator.remove();
    }
  }

  // Helpers
  function getCurrentTime() {
    const now = new Date();
    let hours = now.getHours();
    let minutes = now.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12; // 0 should be 12
    minutes = minutes < 10 ? '0' + minutes : minutes;
    return `${hours}:${minutes} ${ampm}`;
  }

  function escapeHtml(text) {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }
});
