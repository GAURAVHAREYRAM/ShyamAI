import base64
import datetime
import json
import os
import re
import shutil
import subprocess
import threading
import time
import webbrowser
from pathlib import Path

import pyautogui
import pyperclip
import pyttsx3
import speech_recognition as sr
from docx import Document
from dotenv import load_dotenv
from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import InstalledAppFlow
from googleapiclient.discovery import build
from openai import OpenAI

load_dotenv()

AI_MODEL = os.getenv("SHYAM_MODEL", "gpt-4o-mini")

GOOGLE_SCOPES = [
    "https://www.googleapis.com/auth/documents",
    "https://www.googleapis.com/auth/drive.file",
]

try:
    client = OpenAI() if os.getenv("OPENAI_API_KEY") else None
except Exception as e:
    print(f"OpenAI client initialization warning: {e}")
    client = None

engine = pyttsx3.init()
speech_lock = threading.Lock()
recognizer = sr.Recognizer()

PROJECT_FOLDER = Path.cwd()
USER_HOME = Path.home()
CREDENTIALS_FILE = PROJECT_FOLDER / "credentials.json"
TOKEN_FILE = PROJECT_FOLDER / "token.json"

SAFE_LOCATIONS = {
    "project": PROJECT_FOLDER,
    "desktop": USER_HOME / "Desktop",
    "documents": USER_HOME / "Documents",
    "downloads": USER_HOME / "Downloads",
    "pictures": USER_HOME / "Pictures",
    "videos": USER_HOME / "Videos",
    "music": USER_HOME / "Music",
}

PROTECTED_DELETE_PATHS = [
    Path("C:/Windows"),
    Path("C:/Program Files"),
    Path("C:/Program Files (x86)"),
    Path("C:/ProgramData"),
    Path("C:/Users/Default"),
    Path("C:/Users/Public"),
    PROJECT_FOLDER / ".venv",
]

APP_ALIASES = {
    "notepad": "notepad",
    "calculator": "calc",
    "calc": "calc",
    "paint": "mspaint",
    "cmd": "cmd",
    "command prompt": "cmd",
    "powershell": "powershell",
    "terminal": "wt",
    "vs code": "code",
    "vscode": "code",
    "visual studio code": "code",
    "chrome": "chrome",
    "google chrome": "chrome",
    "edge": "msedge",
    "microsoft edge": "msedge",
    "word": "winword",
    "excel": "excel",
    "powerpoint": "powerpnt",
    "task manager": "taskmgr",
    "taskmgr": "taskmgr",
    "settings": "ms-settings:",
    "explorer": "explorer",
    "file explorer": "explorer",
    "files": "explorer",
    "spotify": "spotify",
    "whatsapp": "whatsapp:",
}

def speak(text):
    if not text:
        return
    print(f"Shyam: {text}")
    with speech_lock:
        try:
            engine.say(str(text))
            engine.runAndWait()
        except Exception as e:
            print(f"TTS Error: {e}")

def setup_voice():
    engine.setProperty("rate", 165)
    engine.setProperty("volume", 1.0)
    voices = engine.getProperty("voices")

    for voice in voices:
        if "david" in voice.name.lower() or "male" in voice.name.lower():
            engine.setProperty("voice", voice.id)
            return

    if voices:
        engine.setProperty("voice", voices[0].id)

def change_voice(style):
    style = str(style or "").lower()
    voices = engine.getProperty("voices")

    if "female" in style or "girl" in style or "zira" in style:
        for voice in voices:
            if "zira" in voice.name.lower() or "female" in voice.name.lower():
                engine.setProperty("voice", voice.id)
                speak("Female voice selected, boss.")
                return

    if "male" in style or "boy" in style or "david" in style:
        for voice in voices:
            if "david" in voice.name.lower() or "male" in voice.name.lower():
                engine.setProperty("voice", voice.id)
                speak("Male voice selected, boss.")
                return

    if "slow" in style:
        engine.setProperty("rate", 130)
        speak("Slow voice selected, boss.")
        return

    if "fast" in style:
        engine.setProperty("rate", 200)
        speak("Fast voice selected, boss.")
        return

    speak("Boss, I could not find that voice style.")

def setup_audio():
    try:
        with sr.Microphone() as source:
            print("Calibrating microphone for background noise...")
            recognizer.adjust_for_ambient_noise(source, duration=1.0)
            recognizer.dynamic_energy_threshold = True
    except Exception as e:
        print(f"Audio calibration note: {e}")

