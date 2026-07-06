from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
import httpx
import json
import asyncio
import os
import random
import sqlite3
from urllib.parse import urlencode

# ReportLab imports for generating PDFs
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors

DATABASE_FILE = "inquiries.db"

SERVICE_PRICES = {
    "website": "$1,200",
    "application": "$3,500",
    "seo": "$600 / mo",
    "digital marketing": "$800 / mo",
    "marketing": "$500"
}

def init_db():
    try:
        conn = sqlite3.connect(DATABASE_FILE)
        cursor = conn.cursor()
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS inquiries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                service TEXT,
                starting_price TEXT,
                requirements TEXT,
                budget TEXT,
                google_form_link TEXT
            )
        """)
        conn.commit()
        conn.close()
    except Exception as e:
        print(f"Error initializing SQLite DB: {e}")

# Function to generate a styled PDF report for project inquiries
def generate_inquiry_pdf(inquiry_id, timestamp, service, price, requirements, budget):
    try:
        pdf_dir = os.path.join(os.path.dirname(__file__), "inquiries_pdf")
        if not os.path.exists(pdf_dir):
            os.makedirs(pdf_dir)
            
        filename = f"inquiry_{inquiry_id}.pdf"
        filepath = os.path.join(pdf_dir, filename)
        
        doc = SimpleDocTemplate(
            filepath, pagesize=letter,
            rightMargin=40, leftMargin=40, topMargin=40, bottomMargin=40
        )
        story = []
        
        # Styles
        styles = getSampleStyleSheet()
        
        title_style = ParagraphStyle(
            'DocTitle',
            parent=styles['Heading1'],
            fontName='Helvetica-Bold',
            fontSize=22,
            leading=26,
            textColor=colors.HexColor('#9333ea'),  # Purple accent
            spaceAfter=8
        )
        
        subtitle_style = ParagraphStyle(
            'DocSubtitle',
            parent=styles['Normal'],
            fontName='Helvetica-Oblique',
            fontSize=9,
            leading=11,
            textColor=colors.HexColor('#6b7280'),
            spaceAfter=25
        )
        
        section_title_style = ParagraphStyle(
            'SectionTitle',
            parent=styles['Heading2'],
            fontName='Helvetica-Bold',
            fontSize=13,
            leading=16,
            textColor=colors.HexColor('#06b6d4'),  # Cyan accent
            spaceBefore=20,
            spaceAfter=10
        )
        
        body_style = ParagraphStyle(
            'BodyCustom',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=10,
            leading=14,
            textColor=colors.HexColor('#374151')
        )
        
        label_style = ParagraphStyle(
            'LabelCustom',
            parent=body_style,
            fontName='Helvetica-Bold',
            textColor=colors.HexColor('#4b5563')
        )
        
        # Document Header
        story.append(Paragraph("ApexDigital | Client Project Brief", title_style))
        story.append(Paragraph(f"Created automatically on {timestamp}", subtitle_style))
        story.append(Spacer(1, 10))
        
        # Details Table
        data = [
            [Paragraph("Inquiry ID", label_style), Paragraph(f"#{inquiry_id}", body_style)],
            [Paragraph("Service Requested", label_style), Paragraph(service, body_style)],
            [Paragraph("Starting Base Price", label_style), Paragraph(price, body_style)],
            [Paragraph("Client Declared Budget", label_style), Paragraph(budget, body_style)]
        ]
        
        t = Table(data, colWidths=[150, 380])
        t.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#f9fafb')),
            ('ALIGN', (0,0), (-1,-1), 'LEFT'),
            ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
            ('TOPPADDING', (0,0), (-1,-1), 8),
            ('BOTTOMPADDING', (0,0), (-1,-1), 8),
            ('LEFTPADDING', (0,0), (-1,-1), 12),
            ('RIGHTPADDING', (0,0), (-1,-1), 12),
            ('LINEBELOW', (0,0), (-1,-2), 0.5, colors.HexColor('#e5e7eb')),
            ('BOX', (0,0), (-1,-1), 1, colors.HexColor('#d1d5db'))
        ]))
        
        story.append(t)
        story.append(Spacer(1, 15))
        
        # Requirements details section
        story.append(Paragraph("Project Requirements & Target Deliverables", section_title_style))
        
        # Format requirements line breaks for paragraph rendering
        formatted_reqs = requirements.replace("\n", "<br/>")
        story.append(Paragraph(formatted_reqs, body_style))
        
        # Footer branding
        story.append(Spacer(1, 40))
        footer_style = ParagraphStyle(
            'FooterCustom',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=8,
            leading=10,
            alignment=1,  # Centered
            textColor=colors.HexColor('#9ca3af')
        )
        story.append(Paragraph("This document contains client parameters saved in the ApexDigital lead database.<br/>ApexDigital © 2026. All rights reserved.", footer_style))
        
        doc.build(story)
        print(f"Generated PDF: {filepath}")
    except Exception as e:
        print(f"Error generating ReportLab PDF: {e}")

# Initialize database on module load
init_db()

app = FastAPI()

# Enable CORS for cross-origin widget integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

OLLAMA_HOST = os.getenv("OLLAMA_HOST", "http://127.0.0.1:11434")

# Helper to find best available Ollama model
async def get_available_model():
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(f"{OLLAMA_HOST}/api/tags", timeout=3.0)
            if response.status_code != 200:
                return None
            data = response.json()
            models = data.get("models", [])
            if not models:
                return None
            
            names = [m["name"] for m in models]
            if "llama3.2:1b" in names:
                return "llama3.2:1b"
            if "llama3:latest" in names:
                return "llama3:latest"
            
            # Fallback to any model containing '1b'
            for name in names:
                if "1b" in name:
                    return name
            for name in names:
                if "llama3" in name:
                    return name
            return names[0]
    except Exception:
        return None

# Check backend and Ollama status
@app.get("/api/status")
async def get_status():
    model = await get_available_model()
    if model:
        return {"online": True, "model": model}
    else:
        return {"online": False, "message": "Ollama is offline. Running in Demo Mode."}

# Mock streaming generator (for Demo mode word-by-word streaming)
async def stream_mock_response(text: str):
    words = text.split(" ")
    for index, word in enumerate(words):
        space = "" if index == len(words) - 1 else " "
        chunk = {"text": word + space}
        yield f"data: {json.dumps(chunk)}\n\n"
        await asyncio.sleep(0.08) # word typing simulation delay
    yield "data: [DONE]\n\n"

# Live Ollama streaming generator
async def stream_ollama_response(model: str, prompt: str):
    try:
        async with httpx.AsyncClient() as client:
            # Set a high timeout because loading weights into RAM can be slow
            async with client.stream(
                "POST",
                f"{OLLAMA_HOST}/api/generate",
                json={
                    "model": model,
                    "prompt": prompt,
                    "stream": True,
                    "options": {
                        "temperature": 0.75
                    }
                },
                timeout=60.0
            ) as response:
                if response.status_code != 200:
                    async for chunk in stream_mock_response("I apologize, but I encountered a connection issue with Ollama."):
                        yield chunk
                    return

                async for line in response.aiter_lines():
                    if not line:
                        continue
                    try:
                        parsed = json.loads(line)
                        response_text = parsed.get("response")
                        if response_text:
                            chunk = {"text": response_text}
                            yield f"data: {json.dumps(chunk)}\n\n"
                    except Exception:
                        pass
        yield "data: [DONE]\n\n"
    except Exception as e:
        print(f"Ollama stream error: {e}")
        async for chunk in stream_mock_response("I experienced a connection issue with Ollama."):
            yield chunk

# Greet Endpoint
@app.post("/api/greet")
async def greet():
    model = await get_available_model()
    system_prompt = (
        "You are ApexBot, the AI assistant for ApexDigital. Greet the website visitor who just tapped your logo. "
        "Write a single, warm, welcoming sentence speaking DIRECTLY to the visitor. "
        "Do NOT output any introductory explanation, meta-text, or quotation marks. "
        "Output ONLY the words you are saying to the visitor. Keep it under two sentences."
        "Everytime the greeting should be different from the previous one."
    )
    
    if not model:
        fallback_greetings = [
            "Hello! Welcome to ApexDigital. I'm your AI Assistant. How's your day going?",
            "Hi there! Welcome to ApexDigital. Ready to elevate your digital presence today?",
            "Welcome! I'm the ApexDigital Assistant. It's great to have you here—how can I help you shine online?",
            "Greetings! Welcome to ApexDigital. Let's make something amazing together today!"
        ]
        greeting = random.choice(fallback_greetings)
        return StreamingResponse(stream_mock_response(greeting), media_type="text/event-stream")
        
    return StreamingResponse(stream_ollama_response(model, system_prompt), media_type="text/event-stream")

# Chat Query Endpoint (handles services and custom text queries)
@app.post("/api/chat")
async def chat(request: Request):
    data = await request.json()
    message = data.get("message")
    service = data.get("service")
    model = await get_available_model()
    
    prompt = ""
    if service:
        service_descriptions = {
            "website": (
                "Create a stunning explanation of our custom Website Design & Development service. "
                "Mention high-performance code, custom animations, SEO-friendly architecture, and conversion-focused design. "
                "Keep it friendly, persuasive, and under 3 sentences. "
                "End with a subtle prompt asking if they want to build a new site or revamp an old one."
            ),
            "application": (
                "Create a thrilling description of our Web & Mobile Application Development service. "
                "Mention building cross-platform apps (iOS, Android, Web) using technologies like React Native and Node, "
                "emphasizing sleek UI, offline capability, and scaling. Keep it under 3 sentences. "
                "End with a prompt asking about their app idea."
            ),
            "seo": (
                "Explain our Search Engine Optimization (SEO) service in a highly impactful way. "
                "Mention keyword research, technical SEO, on-page optimization, content strategy, and driving high-intent "
                "organic traffic that actually converts. Keep it under 3 sentences. End by asking for their website URL to analyze."
            ),
            "digital marketing": (
                "Pitch our Digital Marketing services. Focus on high-converting paid ads (Google, Meta), "
                "data-driven social campaigns, lead generation, and maximizing return on ad spend (ROAS). "
                "Keep it under 3 sentences. End by asking about their target audience."
            ),
            "marketing": (
                "Describe our Brand Marketing & Strategy services. Mention positioning, identity design, "
                "marketing funnels, and building a loyal community around their brand. "
                "Keep it under 3 sentences. End by asking what their core business goal is."
            )
        }
        key = service.lower()
        prompt = service_descriptions.get(key, f"Explain our {service} services in 2-3 sentences. Keep it professional.")
    else:
        prompt = message
        
    if not model:
        mock_reply = ""
        if service:
            key = service.lower()
            if key == 'website':
                mock_reply = "We build high-performance, bespoke websites tailored to grow your business. Our solutions are fully responsive, SEO-optimized, and built with modern UI/UX principles. Would you like to build a new site from scratch or redesign an existing one?"
            elif key == 'application':
                mock_reply = "We design and build state-of-the-art mobile and web applications. From iOS and Android apps to complex web dashboards, we deliver scalable, secure, and intuitive platforms. Do you have a project brief or app idea you'd like to share?"
            elif key == 'seo':
                mock_reply = "Our Search Engine Optimization (SEO) services help your business rank at the top of Google. We handle technical audits, keyword optimization, and link-building to drive high-intent organic traffic. What is your website's URL? We'd love to run a free audit."
            elif key == 'digital marketing':
                mock_reply = "We craft data-driven digital marketing campaigns that maximize ROI. By leveraging targeted social media ads, search ads, and remarketing, we turn browsers into loyal customers. Which platform (Meta, Google, LinkedIn) are you looking to advertise on?"
            elif key == 'marketing':
                mock_reply = "Our brand marketing services establish a powerful voice and visual identity for your business. We build cohesive marketing funnels, brand guidelines, and high-impact design assets. What is the main message you want your brand to convey?"
            else:
                mock_reply = f"We offer comprehensive {service} solutions. Could you tell me a bit more about what you're hoping to achieve?"
        else:
            mock_reply = "I am currently running in Demo Mode since my Ollama connection is offline. However, I can still guide you through our standard digital services! Feel free to choose one of the options."
            
        return StreamingResponse(stream_mock_response(mock_reply), media_type="text/event-stream")

    system_instruction = (
        "You are 'ApexBot', the helpful AI assistant for ApexDigital agency. Answer the user prompt directly, "
        "concisely, and professionally. Speak directly to the user. Do NOT start your response with "
        "introductory phrases like 'Here is an explanation' or 'Sure, here is...'. Keep your response under 3 sentences."
    )
    full_prompt = f"{system_instruction}\n\nUser Query: ${prompt}\n\nResponse:"
    
    return StreamingResponse(stream_ollama_response(model, full_prompt), media_type="text/event-stream")

# API endpoint to submit a project inquiry
@app.post("/api/submit_inquiry")
async def submit_inquiry(request: Request):
    data = await request.json()
    service = data.get("service", "")
    requirements = data.get("requirements", "")
    budget = data.get("budget", "")
    
    price = SERVICE_PRICES.get(service.lower(), "$500")
    
    # Generate timestamp
    from datetime import datetime
    timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    
    inquiry_id = 1
    pdf_url = ""
    
    # Insert record into SQLite DB
    try:
        conn = sqlite3.connect(DATABASE_FILE)
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO inquiries (timestamp, service, starting_price, requirements, budget, google_form_link) VALUES (?, ?, ?, ?, ?, ?)",
            (timestamp, service, price, requirements, budget, "")
        )
        conn.commit()
        inquiry_id = cursor.lastrowid
        
        # Generate the PDF file
        pdf_url = f"/inquiries_pdf/inquiry_{inquiry_id}.pdf"
        generate_inquiry_pdf(inquiry_id, timestamp, service, price, requirements, budget)
        
        # Update record with local PDF url
        cursor.execute(
            "UPDATE inquiries SET google_form_link = ? WHERE id = ?",
            (pdf_url, inquiry_id)
        )
        conn.commit()
        conn.close()
    except Exception as e:
        print(f"Error inserting inquiry into SQLite or generating PDF: {e}")
        pdf_url = f"/inquiries_pdf/inquiry_{inquiry_id}.pdf"
        
    return {
        "success": True,
        "service": service,
        "price": price,
        "pdf_url": pdf_url
    }

# API endpoint to retrieve all inquiries for analysis
@app.get("/api/inquiries")
async def get_inquiries():
    try:
        conn = sqlite3.connect(DATABASE_FILE)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        cursor.execute("SELECT id, timestamp, service, starting_price, requirements, budget, google_form_link FROM inquiries ORDER BY timestamp DESC")
        rows = cursor.fetchall()
        conn.close()
        
        inquiries = [dict(row) for row in rows]
        return inquiries
    except Exception as e:
        return {"error": str(e)}



app.mount("/", StaticFiles(directory=os.path.dirname(__file__), html=True), name="static")

if __name__ == "__main__":
    import uvicorn
    # Start the server on port 3000 to preview
    uvicorn.run("app:app", host="127.0.0.1", port=3000, reload=True)
