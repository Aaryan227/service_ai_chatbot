/**
 * ApexBot AI - Portable Chatbot Widget Client Logic
 * Scoped with 'apx-' prefixes to avoid variable and selector pollution.
 */
document.addEventListener('DOMContentLoaded', () => {
  // Configuration: Set this to your backend server URL if hosted on a different domain.
  // For local development on the same origin, leave it as an empty string.
  const API_BASE = '';

  // DOM Elements
  const botWrapper = document.getElementById('apx-bot-wrapper');
  const launcher = document.getElementById('apx-launcher');
  const chatWindow = document.getElementById('apx-chat-window');
  const closeBtn = document.getElementById('apx-close-btn');
  const refreshBtn = document.getElementById('apx-refresh-btn');
  const welcomeCard = document.getElementById('apx-welcome-card');
  const welcomeTrigger = document.getElementById('apx-welcome-trigger');
  const chatMessages = document.getElementById('apx-chat-messages');
  const chatForm = document.getElementById('apx-chat-form');
  const chatInput = document.getElementById('apx-chat-input');
  const statusDot = document.getElementById('apx-status-dot');
  const statusText = document.getElementById('apx-status-text');
  
  // Widget State variables
  let isChatOpen = false;
  let hasGreeted = false;
  let isAiResponding = false;

  // Initialize Lucide icons on page load if available
  if (window.lucide) {
    window.lucide.createIcons();
  }

  // Check Ollama/Server status on start
  checkServerStatus();

  // Event Listeners
  launcher.addEventListener('click', toggleChat);
  closeBtn.addEventListener('click', closeChat);
  refreshBtn.addEventListener('click', resetChat);
  welcomeTrigger.addEventListener('click', triggerInitialGreeting);
  chatForm.addEventListener('submit', handleFormSubmit);

  // Close chat window when clicking outside the wrapper
  document.addEventListener('click', (e) => {
    if (isChatOpen && !botWrapper.contains(e.target)) {
      closeChat();
    }
  });

  // ==================== Core Operations ====================

  // Check backend server status for Ollama connectivity
  async function checkServerStatus() {
    try {
      const res = await fetch(`${API_BASE}/api/status`);
      const data = await res.json();
      
      statusDot.className = 'apx-status-dot apx-pulsing';
      if (data.online) {
        statusDot.classList.add('online');
        statusText.textContent = `Online (${data.model})`;
      } else {
        statusDot.classList.add('demo');
        statusText.textContent = 'Demo Mode';
      }
    } catch (err) {
      console.error('Failed to fetch server status:', err);
      statusDot.className = 'apx-status-dot apx-pulsing demo';
      statusText.textContent = 'Demo Mode (Offline)';
    }
  }

  function toggleChat() {
    if (isChatOpen) {
      closeChat();
    } else {
      openChat();
    }
  }

  function openChat() {
    botWrapper.classList.add('active');
    isChatOpen = true;
    chatInput.focus();
    
    // Automatically greet if first open
    if (!hasGreeted) {
      triggerInitialGreeting();
    }
  }

  function closeChat() {
    botWrapper.classList.remove('active');
    isChatOpen = false;
  }

  // Clear chat history and trigger fresh welcome flow
  function resetChat() {
    if (isAiResponding) return;
    
    chatMessages.innerHTML = '';
    chatMessages.appendChild(welcomeCard);
    welcomeCard.style.display = 'flex';
    
    hasGreeted = false;
    triggerInitialGreeting();
  }

  // Call the greet endpoint to fetch dynamic greeting
  async function triggerInitialGreeting() {
    if (hasGreeted || isAiResponding) return;
    
    hasGreeted = true;
    welcomeCard.style.display = 'none';

    // Verify online status
    await checkServerStatus();

    // Create placeholder for greeting stream
    const botMessageEl = createMessageElement('apx-bot', '');
    const bubbleEl = botMessageEl.querySelector('.apx-message-bubble');
    chatMessages.appendChild(botMessageEl);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    isAiResponding = true;
    setTypingState(true);

    try {
      const response = await fetch(`${API_BASE}/api/greet`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      if (!response.ok) throw new Error('Greeting failed');
      
      setTypingState(false);
      await readStream(response, bubbleEl);
      
    } catch (err) {
      console.error(err);
      setTypingState(false);
      bubbleEl.textContent = "Welcome to our website! How can I help you discover our premium web and branding solutions today?";
    } finally {
      isAiResponding = false;
      showServicesRadioButtons();
    }
  }

  // Render the service options as custom radio controls inside the chat history
  function showServicesRadioButtons() {
    const radioContainerId = 'apx-radios-' + Date.now();
    const serviceDiv = document.createElement('div');
    serviceDiv.className = 'apx-message apx-bot';
    serviceDiv.innerHTML = `
      <div class="apx-message-bubble">
        <p class="apx-radio-title">Explore Our Services</p>
        <p style="margin-bottom: 12px; font-size: 0.85rem; color: var(--apx-text-muted);">Select an option below to learn details:</p>
        <div class="apx-radio-container" id="${radioContainerId}">
          <label class="apx-radio-item">
            <input type="radio" name="chat-service" value="Website">
            <span class="apx-radio-card">
              <span class="apx-radio-circle"></span>
              <span class="apx-radio-label"><i data-lucide="globe"></i> Website Development</span>
            </span>
          </label>
          <label class="apx-radio-item">
            <input type="radio" name="chat-service" value="Application">
            <span class="apx-radio-card">
              <span class="apx-radio-circle"></span>
              <span class="apx-radio-label"><i data-lucide="smartphone"></i> Application Development</span>
            </span>
          </label>
          <label class="apx-radio-item">
            <input type="radio" name="chat-service" value="SEO">
            <span class="apx-radio-card">
              <span class="apx-radio-circle"></span>
              <span class="apx-radio-label"><i data-lucide="trending-up"></i> SEO Optimization</span>
            </span>
          </label>
          <label class="apx-radio-item">
            <input type="radio" name="chat-service" value="Digital Marketing">
            <span class="apx-radio-card">
              <span class="apx-radio-circle"></span>
              <span class="apx-radio-label"><i data-lucide="megaphone"></i> Digital Marketing</span>
            </span>
          </label>
          <label class="apx-radio-item">
            <input type="radio" name="chat-service" value="Marketing">
            <span class="apx-radio-card">
              <span class="apx-radio-circle"></span>
              <span class="apx-radio-label"><i data-lucide="layers"></i> Brand Marketing</span>
            </span>
          </label>
        </div>
      </div>
      <span class="apx-message-time">${getCurrentTime()}</span>
    `;
    
    chatMessages.appendChild(serviceDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    // Render icons inside dynamic HTML
    if (window.lucide) {
      window.lucide.createIcons();
    }

    const container = document.getElementById(radioContainerId);
    const radios = container.querySelectorAll('input[type="radio"]');
    
    radios.forEach(radio => {
      radio.addEventListener('change', (e) => {
        if (isAiResponding) {
          radio.checked = false;
          return;
        }
        
        const selectedValue = e.target.value;
        
        // Lock selections in this radio container
        radios.forEach(r => {
          r.disabled = true;
          r.closest('.apx-radio-item').classList.add('apx-submitted');
        });

        handleServiceSelection(selectedValue);
      });
    });
  }

  // Trigger query for selected service
  async function handleServiceSelection(serviceName) {
    if (isAiResponding) return;

    // Append User selected text bubble
    const userMessageEl = createMessageElement('apx-user', `Tell me about your ${serviceName} service.`);
    chatMessages.appendChild(userMessageEl);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    isAiResponding = true;
    setTypingState(true);

    const botMessageEl = createMessageElement('apx-bot', '');
    const bubbleEl = botMessageEl.querySelector('.apx-message-bubble');
    chatMessages.appendChild(botMessageEl);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    try {
      const response = await fetch(`${API_BASE}/api/chat`, {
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
      bubbleEl.textContent = `Sorry, I wasn't able to load details for the ${serviceName} service. Feel free to contact our support team.`;
    } finally {
      isAiResponding = false;
      setTimeout(() => {
        showInquiryForm(serviceName);
      }, 1000);
    }
  }

  // Render the project inquiry form for a specific service
  function showInquiryForm(serviceName) {
    const formId = 'apx-form-' + Date.now();
    const servicePrices = {
      "Website": "$1,200",
      "Application": "$3,500",
      "SEO": "$600 / mo",
      "Digital Marketing": "$800 / mo",
      "Marketing": "$500"
    };
    
    const price = servicePrices[serviceName] || "$500";
    
    const formDiv = document.createElement('div');
    formDiv.className = 'apx-message apx-bot';
    formDiv.innerHTML = `
      <div class="apx-message-bubble" style="width: 100%;">
        <p style="font-weight: 600; color: var(--apx-secondary); margin-bottom: 8px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.05em;">Project Inquiry</p>
        <p style="font-size: 0.82rem; color: var(--apx-text-muted); margin-bottom: 12px;">Fill out the details below to request this service:</p>
        
        <form class="apx-form-card" id="${formId}">
          <div class="apx-form-group">
            <span class="apx-form-label">Service Type</span>
            <div class="apx-form-read">${serviceName}</div>
          </div>
          <div class="apx-form-group">
            <span class="apx-form-label">Starting Price</span>
            <div class="apx-form-read">${price}</div>
          </div>
          <div class="apx-form-group">
            <label class="apx-form-label" for="${formId}-reqs">What do you want us to do?</label>
            <textarea class="apx-form-textarea" id="${formId}-reqs" placeholder="Describe the scope, features, or details..." required></textarea>
          </div>
          <div class="apx-form-group">
            <label class="apx-form-label" for="${formId}-budget">Client's Budget</label>
            <select class="apx-form-select" id="${formId}-budget" required>
              <option value="" disabled selected>Select your budget range...</option>
              <option value="Under $1,000">Under $1,000</option>
              <option value="$1,000 - $3,000">$1,000 - $3,000</option>
              <option value="$3,000 - $7,000">$3,000 - $7,000</option>
              <option value="$7,000 - $15,000">$7,000 - $15,000</option>
              <option value="$15,000+">$15,000+</option>
            </select>
          </div>
          <button type="submit" class="apx-form-btn-submit">Submit Inquiry</button>
        </form>
      </div>
      <span class="apx-message-time">${getCurrentTime()}</span>
    `;
    
    chatMessages.appendChild(formDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    
    const formElement = document.getElementById(formId);
    formElement.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const reqsVal = document.getElementById(`${formId}-reqs`).value.trim();
      const budgetVal = document.getElementById(`${formId}-budget`).value;
      
      if (isAiResponding) return;
      
      // Disable form inputs immediately
      const submitBtn = formElement.querySelector('.apx-form-btn-submit');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting...';
      formElement.querySelectorAll('textarea, select').forEach(el => el.disabled = true);
      
      isAiResponding = true;
      
      try {
        const response = await fetch(`${API_BASE}/api/submit_inquiry`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            service: serviceName,
            requirements: reqsVal,
            budget: budgetVal
          })
        });
        
        if (!response.ok) throw new Error('Submission failed');
        const result = await response.json();
        
        // Show success state in place of the form
        formElement.parentNode.innerHTML = `
          <p style="font-weight: 600; color: #10b981; margin-bottom: 6px; font-size: 0.85rem;"><i data-lucide="check-circle" style="width: 16px; height: 16px; display: inline-block; vertical-align: text-bottom; margin-right: 4px;"></i> Details Recorded!</p>
          <p style="font-size: 0.82rem; color: var(--apx-text-main); margin-bottom: 12px;">We've saved your requirements and budget inside our database for analysis. You can download a PDF copy of your inquiry details using the button below:</p>
          <a class="apx-btn-success" href="${result.pdf_url}" target="_blank">
            <i data-lucide="download"></i> Download Inquiry PDF
          </a>
        `;
        
        // Refresh dynamic icons
        if (window.lucide) {
          window.lucide.createIcons();
        }
        
      } catch (err) {
        console.error(err);
        // Reset form inputs for retry
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Inquiry';
        formElement.querySelectorAll('textarea, select').forEach(el => el.disabled = false);
        alert('Failed to submit inquiry. Please try again.');
      } finally {
        isAiResponding = false;
        chatMessages.scrollTop = chatMessages.scrollHeight;
        
        // Offer services selection again to allow exploring other services
        setTimeout(() => {
          showServicesRadioButtons();
        }, 1500);
      }
    });
  }

  // Handle standard user text submit
  async function handleFormSubmit(e) {
    e.preventDefault();
    if (isAiResponding) return;

    const query = chatInput.value.trim();
    if (!query) return;

    chatInput.value = '';

    const userMessageEl = createMessageElement('apx-user', query);
    chatMessages.appendChild(userMessageEl);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    isAiResponding = true;
    setTypingState(true);

    const botMessageEl = createMessageElement('apx-bot', '');
    const bubbleEl = botMessageEl.querySelector('.apx-message-bubble');
    chatMessages.appendChild(botMessageEl);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    try {
      const response = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: query })
      });

      if (!response.ok) throw new Error('Query failed');

      setTypingState(false);
      await readStream(response, bubbleEl);

    } catch (err) {
      console.error(err);
      setTypingState(false);
      bubbleEl.textContent = "I experienced a connection issue with Ollama. Please click one of the quick options or try again later!";
    } finally {
      isAiResponding = false;
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }
  }

  // ==================== Stream Readers & Helpers ====================

  async function readStream(response, containerElement) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop(); // save incomplete line in buffer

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
            // Noise parser catch
          }
        }
      }
    }
  }

  function createMessageElement(sender, text) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `apx-message ${sender}`;
    messageDiv.innerHTML = `
      <div class="apx-message-bubble">${escapeHtml(text)}</div>
      <span class="apx-message-time">${getCurrentTime()}</span>
    `;
    return messageDiv;
  }

  function setTypingState(show) {
    const existing = document.getElementById('apx-typing-indicator');
    
    if (show && !existing) {
      const indicatorDiv = document.createElement('div');
      indicatorDiv.className = 'apx-message apx-bot';
      indicatorDiv.id = 'apx-typing-indicator';
      indicatorDiv.innerHTML = `
        <div class="apx-message-bubble apx-typing-indicator">
          <span class="apx-typing-dot"></span>
          <span class="apx-typing-dot"></span>
          <span class="apx-typing-dot"></span>
        </div>
      `;
      chatMessages.appendChild(indicatorDiv);
      chatMessages.scrollTop = chatMessages.scrollHeight;
    } else if (!show && existing) {
      existing.remove();
    }
  }

  function getCurrentTime() {
    const now = new Date();
    let hours = now.getHours();
    let minutes = now.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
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