def listen():
    try:
        with sr.Microphone() as source:
            print("\nListening...")
            try:
                audio = recognizer.listen(source, timeout=6, phrase_time_limit=10)
            except sr.WaitTimeoutError:
                return ""
            except Exception as e:
                print(f"Mic error: {e}")
                return ""
    except Exception as e:
        print(f"Microphone unavailable: {e}")
        return ""

    for language in ["en-IN", "hi-IN"]:
        try:
            command = recognizer.recognize_google(audio, language=language)
            print(f"You: {command}")
            return command
        except sr.UnknownValueError:
            continue
        except sr.RequestError:
            speak("Speech service is not working right now.")
            return ""

    print("Shyam: I could not understand that.")
    return ""

def clean_name(name, default_name):
    name = str(name or "").lower().strip()
    name = re.sub(r"[^a-z0-9.\-_ ]", "", name)
    name = re.sub(r"\s+", "_", name)
    return name or default_name

def readable_title(name, default_name="Shyam Notes"):
    name = str(name or "").strip()
    name = re.sub(r"\s+", " ", name)
    return name or default_name

def get_base_location(location):
    return SAFE_LOCATIONS.get(str(location or "project").lower().strip(), PROJECT_FOLDER)

def safe_path(location, target, is_file):
    base = get_base_location(location)
    base.mkdir(parents=True, exist_ok=True)

    if is_file:
        clean = clean_name(target, "shyam_notes.txt")
        if "." not in clean:
            clean += ".txt"
    else:
        clean = clean_name(target, "shyam_folder")

    final_path = (base / clean).resolve()
    base_path = base.resolve()

    if not str(final_path).lower().startswith(str(base_path).lower()):
        raise ValueError("Unsafe path blocked.")

    return final_path

def word_doc_path(location, target):
    path = safe_path(location, target, is_file=True)
    if path.suffix.lower() != ".docx":
        path = path.with_suffix(".docx")
    return path

def is_protected_delete_path(path):
    resolved = path.resolve()
    resolved_text = str(resolved).lower()

    if resolved == resolved.anchor:
        return True

    for protected in PROTECTED_DELETE_PATHS:
        try:
            if resolved_text.startswith(str(protected.resolve()).lower()):
                return True
        except FileNotFoundError:
            continue

    protected_names = ["windows", "system32", "program files", "programdata", ".venv", "site-packages"]
    return any(name in resolved_text for name in protected_names)

def ask_yes_no(question):
    speak(question)

    for _ in range(3):
        answer = listen().lower()
        if any(word in answer for word in ["yes", "haan", "han", "confirm", "do it", "kar do", "ok"]):
            return True
        if any(word in answer for word in ["no", "nahi", "nahin", "cancel", "stop", "mat karo"]):
            return False

        speak("Please say yes or no, boss.")

    speak("I did not get confirmation, so I cancelled it.")
    return False

def get_google_services():
    creds = None

    if TOKEN_FILE.exists():
        try:
            creds = Credentials.from_authorized_user_file(str(TOKEN_FILE), GOOGLE_SCOPES)
        except Exception:
            creds = None

    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            try:
                creds.refresh(Request())
            except Exception as e:
                print(f"Google token refresh failed: {e}. Re-authenticating...")
                creds = None

        if not creds or not creds.valid:
            if not CREDENTIALS_FILE.exists():
                speak("Boss, credentials dot json is missing.")
                return None, None

            try:
                flow = InstalledAppFlow.from_client_secrets_file(str(CREDENTIALS_FILE), GOOGLE_SCOPES)
                creds = flow.run_local_server(port=0)
            except Exception as e:
                print(f"Google sign-in error: {e}")
                speak("Boss, Google sign-in was not completed.")
                return None, None

        try:
            TOKEN_FILE.write_text(creds.to_json(), encoding="utf-8")
        except Exception as e:
            print(f"Failed to write token file: {e}")

    docs_service = build("docs", "v1", credentials=creds)
    drive_service = build("drive", "v3", credentials=creds)
    return docs_service, drive_service

def find_google_doc(title):
    _, drive_service = get_google_services()

    if not drive_service:
        return None

    safe_title = readable_title(title).replace("'", "\\'")
    query = (
        "mimeType='application/vnd.google-apps.document' "
        f"and name='{safe_title}' "
        "and trashed=false"
    )

    result = drive_service.files().list(
        q=query,
        spaces="drive",
        fields="files(id, name, webViewLink)",
        pageSize=10,
    ).execute()

    files = result.get("files", [])
    return files[0] if files else None

def create_google_doc(title, content=""):
    docs_service, drive_service = get_google_services()

    if not docs_service:
        return None

    title = readable_title(title, "Shyam Notes")
    doc = docs_service.documents().create(body={"title": title}).execute()
    document_id = doc["documentId"]

    if content:
        docs_service.documents().batchUpdate(
            documentId=document_id,
            body={
                "requests": [
                    {
                        "insertText": {
                            "location": {"index": 1},
                            "text": content + "\n",
                        }
                    }
                ]
            },
        ).execute()

    link = f"https://docs.google.com/document/d/{document_id}/edit"
    speak(f"I created Google Doc {title}, boss.")
    print(link)
    return {"id": document_id, "name": title, "webViewLink": link}

