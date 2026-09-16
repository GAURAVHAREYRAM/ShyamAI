# 🤖 ShyamAI — Voice-Activated Jarvis Assistant for Windows

ShyamAI is an AI-powered voice assistant designed to automate everyday Windows PC tasks using natural spoken commands. It supports **English, Hindi, and Hinglish**, featuring both a **Zero-Cost Offline Fast-Path** for instant PC control and **Cloud AI Brain integration** (OpenAI GPT-4o-mini & Google Gemini Free Tier) for deep reasoning, note-taking, and screen understanding.

---

## 🌟 Key Features

### ⚡ 1. Offline PC Control (Instant & Zero API Cost)
- **Application Launching**: Open Notepad, Chrome, Calculator, VS Code, Paint, Task Manager, Word, Excel, Edge, Spotify, and File Explorer.
- **Folder & File Management**: Create folders and files on your Desktop or Documents directly with voice.
- **Volume & Media Controls**: Increase, decrease, or mute volume; play/pause media playback.
- **System Utilities**: Check time, date, battery, lock PC, and take instant screenshots to Desktop.
- **Timers**: Set voice timers in seconds or minutes with background audio alerts.
- **Web & YouTube**: Search Google or YouTube directly via default browser.

### 🧠 2. Hybrid AI Brain (OpenAI & Google Gemini)
- **Dual AI Support**: Seamlessly works with OpenAI (`gpt-4o-mini`) or Google Gemini (100% Free Tier via Google AI Studio).
- **Graceful Quota Handling**: Automatically switches or falls back if API quotas are exhausted without crashing.
- **Clipboard & Study Summarization**: Summarize copied articles or lecture notes into clean, formatted study outlines.
- **Google Docs Integration**: Create, append, and read Google Docs with automatic OAuth token recovery.
- **Word (.docx) Document Generator**: Create structured Microsoft Word notes directly from clipboard.
- **Visual Screen Analysis**: Ask Shyam to "look at the screen" and provide answers based on what is currently displayed.

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- **Operating System**: Windows 10 or 11
- **Python**: Version 3.10 or higher
- Working Microphone & Speakers / Headphones

### 2. Clone the Repository
```bash
git clone https://github.com/<your-username>/ShyamAI.git
cd ShyamAI
```

### 3. Create & Activate Virtual Environment
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

### 4. Install Dependencies
```bash
pip install -r requirements.txt
```

### 5. Configure API Keys
Copy `.env.example` to `.env`:
```powershell
Copy-Item .env.example .env
```

Open `.env` in any text editor and add your preferred key:
```env
# Option A: Google Gemini API (Recommended - 100% Free with no credit card)
# Get your free key at: https://aistudio.google.com/app/apikey
GEMINI_API_KEY=your_gemini_api_key_here

# Option B: OpenAI API (Requires prepaid account balance)
OPENAI_API_KEY=your_openai_api_key_here
SHYAM_MODEL=gpt-4o-mini
```

*(Note: If you have no API key, Shyam will still run in **Offline Jarvis Mode** for all PC automation commands!)*

---

## 🎙️ Running Shyam

Run the assistant from your terminal:
```powershell
python shyam.py
```

---

## 🗣️ Voice Command Cheat Sheet

| Category | Example Voice Commands (English & Hinglish) |
| :--- | :--- |
| **Apps** | `"open notepad"`, `"chrome kholo"`, `"launch calculator"`, `"open vs code"` |
| **Folders & Files** | `"create a folder"`, `"create a folder notes"`, `"folder banao study"`, `"create a file"` |
| **Volume** | `"increase the volume"`, `"turn down the volume"`, `"awaz badhao"`, `"mute"` |
| **System** | `"what time is it"`, `"aaj ki date kya hai"`, `"take a screenshot"`, `"lock pc"` |
| **Timers** | `"set timer for 30 seconds"`, `"10 minute ka timer lagao"` |
| **Web & Media** | `"search for python tutorials"`, `"youtube par search karo lofi music"`, `"open github"` |
| **Docs & Notes** | `"create word doc from clipboard"`, `"summarize this"`, `"create Google Doc physics"` |
| **Exit** | `"exit"`, `"quit"`, `"stop shyam"`, `"band ho jao"` |

---

## 🔒 Security Note
Never commit `.env`, `credentials.json`, or `token.json` to public repositories. The provided `.gitignore` already excludes these files to protect your private credentials.

---

## 📄 License
This project is open-source under the MIT License.
