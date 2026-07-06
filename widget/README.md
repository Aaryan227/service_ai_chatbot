# ApexBot AI - Portable Chatbot Widget

This folder contains a fully self-contained, portable AI Chatbot widget integrated with Ollama. It has been scoped with unique CSS classes (prefixed with `apx-`) to prevent styling conflicts with any host website.

We provide both **Python (FastAPI)** and **Node.js (Express)** backend options for hosting.

## 📦 Contents

1. [widget.html](file:///d:/service_chatbot/widget/widget.html): The raw HTML snippet for the widget. Copy and paste this directly before the closing `</body>` tag of your site.
2. [widget.css](file:///d:/service_chatbot/widget/widget.css): The styles for the launcher, window, chat bubbles, radio menus, and typing animations. Include this in your website's `<head>`.
3. [widget.js](file:///d:/service_chatbot/widget/widget.js): The frontend logic (handles toggle states, SSE streaming, radio menus, API requests). Include this in your site.
4. [app.py](file:///d:/service_chatbot/widget/app.py): **(Python FastAPI)** Standalone backend with CORS support and static file hosting.
5. [server.js](file:///d:/service_chatbot/widget/server.js): **(Node.js Express)** Standalone Node backend proxying Ollama requests.
6. [index.html](file:///d:/service_chatbot/widget/index.html): A sandbox host page for testing.

---

## 🚀 Quick Integration Guide

### Step 1: Add HTML & Styles
Paste the content of [widget.html](file:///d:/service_chatbot/widget/widget.html) at the bottom of your website's `index.html` (inside the `<body>`).
Link the stylesheet in the `<head>` of your website:
```html
<link rel="stylesheet" href="widget.css">
<!-- Also include Lucide Icons for iconography -->
<script src="https://unpkg.com/lucide@latest"></script>
```

### Step 2: Include the JS Logic
Include the script at the bottom of your HTML:
```html
<script src="widget.js"></script>
```

### Step 3: Run the Backend (Choose Python or Node)

#### Option A: Python (FastAPI)
1. Install Python dependencies:
   ```bash
   pip install fastapi uvicorn httpx
   ```
2. Start the FastAPI server:
   ```bash
   python app.py
   ```
3. Open `http://localhost:3000` to access the sandbox environment.

#### Option B: Node.js (Express)
1. Install Node dependencies:
   ```bash
   npm install express cors
   ```
2. Start the Express server:
   ```bash
   node server.js
   ```
3. Open `http://localhost:3000` to access the sandbox environment.

*Note: If your backend is hosted on a different domain than the website, configure the `API_BASE` variable inside `widget.js` to point to it (e.g. `const API_BASE = 'http://localhost:3000';`).*