def get_google_doc_text(document_id):
    docs_service, _ = get_google_services()

    if not docs_service:
        return ""

    document = docs_service.documents().get(documentId=document_id).execute()
    content = document.get("body", {}).get("content", [])

    text_parts = []
    for item in content:
        paragraph = item.get("paragraph")
        if not paragraph:
            continue

        for element in paragraph.get("elements", []):
            text_run = element.get("textRun")
            if text_run:
                text_parts.append(text_run.get("content", ""))

    return "".join(text_parts).strip()

def get_google_doc_end_index(document_id):
    docs_service, _ = get_google_services()
    document = docs_service.documents().get(documentId=document_id).execute()
    content = document.get("body", {}).get("content", [])

    if not content:
        return 1

    return content[-1].get("endIndex", 1) - 1

def append_google_doc(title, text):
    docs_service, _ = get_google_services()

    if not docs_service:
        return

    title = readable_title(title, "Shyam Notes")
    doc = find_google_doc(title)

    if not doc:
        doc = create_google_doc(title)

    document_id = doc["id"]
    end_index = get_google_doc_end_index(document_id)

    docs_service.documents().batchUpdate(
        documentId=document_id,
        body={
            "requests": [
                {
                    "insertText": {
                        "location": {"index": end_index},
                        "text": "\n" + text.strip() + "\n",
                    }
                }
            ]
        },
    ).execute()

    speak(f"I added it to Google Doc {title}, boss.")

def read_google_doc(title):
    title = readable_title(title, "Shyam Notes")
    doc = find_google_doc(title)

    if not doc:
        speak(f"I could not find Google Doc {title}, boss.")
        return

    text = get_google_doc_text(doc["id"])

    if not text:
        speak(f"Google Doc {title} is empty, boss.")
        return

    speak(text[:1000])

def extract_google_doc(title, instruction):
    title = readable_title(title, "Shyam Notes")
    doc = find_google_doc(title)

    if not doc:
        speak(f"I could not find Google Doc {title}, boss.")
        return

    text = get_google_doc_text(doc["id"])

    if not text:
        speak(f"Google Doc {title} is empty, boss.")
        return

    task = instruction or "Extract important points, definitions, formulas, and possible exam questions."
    result = ai_text_task(task, text)
    pyperclip.copy(result)
    speak("I extracted it and copied the result to clipboard, boss.")
    speak(result[:1000])

def copy_selected_text():
    pyautogui.hotkey("ctrl", "c")
    time.sleep(0.7)
    text = pyperclip.paste().strip()

    if not text:
        speak("Boss, I could not copy any selected text.")
        return ""

    speak("I copied the selected text, boss.")
    return text

def ai_text_task(task, text, user_command=""):
    if not client:
        speak("Boss, an AI key is required for summarizing or extracting notes.")
        return ""

    prompt = f"""
Task: {task}
User command: {user_command}

Return a useful result in clear study-notes style.
If this is assignment help, help ethically with explanation, outline, draft, improvements, or formatting.
Do not claim to secretly submit work.
"""

    response = client.chat.completions.create(
        model=AI_MODEL,
        messages=[
            {"role": "system", "content": prompt},
            {"role": "user", "content": text[:12000]},
        ],
    )

    return response.choices[0].message.content

def gemini_plan(user_command):
    gemini_key = os.getenv("GEMINI_API_KEY")
    if not gemini_key:
        return None
    try:
        import requests
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={gemini_key}"
        system_prompt = """You are Shyam, an advanced Hindi-English-Hinglish Windows laptop assistant.
Return only valid JSON. No markdown.
Actions: speak, open_website, search_web, search_youtube, open_app, create_file, write_file, read_file, create_folder, delete_file, delete_folder, list_items, timer, alarm, screenshot_help, change_voice, copy_selected, summarize_clipboard, volume_up, volume_down, volume_mute, media_play_pause, lock_pc, save_screenshot, time, date, exit.
Allowed locations: project, desktop, documents, downloads, pictures, videos, music.
JSON shape: {"action": "...", "reply": "short spoken reply", "target": "", "location": "project", "content": "", "seconds": 0, "time": ""}"""
        payload = {
            "contents": [{"parts": [{"text": f"{system_prompt}\nUser command: {user_command}\nOutput JSON:"}]}],
            "generationConfig": {"response_mime_type": "application/json"}
        }
        res = requests.post(url, json=payload, timeout=10)
        if res.status_code == 200:
            raw_text = res.json()["candidates"][0]["content"]["parts"][0]["text"]
            return json.loads(raw_text)
    except Exception as e:
        print(f"Gemini AI error: {e}")
    return None

def ai_plan(user_command):
    # If Gemini key is available, we can use it directly or as fallback
    if os.getenv("GEMINI_API_KEY"):
        plan = gemini_plan(user_command)
        if plan:
            return plan

    if not client:
        return None

    system_prompt = """
You are Shyam, an advanced Hindi-English-Hinglish Windows laptop assistant.

Return only valid JSON. No markdown.

Actions:
speak, open_website, search_web, search_youtube, open_app, create_file, write_file, read_file,
create_folder, delete_file, delete_folder, list_items, timer, alarm,
screenshot_help, change_voice, copy_selected, summarize_clipboard,
create_word_doc_from_clipboard, append_word_doc, read_word_doc,
extract_from_word_doc, create_google_doc, append_google_doc, read_google_doc,
extract_google_doc, copy_selected_to_google_doc, summarize_clipboard_to_google_doc,
volume_up, volume_down, volume_mute, media_play_pause, lock_pc, save_screenshot,
time, date, exit.

Allowed locations:
project, desktop, documents, downloads, pictures, videos, music.

JSON shape:
{
  "action": "...",
  "reply": "short spoken reply",
  "target": "",
  "location": "project",
  "content": "",
  "seconds": 0,
  "time": ""
}

Examples:
- "volume badhao" -> volume_up
- "awaz kam karo" -> volume_down
- "mute kar do" -> volume_mute
- "laptop lock karo" -> lock_pc
- "screenshot lo" -> save_screenshot
- "time kya hua hai" -> time
- "aaj ki date kya hai" -> date
- "youtube par search karo python tutorial" -> search_youtube target "python tutorial"
- "screen dekho" -> screenshot_help
- "youtube kholo" -> open_website target "youtube.com"
- "google karo AI tools" -> search_web target "AI tools"
- "notepad kholo" -> open_app target "notepad"
- "desktop par folder banao study" -> create_folder location "desktop" target "study"

Important:
- Use screenshot_help only if user clearly asks to see/read/look at the screen.
- Delete only when user clearly asks delete/remove.
- Do not delete Windows/system/Shyam protected files.
"""

    try:
        response = client.chat.completions.create(
            model=AI_MODEL,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_command},
            ],
            response_format={"type": "json_object"},
        )
        return json.loads(response.choices[0].message.content)
    except Exception as e:
        # If OpenAI fails and Gemini key exists, try Gemini fallback
        if os.getenv("GEMINI_API_KEY"):
            plan = gemini_plan(user_command)
            if plan:
                return plan
        raise e

def analyze_screen(user_command):
    if not client:
        speak("Boss, an AI key is required to analyze your screen.")
        return "AI key required"

    screenshot = pyautogui.screenshot()
    image_path = PROJECT_FOLDER / "shyam_screen.png"
    screenshot.save(image_path)

    with open(image_path, "rb") as image_file:
        encoded = base64.b64encode(image_file.read()).decode("utf-8")

    response = client.chat.completions.create(
        model=AI_MODEL,
        messages=[
            {"role": "system", "content": "Look at the screenshot and guide the user clearly and safely."},
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": user_command},
                    {"type": "image_url", "image_url": {"url": f"data:image/png;base64,{encoded}"}},
                ],
            },
        ],
    )

    return response.choices[0].message.content

def summarize_clipboard(command):
    text = pyperclip.paste().strip()

    if not text:
        speak("Clipboard is empty, boss.")
        return ""

    summary = ai_text_task("Summarize this into clean study notes with headings and bullet points.", text, command)
    pyperclip.copy(summary)
    speak("I summarized it and copied the summary to clipboard, boss.")
    return summary

def create_word_doc_from_clipboard(target, location, command):
    text = pyperclip.paste().strip()

    if not text:
        speak("Clipboard is empty, boss.")
        return

    notes = ai_text_task("Create clean study notes from this text.", text, command)
    path = word_doc_path(location, target or "study_notes")

    doc = Document()
    doc.add_heading(path.stem.replace("_", " ").title(), level=1)

    for paragraph in notes.splitlines():
        if paragraph.strip():
            doc.add_paragraph(paragraph.strip())

    doc.save(path)
    speak(f"I created Word document {path.name} in {location}, boss.")

def append_word_doc(target, location, content, command):
    path = word_doc_path(location, target or "study_notes")

    if path.exists():
        doc = Document(path)
    else:
        doc = Document()
        doc.add_heading(path.stem.replace("_", " ").title(), level=1)

    text_to_add = str(content or "").strip()

    if not text_to_add:
        copied = copy_selected_text()
        if copied:
            text_to_add = ai_text_task("Turn this copied text into concise notes to append.", copied, command)

    if not text_to_add:
        speak("Boss, I do not have anything to append.")
        return

    doc.add_heading("Added Notes", level=2)
    for paragraph in text_to_add.splitlines():
        if paragraph.strip():
            doc.add_paragraph(paragraph.strip())

    doc.save(path)
    speak(f"I appended the notes to {path.name}, boss.")

def read_word_doc(target, location):
    path = word_doc_path(location, target or "study_notes")

    if not path.exists():
        speak(f"I could not find {path.name}, boss.")
        return

    doc = Document(path)
    text = "\n".join(paragraph.text for paragraph in doc.paragraphs if paragraph.text.strip())

    if not text:
        speak(f"{path.name} is empty, boss.")
        return

    speak(text[:1000])

def extract_from_word_doc(target, location, instruction):
    path = word_doc_path(location, target or "study_notes")

    if not path.exists():
        speak(f"I could not find {path.name}, boss.")
        return

    doc = Document(path)
    text = "\n".join(paragraph.text for paragraph in doc.paragraphs if paragraph.text.strip())

    if not text:
        speak(f"{path.name} is empty, boss.")
        return

    task = instruction or "Extract the most important points, definitions, formulas, and possible exam questions."
    result = ai_text_task(task, text)
    pyperclip.copy(result)
    speak("I extracted it and copied the result to clipboard, boss.")
    speak(result[:1000])

def open_website(target):
    target = str(target or "").strip().replace(" ", "")

    if not target:
        speak("Tell me which website to open, boss.")
        return

    if "." not in target:
        target += ".com"

    if not target.startswith("http"):
        target = "https://" + target

    webbrowser.open(target)
    speak(f"Opening {target}, boss.")

def search_web(query):
    query = str(query or "").strip()

    if not query:
        speak("Tell me what to search, boss.")
        return

    webbrowser.open("https://www.google.com/search?q=" + query.replace(" ", "+"))
    speak(f"Searching for {query}, boss.")

def open_app(app_name):
    app_name = str(app_name or "").lower().strip()

    if not app_name:
        speak("Tell me which app to open, boss.")
        return

    app_command = APP_ALIASES.get(app_name, app_name)

    try:
        if app_command.endswith(":") or shutil.which(app_command) or shutil.which(app_command + ".exe"):
            os.startfile(app_command)
        else:
            subprocess.Popen(f'start "" "{app_command}"', shell=True)
        speak(f"Opening {app_name}, boss.")
    except Exception:
        try:
            subprocess.Popen(app_command, shell=True)
            speak(f"Opening {app_name}, boss.")
        except Exception as e:
            print(f"Could not open app: {e}")
            speak(f"I could not open {app_name}, boss.")

def search_youtube(query):
    query = str(query or "").strip()
    if not query:
        speak("Tell me what to search on YouTube, boss.")
        return
    webbrowser.open("https://www.youtube.com/results?search_query=" + query.replace(" ", "+"))
    speak(f"Searching YouTube for {query}, boss.")

def change_volume(direction):
    if direction == "up":
        for _ in range(5):
            pyautogui.press("volumeup")
        speak("Volume increased, boss.")
    elif direction == "down":
        for _ in range(5):
            pyautogui.press("volumedown")
        speak("Volume decreased, boss.")
    elif direction == "mute":
        pyautogui.press("volumemute")
        speak("Volume toggled, boss.")

def media_control(action):
    if action in ["play", "pause", "play_pause"]:
        pyautogui.press("playpause")
        speak("Media toggled, boss.")

def lock_pc():
    speak("Locking your PC, boss.")
    subprocess.run("rundll32.exe user32.dll,LockWorkStation", shell=True)

def take_desktop_screenshot():
    desktop = SAFE_LOCATIONS["desktop"]
    timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
    filepath = desktop / f"shyam_screenshot_{timestamp}.png"
    pyautogui.screenshot(str(filepath))
    speak("Screenshot saved to your Desktop, boss.")

def tell_time():
    now = datetime.datetime.now()
    speak(f"The time is {now.strftime('%I:%M %p')}, boss.")

def tell_date():
    now = datetime.datetime.now()
    speak(f"Today is {now.strftime('%A, %B %d, %Y')}, boss.")

def parse_offline_command(user_command):
    if not user_command:
        return None

    cmd = user_command.lower().strip()

    # 1. Exit commands (including common phonetic recognitions of exit)
    if cmd in ["exit", "quit", "stop", "bye shyam", "stop shyam", "band ho jao", "alvida", "close", "exact", "exits", "axe it", "accept"]:
        return {"action": "exit", "reply": "Goodbye boss."}

    # 2. Time & Date
    if any(k in cmd for k in ["what time", "kya time", "samay", "time batao", "current time", "what's the time", "kitna baj", "tell me time", "time please"]):
        return {"action": "time"}
    if any(k in cmd for k in ["what date", "aaj ki date", "tarikh", "date batao", "today's date", "kaun sa din", "tell me date"]):
        return {"action": "date"}

    # 3. Volume controls (flexible phrasing)
    if "volume" in cmd or "awaz" in cmd or "sound" in cmd or "aawaz" in cmd:
        if any(w in cmd for w in ["up", "increase", "raise", "high", "tez", "badhao", "badao", "more"]):
            return {"action": "volume_up"}
        if any(w in cmd for w in ["down", "decrease", "lower", "kam", "dheemi", "ghatao", "less"]):
            return {"action": "volume_down"}
        if any(w in cmd for w in ["mute", "band", "silent", "unmute"]):
            return {"action": "volume_mute"}

    if any(k in cmd for k in ["volume up", "increase the volume", "increase volume", "turn up the volume", "volume badhao", "awaz badhao"]):
        return {"action": "volume_up"}
    if any(k in cmd for k in ["volume down", "decrease the volume", "decrease volume", "lower the volume", "lower volume", "turn down the volume", "volume kam", "awaz kam"]):
        return {"action": "volume_down"}
    if any(k in cmd for k in ["mute", "unmute", "awaz band"]):
        return {"action": "volume_mute"}

    # 4. Media controls
    if any(k in cmd for k in ["play music", "pause music", "gana roko", "gana chalao", "pause", "play pause", "play / pause", "media pause", "media play"]):
        return {"action": "media_play_pause"}

    # 5. Lock PC
    if any(k in cmd for k in ["lock pc", "lock laptop", "screen lock", "laptop lock", "lock screen"]):
        return {"action": "lock_pc"}

    # 6. Screenshot
    if any(k in cmd for k in ["take screenshot", "take a screenshot", "screenshot lo", "capture screen", "screen shot", "screenshot"]):
        return {"action": "save_screenshot"}

    # 7. Timers
    t_sec = re.search(r"(\d+)\s*(?:second|sec|s\b)", cmd)
    if "timer" in cmd and t_sec:
        return {"action": "timer", "seconds": int(t_sec.group(1))}
    t_min = re.search(r"(\d+)\s*(?:minute|min|m\b)", cmd)
    if "timer" in cmd and t_min:
        return {"action": "timer", "seconds": int(t_min.group(1)) * 60}

    # 8. Create folder
    if any(k in cmd for k in ["create folder", "create a folder", "make folder", "make a folder", "new folder", "folder banao", "folder create"]):
        loc = "desktop" if "desktop" in cmd else ("documents" if "document" in cmd else "desktop")
        cleaned = re.sub(r"\b(create|make|new|folder|banao|called|named|a|the|on|in|desktop|documents|project|ka|par)\b", "", cmd).strip()
        cleaned = re.sub(r"[^a-zA-Z0-9_-]", "", cleaned)
        name = cleaned if cleaned else "new_folder"
        return {"action": "create_folder", "target": name, "location": loc}

    # 9. Create file
    if any(k in cmd for k in ["create file", "create a file", "make file", "make a file", "new file", "file banao", "file create"]):
        loc = "desktop" if "desktop" in cmd else ("documents" if "document" in cmd else "desktop")
        cleaned = re.sub(r"\b(create|make|new|file|banao|called|named|a|the|on|in|desktop|documents|project|ka|par)\b", "", cmd).strip()
        cleaned = re.sub(r"[^a-zA-Z0-9._-]", "", cleaned)
        name = cleaned if cleaned else "new_notes"
        if "." not in name:
            name += ".txt"
        return {"action": "create_file", "target": name, "location": loc, "content": "Created by Shyam."}

    # 10. Web search & YouTube
    if "youtube" in cmd:
        yt_search = re.search(r"youtube(?:\s+par|\s+pe|\s+on)?\s+(?:search\s+karo\s+|search\s+for\s+|search\s+)?(.+)", cmd)
        if yt_search:
            query = yt_search.group(1).strip()
            if query not in ["kholo", "open", "chalao"]:
                return {"action": "search_youtube", "target": query}
        if any(w in cmd for w in ["kholo", "open", "chalao"]):
            return {"action": "open_website", "target": "youtube.com"}

    search_match = re.search(r"(?:search|google karo|google)\s+(?:for\s+)?(.+)", cmd)
    if search_match:
        query = search_match.group(1).strip()
        if query not in ["kholo", "open"]:
            return {"action": "search_web", "target": query}

    # 11. Open Website
    site_match = re.search(r"(?:open|kholo|chalao)\s+([a-zA-Z0-9.-]+\.(?:com|org|in|net|edu|io|ai))", cmd)
    if site_match:
        return {"action": "open_website", "target": site_match.group(1)}

    for known_site in ["google", "github", "gmail", "facebook", "twitter", "instagram", "linkedin", "wikipedia"]:
        if f"open {known_site}" in cmd or f"{known_site} kholo" in cmd or cmd == known_site:
            return {"action": "open_website", "target": f"{known_site}.com"}

    # 12. Open App
    open_app_match = re.search(r"(?:open|launch|start|kholo|chalao)\s+([a-zA-Z0-9 ._-]+)", cmd)
    if not open_app_match:
        open_app_match = re.search(r"([a-zA-Z0-9 ._-]+)\s+(?:kholo|chalao)", cmd)

    if open_app_match:
        cand = open_app_match.group(1).strip()
        for app_alias in APP_ALIASES:
            if app_alias in cand:
                return {"action": "open_app", "target": app_alias}
    else:
        for app_alias in APP_ALIASES:
            if cmd == app_alias:
                return {"action": "open_app", "target": app_alias}

    return None

def create_file(target, location, content):
    path = safe_path(location, target, is_file=True)

    if path.exists():
        speak(f"{path.name} already exists, boss.")
        return

    path.write_text(content or "Created by Shyam.\n", encoding="utf-8")
    speak(f"I created {path.name} in {location}, boss.")

def write_file(target, location, content):
    path = safe_path(location, target, is_file=True)

    if not path.exists():
        path.write_text("", encoding="utf-8")

    with open(path, "a", encoding="utf-8") as file:
        file.write(str(content or "") + "\n")

    speak(f"I wrote that in {path.name}, boss.")

def read_file(target, location):
    path = safe_path(location, target, is_file=True)

    if not path.exists():
        speak(f"I could not find {path.name}, boss.")
        return

    content = path.read_text(encoding="utf-8", errors="ignore").strip()
    speak(content[:1000] if content else f"{path.name} is empty, boss.")

def create_folder(target, location):
    path = safe_path(location, target, is_file=False)

    if path.exists():
        speak(f"{path.name} already exists in {location}, boss.")
        return

    path.mkdir(parents=True)
    speak(f"I created folder {path.name} in {location}, boss.")

def delete_file(target, location):
    path = safe_path(location, target, is_file=True)

    if is_protected_delete_path(path):
        speak("Boss, I blocked that deletion because it may affect Windows or Shyam.")
        return

    if not path.exists():
        speak(f"I could not find {path.name}, boss.")
        return

    if ask_yes_no(f"Are you sure you want me to delete {path.name}?"):
        path.unlink()
        speak(f"I deleted {path.name}, boss.")
    else:
        speak("Deletion cancelled, boss.")

def delete_folder(target, location):
    path = safe_path(location, target, is_file=False)

    if is_protected_delete_path(path):
        speak("Boss, I blocked that folder deletion because it may affect Windows or Shyam.")
        return

    if not path.is_dir():
        speak(f"I could not find folder {path.name}, boss.")
        return

    if ask_yes_no(f"Are you sure you want me to delete folder {path.name}?"):
        shutil.rmtree(path)
        speak(f"I deleted folder {path.name}, boss.")
    else:
        speak("Folder deletion cancelled, boss.")

def list_items(location):
    base = get_base_location(location)

    if not base.exists():
        speak(f"I could not find {location}, boss.")
        return

    items = list(base.iterdir())[:15]

    if not items:
        speak(f"{location} is empty, boss.")
        return

    speak(f"Here are items in {location}, boss.")
    for item in items:
        speak(item.name)

def set_timer(seconds):
    seconds = int(seconds or 0)

    if seconds <= 0:
        speak("Tell me timer duration, boss.")
        return

    speak(f"Timer set for {seconds} seconds, boss.")

    def done():
        time.sleep(seconds)
        speak("Boss, your timer is complete.")

    threading.Thread(target=done, daemon=True).start()

def set_alarm(time_text):
    match = re.search(r"(\d{1,2})(?::(\d{2}))?\s*(am|pm)?", str(time_text).lower())

    if not match:
        speak("Tell me the alarm time, like 7 30 AM.")
        return

    hour = int(match.group(1))
    minute = int(match.group(2) or 0)
    am_pm = match.group(3)

    if am_pm == "pm" and hour != 12:
        hour += 12
    if am_pm == "am" and hour == 12:
        hour = 0

    now = datetime.datetime.now()
    alarm_time = now.replace(hour=hour, minute=minute, second=0, microsecond=0)

    if alarm_time <= now:
        alarm_time += datetime.timedelta(days=1)

    wait_seconds = (alarm_time - now).total_seconds()
    speak(f"Alarm set for {alarm_time.strftime('%I:%M %p')}, boss.")

    def done():
        time.sleep(wait_seconds)
        speak("Boss, alarm time.")

    threading.Thread(target=done, daemon=True).start()

def run_action(plan, original_command):
    action = plan.get("action", "speak")
    target = plan.get("target", "")
    location = plan.get("location", "project")
    content = plan.get("content", "")
    reply = plan.get("reply", "")

    if action == "speak":
        speak(reply or "Yes boss.")
    elif action == "open_website":
        open_website(target)
    elif action == "search_web":
        search_web(target or original_command)
    elif action == "open_app":
        open_app(target)
    elif action == "create_file":
        create_file(target, location, content)
    elif action == "write_file":
        write_file(target, location, content)
    elif action == "read_file":
        read_file(target, location)
    elif action == "create_folder":
        create_folder(target, location)
    elif action == "delete_file":
        delete_file(target, location)
    elif action == "delete_folder":
        delete_folder(target, location)
    elif action == "list_items":
        list_items(location)
    elif action == "timer":
        set_timer(plan.get("seconds", 0))
    elif action == "alarm":
        set_alarm(plan.get("time", ""))
    elif action == "screenshot_help":
        answer = analyze_screen(original_command)
        speak(answer[:1000])
    elif action == "change_voice":
        change_voice(target or original_command)
    elif action == "copy_selected":
        copied = copy_selected_text()
        if copied:
            summary = ai_text_task("Summarize this into clean study notes.", copied, original_command)
            pyperclip.copy(summary)
            speak("I made notes and copied them to clipboard, boss.")
    elif action == "summarize_clipboard":
        summarize_clipboard(original_command)
    elif action == "create_word_doc_from_clipboard":
        create_word_doc_from_clipboard(target, location, original_command)
    elif action == "append_word_doc":
        append_word_doc(target, location, content, original_command)
    elif action == "read_word_doc":
        read_word_doc(target, location)
    elif action == "extract_from_word_doc":
        extract_from_word_doc(target, location, content)
    elif action == "create_google_doc":
        create_google_doc(target, content)
    elif action == "append_google_doc":
        append_google_doc(target, content or original_command)
    elif action == "read_google_doc":
        read_google_doc(target)
    elif action == "extract_google_doc":
        extract_google_doc(target, content)
    elif action == "copy_selected_to_google_doc":
        copied = copy_selected_text()
        if copied:
            notes = ai_text_task("Turn this copied text into clean study notes.", copied, original_command)
            append_google_doc(target, notes)
    elif action == "summarize_clipboard_to_google_doc":
        text = pyperclip.paste().strip()
        if not text:
            copied = copy_selected_text()
            text = copied
        if text:
            notes = ai_text_task("Summarize this into clean study notes.", text, original_command)
            append_google_doc(target, notes)
    elif action == "volume_up":
        change_volume("up")
    elif action == "volume_down":
        change_volume("down")
    elif action == "volume_mute":
        change_volume("mute")
    elif action == "media_play_pause":
        media_control("play_pause")
    elif action == "lock_pc":
        lock_pc()
    elif action == "save_screenshot":
        take_desktop_screenshot()
    elif action == "time":
        tell_time()
    elif action == "date":
        tell_date()
    elif action == "search_youtube":
        search_youtube(target or original_command)
    elif action == "exit":
        speak("Goodbye boss.")
        return False
    else:
        speak("I understood, but that action is not ready yet, boss.")

    return True

def main():
    setup_voice()
    setup_audio()

    has_ai = bool(os.getenv("OPENAI_API_KEY") and client)
    if not has_ai:
        print("Note: OpenAI API key not configured or client failed. Operating in offline Jarvis mode.")
        speak("Shyam is online in offline command mode, boss.")
    else:
        speak("Shyam is online with voice and PC automation tools, boss.")

    print("\n--- Shyam Voice Assistant is Active ---")
    print("Tip: You can speak your commands, or use offline fast-path (apps, volume, time, lock, timers).")

    while True:
        command = listen()

        if not command:
            continue

        # 1. Fast-path: check offline pattern matching first (zero API cost, instant speed)
        offline_plan = parse_offline_command(command)
        if offline_plan:
            should_continue = run_action(offline_plan, command)
            if not should_continue:
                break
            continue

        # 2. General AI Brain: if not handled offline, route to AI model
        if has_ai:
            try:
                plan = ai_plan(command)
                if plan:
                    should_continue = run_action(plan, command)
                    if not should_continue:
                        break
            except Exception as error:
                print(f"AI Brain error: {error}")
                error_str = str(error).lower()
                if "insufficient_quota" in error_str or "credit_balance_exhausted" in error_str or "429" in error_str:
                    speak("Boss, your OpenAI account has run out of credits. Please add credits at platform.openai.com or use offline commands.")
                elif "model" in error_str:
                    speak("Boss, the configured AI model was not found.")
                else:
                    speak("Boss, something went wrong while connecting to my AI brain.")
        else:
            speak("Boss, that command is not recognized offline. Please configure an AI key for general conversation.")

if __name__ == "__main__":
    main()