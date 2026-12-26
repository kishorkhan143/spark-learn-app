import React, { useState, useEffect, useRef, useMemo, useCallback, useId, useContext, createContext, Component } from "react";
import {
  EXTRA_UI,
  LANG_HINTS,
  SAMPLE_SPEECH_BY_LANG,
  normalizeSpeechText,
  getGradeLabel,
  getGradeTitle,
  getLevelTitle,
  getLevelPrompt,
  getLevelWinLine,
} from "./i18n.js";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Cpu,
  Download,
  Eye,
  EyeOff,
  FileAudio,
  Flower2,
  Globe,
  GraduationCap,
  Headphones,
  HelpCircle,
  Home,
  Image as ImageIcon,
  Info,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mic,
  Minus,
  Music,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Sprout,
  Square,
  Star,
  Tag,
  Trash2,
  Unlock,
  Upload,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import PlantGrowthToy, { computePlantStage } from "./PlantGrowthToy.jsx";
import {
  connectLiveSync,
  syncAddStudent,
  syncUpdateStudent,
  syncDeleteStudent,
  syncRecordLevelWin,
  syncSaveStudentProgress,
  syncResetStudentProgress,
} from "./cloudSync.js";

/* ============================================================================
 * 1. CONSTANTS, STORAGE KEYS & DEFAULTS
 * ========================================================================== */
const STORAGE_KEY_SETTINGS = "sparklearn_settings_v6";
const STORAGE_KEY_PROGRESS = "sparklearn_progress_v5";
const STORAGE_KEY_APIKEY = "sparklearn_gemini_key_v1";
const STORAGE_KEY_STUDENTS = "sparklearn_students_v1";
const STORAGE_KEY_STUDENT_PROGRESS = "sparklearn_student_progress_v1";
const DB_NAME = "sparklearn_art_db_v1";
const STORE_NAME = "assets";
const AUDIO_DB_NAME = "sparklearn_audio_db_v1";
const AUDIO_STORE_NAME = "clips";
const REF_VOICE_CLIP_KEY = "__teacher_reference_sample__";
const DEFAULT_REF_VOICE_URL = `${import.meta.env.BASE_URL}audio/teacher-reference.mp3`;
const DEFAULT_REF_VOICE_NAME = "teacher-reference.mp3 (Built-in sample)";
const STATIC_AUDIO_MANIFEST_URL = `${import.meta.env.BASE_URL}audio/manifest.json`;
const MAX_AUDIO_BYTES = 8 * 1024 * 1024;
const TEACHER_SAMPLE_TEXT =
  "Hello everyone, and welcome to today's class. Let us start with a quick revision of the last chapter.";

const STUDENT_ACCOUNTS = [
  { uid: "kg", role: "student", gradeId: "kg", gradeLabel: "KG", id: "KG-2026", password: "learn123", displayName: "KG Explorer", badge: "KG · Colour Garden" },
  { uid: "g1", role: "student", gradeId: "g1", gradeLabel: "Grade 1", id: "G1-2026", password: "learn123", displayName: "Grade 1 Explorer", badge: "Grade 1 · Shape Detective" },
  { uid: "g2", role: "student", gradeId: "g2", gradeLabel: "Grade 2", id: "G2-2026", password: "learn123", displayName: "Grade 2 Explorer", badge: "Grade 2 · Fruit Market" },
  { uid: "g3", role: "student", gradeId: "g3", gradeLabel: "Grade 3", id: "G3-2026", password: "learn123", displayName: "Grade 3 Explorer", badge: "Grade 3 · Number Adventure" },
  { uid: "g4", role: "student", gradeId: "g4", gradeLabel: "Grade 4", id: "G4-2026", password: "learn123", displayName: "Grade 4 Explorer", badge: "Grade 4 · Fruit Survey" },
  { uid: "g5", role: "student", gradeId: "g5", gradeLabel: "Grade 5", id: "G5-2026", password: "learn123", displayName: "Grade 5 Explorer", badge: "Grade 5 · Graph Builder" },
];

function makeStudentBadge(gradeId) {
  const g = GRADE_COURSES.find((c) => c.id === gradeId) || GRADE_COURSES[0];
  return `${g.gradeLabel} · ${g.title}`;
}

const DEMO_ACCOUNTS = {
  student: STUDENT_ACCOUNTS[0],
  teacher: {
    role: "teacher",
    id: "TCH-2026",
    password: "teach123",
    displayName: "Ms. Kavya (Demo)",
    badge: "Class Mentor",
    label: "Teacher Login",
  },
};

const DEMO_CLASS_ROSTER = [
  { id: "STU-201", name: "Anu", grade: "Grade 1", levelsDone: 2, totalLevels: 2, plants: 3 },
  { id: "STU-202", name: "Ravi", grade: "Grade 3", levelsDone: 2, totalLevels: 3, plants: 4 },
  { id: "STU-203", name: "Diya", grade: "Grade 4", levelsDone: 3, totalLevels: 3, plants: 6 },
];

const SPEED_PRESETS = [
  { label: "Extra Slow", value: 0.65 },
  { label: "Gentle", value: 0.78 },
  { label: "Calm", value: 0.88 },
  { label: "Normal", value: 1.0 },
];

const SOFTNESS_PRESETS = [
  { label: "Warm", value: 1.0 },
  { label: "Sweet", value: 1.07 },
  { label: "Light", value: 1.13 },
];

const AVATAR_OPTIONS = [
  { id: "owl", label: "Owl", bg: "#F2F7FC", fg: "#4F84BF" },
  { id: "star", label: "Star", bg: "#FEF9C3", fg: "#CA8A04" },
  { id: "flower", label: "Bloom", bg: "#FCE7F3", fg: "#DB2777" },
  { id: "sprout", label: "Sprout", bg: "#DCFCE7", fg: "#16A34A" },
];

const LANGUAGES = [
  { code: "en-IN", label: "English (India)", short: "EN" },
  { code: "ta-IN", label: "Tamil (தமிழ்)", short: "தமிழ்" },
  { code: "hi-IN", label: "Hindi (हिन्दी)", short: "हिन्दी" },
  { code: "te-IN", label: "Telugu (తెలుగు)", short: "తెలుగు" },
  { code: "ml-IN", label: "Malayalam (മലയാളം)", short: "മലയാളം" },
  { code: "kn-IN", label: "Kannada (ಕನ್ನಡ)", short: "ಕನ್ನಡ" },
];

const DEFAULT_SETTINGS = {
  nickname: "Little Explorer",
  avatar: "owl",
  language: "en-IN",
  selectedVoiceURI: "",
  preferFemaleVoice: true,
  voiceSpeed: 0.88,
  voicePitch: 1.0,
  useRecordedAudio: true,
  customTtsEndpoint: "",
  customTtsApiKey: "",
  textSize: "large",
  reducedMotion: false,
  audioEnabled: true,
  musicEnabled: false,
  simplifiedInstructions: false,
  visualInstructions: true,
  extraPractice: false,
  showSupplementary: true,
};

const DEFAULT_PROGRESS = {
  totalPlants: 1,
  completedLevels: {},
  history: [],
  bonusCoins: 0,
  petTreats: 0,
  lastPlayed: { gradeId: "kg", levelId: "kg-colour" },
};

/* ============================================================================
 * 2. LOCALIZED UI TEXT (6 Indian Languages)
 * ========================================================================== */
const UI_TEXT = {
  "en-IN": {
    eyebrow: "MY LEARNING SPACE",
    hello: "Hello, Little Explorer!",
    continueTitle: "Continue your adventure",
    chooseTitle: "Choose your learning adventure",
    sortingGames: "Sorting games",
    numberGames: "Number games",
    dataGames: "Data & graphs",
    progressGarden: "My progress garden",
    gardenLine: "Every little step helps your garden grow!",
    home: "Home",
    lessons: "Lessons",
    garden: "Garden",
    art: "Art",
    parent: "Hub",
    settings: "Settings",
    back: "Back",
    listen: "Listen",
    start: "Play",
    demoLabel: "Watch Demo",
    next: "Done",
    playAgain: "Play Again",
    cheerAgain: "Cheer Again",
    plants: "Plants",
    levels: "Levels",
    history: "Learning History",
    official: "NCF-FS C-8.1",
    supplementary: "Supplementary",
  },
  "ta-IN": {
    eyebrow: "என் கற்றல் இடம்",
    hello: "வணக்கம், சின்ன ஆய்வாளரே!",
    continueTitle: "உன் விளையாட்டை தொடரலாம்",
    chooseTitle: "கற்றல் விளையாட்டை தேர்ந்தெடு",
    sortingGames: "வகைப்படுத்தும் விளையாட்டு",
    numberGames: "எண் விளையாட்டு",
    dataGames: "தரவு & வரைபடம்",
    progressGarden: "என் முன்னேற்றத் தோட்டம்",
    gardenLine: "ஒவ்வொரு சின்ன அடியும் தோட்டத்தை வளர்க்கும்!",
    home: "முகப்பு",
    lessons: "பாடங்கள்",
    garden: "தோட்டம்",
    art: "படங்கள்",
    parent: "பெற்றோர்",
    settings: "அமைப்பு",
    back: "பின்",
    listen: "கேள்",
    start: "விளையாடு",
    demoLabel: "எப்படி?",
    next: "முடிந்தது",
    playAgain: "மீண்டும்",
    cheerAgain: "கொண்டாடு",
    plants: "செடிகள்",
    levels: "நிலைகள்",
    history: "கற்றல் வரலாறு",
    official: "NCF-FS C-8.1",
    supplementary: "கூடுதல் பயிற்சி",
  },
  "hi-IN": {
    eyebrow: "मेरा सीखने का स्थान",
    hello: "नमस्ते, नन्हे खोजी!",
    continueTitle: "अपना सफर जारी रखें",
    chooseTitle: "सीखने का खेल चुनें",
    sortingGames: "छँटाई खेल",
    numberGames: "संख्या खेल",
    dataGames: "डेटा और ग्राफ़",
    progressGarden: "मेरा प्रगति बगीचा",
    gardenLine: "हर छोटा कदम तुम्हारे बगीचे को बढ़ाता है!",
    home: "होम",
    lessons: "पाठ",
    garden: "बगीचा",
    art: "कला",
    parent: "अभिभावक",
    settings: "सेटिंग्स",
    back: "वापस",
    listen: "सुनें",
    start: "खेलें",
    demoLabel: "डेमो देखें",
    next: "पूरा",
    playAgain: "फिर से",
    cheerAgain: "शाबाश",
    plants: "पौधे",
    levels: "स्तर",
    history: "सीखने का इतिहास",
    official: "NCF-FS C-8.1",
    supplementary: "अतिरिक्त",
  },
  "te-IN": {
    eyebrow: "నా నేర్చుకునే స్థలం",
    hello: "నమస్కారం, చిన్న అన్వేషకుడా!",
    continueTitle: "నీ ప్రయాణాన్ని కొనసాగించు",
    chooseTitle: "నేర్చుకునే ఆటను ఎంచుకో",
    sortingGames: "వర్గీకరణ ఆటలు",
    numberGames: "సంఖ్యల ఆటలు",
    dataGames: "డేటా & గ్రాఫ్‌లు",
    progressGarden: "నా పురోగతి తోట",
    gardenLine: "ప్రతి చిన్న అడుగు నీ తోటను పెంచుతుంది!",
    home: "హోమ్",
    lessons: "పాఠాలు",
    garden: "తోట",
    art: "చిత్రాలు",
    parent: "పెద్దలు",
    settings: "సెట్టింగులు",
    back: "వెనుకకు",
    listen: "వినండి",
    start: "ఆడు",
    demoLabel: "డెమో",
    next: "అయిపోయింది",
    playAgain: "మళ్లీ ఆడు",
    cheerAgain: "మళ్లీ చూడు",
    plants: "మొక్కలు",
    levels: "స్థాయిలు",
    history: "నేర్చుకున్న చరిత్ర",
    official: "NCF-FS C-8.1",
    supplementary: "అదనపు",
  },
  "ml-IN": {
    eyebrow: "എന്റെ പഠന ഇടം",
    hello: "നമസ്കാരം, കുഞ്ഞു പര്യവേക്ഷകാ!",
    continueTitle: "നിന്റെ യാത്ര തുടരാം",
    chooseTitle: "പഠനക്കളി തിരഞ്ഞെടുക്കൂ",
    sortingGames: "തരംതിരിക്കൽ കളികൾ",
    numberGames: "സംഖ്യാ കളികൾ",
    dataGames: "ഡാറ്റയും ഗ്രാഫും",
    progressGarden: "എന്റെ പുരോഗതി പൂന്തോട്ടം",
    gardenLine: "ഓരോ ചെറിയ ചുവടും നിന്റെ പൂന്തോട്ടത്തെ വളർത്തും!",
    home: "ഹോം",
    lessons: "പാഠങ്ങൾ",
    garden: "തോട്ടം",
    art: "ചിത്രങ്ങൾ",
    parent: "രക്ഷിതാക്കൾ",
    settings: "സെറ്റിംഗുകൾ",
    back: "തിരികെ",
    listen: "കേൾക്കൂ",
    start: "കളിക്കാം",
    demoLabel: "ഡെമോ",
    next: "കഴിഞ്ഞു",
    playAgain: "വീണ്ടും",
    cheerAgain: "സന്തോഷം",
    plants: "ചെടികൾ",
    levels: "ഘട്ടങ്ങൾ",
    history: "പഠന ചരിത്രം",
    official: "NCF-FS C-8.1",
    supplementary: "അധികം",
  },
  "kn-IN": {
    eyebrow: "ನನ್ನ ಕಲಿಕೆಯ ಸ್ಥಳ",
    hello: "ನಮಸ್ಕಾರ, ಚಿಕ್ಕ ಅನ್ವೇಷಕ!",
    continueTitle: "ನಿನ್ನ ಪ್ರಯಾಣ ಮುಂದುವರೆಸು",
    chooseTitle: "ಕಲಿಕೆಯ ಆಟ ಆರಿಸು",
    sortingGames: "ವಿಂಗಡಣೆ ಆಟಗಳು",
    numberGames: "ಸಂಖ್ಯೆಯ ಆಟಗಳು",
    dataGames: "ಡೇಟಾ & ಗ್ರಾಫ್",
    progressGarden: "ನನ್ನ ಪ್ರಗತಿ ತೋಟ",
    gardenLine: "ಪ್ರತಿ ಚಿಕ್ಕ ಹೆಜ್ಜೆ ನಿನ್ನ ತೋಟವನ್ನು ಬೆಳೆಸುತ್ತದೆ!",
    home: "ಮುಖಪುಟ",
    lessons: "ಪಾಠಗಳು",
    garden: "ತೋಟ",
    art: "ಚಿತ್ರಗಳು",
    parent: "ಪೋಷಕರು",
    settings: "ಸೆಟ್ಟಿಂಗ್ಸ್",
    back: "ಹಿಂದೆ",
    listen: "ಕೇಳಿ",
    start: "ಆಡು",
    demoLabel: "ಡೆಮೊ",
    next: "ಮುಗಿಯಿತು",
    playAgain: "ಮತ್ತೆ ಆಡು",
    cheerAgain: "ಸಂಭ್ರಮ",
    plants: "ಗಿಡಗಳು",
    levels: "ಹಂತಗಳು",
    history: "ಕಲಿಕೆಯ ಇತಿಹಾಸ",
    official: "NCF-FS C-8.1",
    supplementary: "ಹೆಚ್ಚುವರಿ",
  },
};

function tFor(lang, key) {
  return (
    UI_TEXT[lang]?.[key] ||
    EXTRA_UI[lang]?.[key] ||
    UI_TEXT["en-IN"][key] ||
    EXTRA_UI["en-IN"][key] ||
    key
  );
}

/* ============================================================================
 * 3. ASSET MANIFEST (26 Soft-3D Clay Toy Pictures)
 * ========================================================================== */
const STYLE_SUFFIX =
  "soft 3D clay toy style, rounded shapes, gentle studio light, soft shadow, pastel palette, child friendly, centred, no text, no watermark, clean white background";

const ASSET_MANIFEST = [
  { file: "owl.webp", title: "Waving Owl", category: "mascot", prompt: `Friendly baby owl waving one wing happily, ${STYLE_SUFFIX}` },
  { file: "owl-happy.webp", title: "Cheering Owl", category: "mascot", prompt: `Same friendly baby owl cheering with both wings up and joyful smile, ${STYLE_SUFFIX}` },
  { file: "continue-colour.webp", title: "Sorting Hands", category: "banner", prompt: `Child hands gently sorting colorful wooden discs into pastel bowls on a bright table, ${STYLE_SUFFIX}` },
  { file: "card-sorting.webp", title: "Fruit Crates", category: "banner", prompt: `Colorful clay fruits arranged beside four neat pastel wooden sorting crates, ${STYLE_SUFFIX}` },
  { file: "card-numbers.webp", title: "Toy Blocks 1-2-3", category: "banner", prompt: "Three chunky pastel rounded wooden toy blocks clearly showing numbers 1, 2, 3, soft 3D clay toy style, gentle studio light, no watermark" },
  { file: "card-data.webp", title: "Data & Graphs", category: "banner", prompt: `Three rounded pastel 3D clay bar graph blocks beside a cute glossy apple and golden mango on a wooden tray, ${STYLE_SUFFIX}` },
  { file: "garden-banner.webp", title: "Sunny Garden", category: "banner", prompt: `Wide sunny pastel garden panorama with green sprouts, blooming flowers, tiny golden stars, gentle hill, ${STYLE_SUFFIX}` },
  { file: "basket-red.webp", title: "Red Basket", category: "basket", prompt: `Empty woven toy basket in soft coral red, front view, rounded rim, ${STYLE_SUFFIX}` },
  { file: "basket-blue.webp", title: "Blue Basket", category: "basket", prompt: `Empty woven toy basket in calm sky blue, front view, rounded rim, ${STYLE_SUFFIX}` },
  { file: "apple.webp", title: "Red Apple", category: "fruit", prompt: `Single glossy soft-red apple with tiny green leaf and brown stem, ${STYLE_SUFFIX}` },
  { file: "banana.webp", title: "Yellow Banana", category: "fruit", prompt: `Single curved ripe pastel yellow banana with gentle shading, ${STYLE_SUFFIX}` },
  { file: "mango.webp", title: "Golden Mango", category: "fruit", prompt: `Single plump golden-orange mango with a small green leaf, ${STYLE_SUFFIX}` },
  { file: "orange.webp", title: "Orange Fruit", category: "fruit", prompt: `Single round textured pastel orange fruit with tiny stem, ${STYLE_SUFFIX}` },
  { file: "grapes.webp", title: "Purple Grapes", category: "fruit", prompt: `Small rounded bunch of glossy lavender-purple grapes with leaf, ${STYLE_SUFFIX}` },
  { file: "strawberry.webp", title: "Strawberry", category: "fruit", prompt: `Single plump red strawberry with cute tiny seeds and green cap, ${STYLE_SUFFIX}` },
  { file: "ball-red.webp", title: "Red Ball", category: "toy", prompt: `Single glossy red rubber toy ball with gentle highlight, ${STYLE_SUFFIX}` },
  { file: "ball-blue.webp", title: "Blue Ball", category: "toy", prompt: `Single glossy sky-blue rubber toy ball with gentle highlight, ${STYLE_SUFFIX}` },
  { file: "block-red.webp", title: "Red Block", category: "toy", prompt: `Single rounded wooden toy cube block painted soft red, ${STYLE_SUFFIX}` },
  { file: "block-blue.webp", title: "Blue Block", category: "toy", prompt: `Single rounded wooden toy cube block painted calm blue, ${STYLE_SUFFIX}` },
  { file: "watering-can.webp", title: "Watering Can", category: "garden", prompt: `Cute pastel blue toy watering can with curved spout, ${STYLE_SUFFIX}` },
  { file: "butterfly.webp", title: "Pastel Butterfly", category: "celebration", prompt: `Cheerful pastel pink and yellow clay butterfly with rounded wings, ${STYLE_SUFFIX}` },
  { file: "balloon.webp", title: "Party Balloon", category: "celebration", prompt: `Cluster of three floating pastel balloons with soft curled strings, ${STYLE_SUFFIX}` },
  { file: "rainbow.webp", title: "Pastel Rainbow", category: "celebration", prompt: `Rounded pastel rainbow arc resting between two fluffy white clouds, ${STYLE_SUFFIX}` },
  { file: "trophy.webp", title: "Golden Trophy", category: "celebration", prompt: `Small cute rounded golden toy trophy cup with smiling star emblem, ${STYLE_SUFFIX}` },
  { file: "lantern.webp", title: "Warm Lantern", category: "celebration", prompt: `Soft glowing pastel amber paper sky lantern, ${STYLE_SUFFIX}` },
  { file: "medal.webp", title: "Star Medal", category: "celebration", prompt: `Rounded blue ribbon award medal with glossy golden star center, ${STYLE_SUFFIX}` },
  { file: "flower-pot.webp", title: "Flower Pot", category: "garden", prompt: `Terracotta clay pot holding a blooming pastel daisy flower, ${STYLE_SUFFIX}` },
];

/* ============================================================================
 * 4. NCF-FS C-8.1 CURRICULUM & GAME DATASETS (KG to Grade 5)
 * ========================================================================== */
const GRADE_COURSES = [
  {
    id: "kg",
    gradeLabel: "KG",
    streamCode: "C-8.1",
    title: "Colour Garden",
    titleTa: "வண்ணத் தோட்டம்",
    outcome: "Sorts objects by one property: colour, shape or size.",
    example: "Sorts red and blue objects into groups.",
    plantType: "daisy",
    levels: [
      {
        id: "kg-colour",
        title: "Colour Sorting",
        titleTa: "வண்ணப் பிரித்தல்",
        kind: "colour",
        official: true,
        theme: "petals",
        voicePrompt: {
          "en-IN": "Put red toys in the red basket, and blue toys in the blue basket.",
          "ta-IN": "சிவப்பு பொருட்களை சிவப்பு கூடையில், நீல பொருட்களை நீல கூடையில் போடுங்கள்.",
        },
        winLine: {
          "en-IN": "You sorted every red and blue toy with so much care! A pretty daisy grew for you!",
          "ta-IN": "அனைத்து சிவப்பு மற்றும் நீலப் பொருட்களையும் அழகாக பிரித்தீர்கள்!",
        },
      },
      {
        id: "kg-shape",
        title: "Shape Meadow",
        titleTa: "வடிவப் புல்வெளி",
        kind: "shape",
        official: false,
        theme: "rainbow",
        voicePrompt: {
          "en-IN": "Drop circles in the circle hole, and squares in the square hole.",
          "ta-IN": "வட்டங்களை வட்டத் துளையில், சதுரங்களை சதுரத் துளையில் போடுங்கள்.",
        },
        winLine: {
          "en-IN": "You sorted every circle and square so neatly! What a lovely rainbow!",
          "ta-IN": "வட்டங்களையும் சதுரங்களையும் மிக அழகாகப் பிரித்தீர்கள்!",
        },
      },
      {
        id: "kg-size",
        title: "Size Patch",
        titleTa: "அளவுத் தோட்டம்",
        kind: "size",
        official: false,
        theme: "bubbles",
        voicePrompt: {
          "en-IN": "Put big toys in the big space, and small toys in the small space.",
          "ta-IN": "பெரிய பொருட்களை பெரிய இடத்திலும், சிறிய பொருட்களை சிறிய இடத்திலும் வையுங்கள்.",
        },
        winLine: {
          "en-IN": "Big and small sorted so neatly! Bubbles are dancing for you!",
          "ta-IN": "பெரிய, சிறிய பொருட்களை நன்றாக பிரித்தீர்கள்!",
        },
      },
    ],
  },
  {
    id: "g1",
    gradeLabel: "Grade 1",
    streamCode: "C-8.1",
    title: "Shape Detective",
    titleTa: "வடிவத் துப்பறிவாளர்",
    outcome: "Sorts by two properties; finds the odd one out.",
    example: "Sorts objects by colour and shape; identifies the odd one out.",
    plantType: "tulip",
    levels: [
      {
        id: "g1-hunt",
        title: "Colour + Shape Hunt",
        titleTa: "வண்ணமும் வடிவமும் தேடு",
        kind: "hunt",
        official: true,
        theme: "shapes",
        voicePrompt: {
          "en-IN": "Use your detective eyes! Tap every shape matching both the colour and shape.",
          "ta-IN": "வண்ணமும் வடிவமும் பொருந்தும் எல்லா படங்களையும் தொடுங்கள்.",
        },
        winLine: {
          "en-IN": "Brilliant detective work! You matched both colour and shape every time!",
          "ta-IN": "சிறப்பான துப்பறிவு! வண்ணமும் வடிவமும் சரியாகக் கண்டுபிடித்தீர்கள்!",
        },
      },
      {
        id: "g1-odd",
        title: "Odd One Out",
        titleTa: "பொருந்தாதது எது?",
        kind: "odd",
        official: true,
        theme: "lanterns",
        voicePrompt: {
          "en-IN": "Look closely at the four items. Tap the one that does not belong.",
          "ta-IN": "நான்கு படங்களில் பொருந்தாத ஒன்றைக் கண்டுபிடித்து தொடுங்கள்.",
        },
        winLine: {
          "en-IN": "Sharp eyes, explorer! Warm lanterns glow for your discovery!",
          "ta-IN": "கூர்மையான பார்வை! பொருந்தாததை அழகாக கண்டுபிடித்தீர்கள்!",
        },
      },
    ],
  },
  {
    id: "g2",
    gradeLabel: "Grade 2",
    streamCode: "C-8.1",
    title: "Fruit Market",
    titleTa: "பழச் சந்தை",
    outcome: "Sorts into groups and sub-groups by own rules.",
    example: "Groups fruits into categories based on colour and type.",
    plantType: "sunflower",
    levels: [
      {
        id: "g2-colour",
        title: "Group by Colour",
        titleTa: "வண்ணத்தின்படி பிரி",
        kind: "by-colour",
        official: true,
        theme: "fruits",
        voicePrompt: {
          "en-IN": "Sort each fresh fruit into the Red, Yellow, Orange, or Purple crate.",
          "ta-IN": "பழங்களை அவற்றின் வண்ணத்திற்கு ஏற்ற பெட்டிகளில் வையுங்கள்.",
        },
        winLine: {
          "en-IN": "Every fruit stall is bright and tidy! You are a super helper!",
          "ta-IN": "பழக் கடை மிகவும் அழகாக அமைந்துவிட்டது!",
        },
      },
      {
        id: "g2-type",
        title: "Group by Type",
        titleTa: "வகையின்படி பிரி",
        kind: "by-type",
        official: true,
        theme: "bubbles",
        voicePrompt: {
          "en-IN": "Place each fruit in the crate matching its fruit family.",
          "ta-IN": "ஒவ்வொரு பழத்தையும் அதன் வகைப் பெட்டியில் வையுங்கள்.",
        },
        winLine: {
          "en-IN": "Lovely grouping! Every fruit family sits neatly together!",
          "ta-IN": "ஒவ்வொரு பழ வகையையும் அழகாகப் பிரித்துவிட்டீர்கள்!",
        },
      },
      {
        id: "g2-own",
        title: "My Own Rule",
        titleTa: "என் சொந்த விதி",
        kind: "own-rule",
        official: false,
        theme: "lanterns",
        voicePrompt: {
          "en-IN": "Pick your own crate labels and sort fruits into two groups your way.",
          "ta-IN": "உங்கள் சொந்த விதியின்படி பழங்களை இரண்டு பெட்டிகளில் பிரித்துப் பெயரிடுங்கள்.",
        },
        winLine: {
          "en-IN": "So creative! You invented and labelled your very own fruit stall!",
          "ta-IN": "மிகவும் படைப்பாற்றல் மிக்கது! உங்கள் சொந்த விதியை அமைத்துவிட்டீர்கள்!",
        },
      },
    ],
  },
  {
    id: "g3",
    gradeLabel: "Grade 3",
    streamCode: "C-8.1",
    title: "Number Adventure",
    titleTa: "எண் சாகசம்",
    outcome: "Sorts numbers (odd, even) and shapes by properties; tally marks.",
    example: "Sorts numbers into odd and even groups; uses tally marks.",
    plantType: "lotus",
    levels: [
      {
        id: "g3-oddeven",
        title: "Odd & Even Blocks",
        titleTa: "ஒற்றை & இரட்டை எண்கள்",
        kind: "odd-even",
        official: true,
        theme: "balloons",
        voicePrompt: {
          "en-IN": "See if every dot has a buddy! Sort each number into Odd or Even.",
          "ta-IN": "இரண்டு இரண்டாக ஜோடி சேருமா என்று பார்த்து ஒற்றை, இரட்டை கூடையில் போடுங்கள்.",
        },
        winLine: {
          "en-IN": "Floating balloons for you! You mastered odd and even buddy pairs!",
          "ta-IN": "ஒற்றை, இரட்டை எண்களை மிகச் சிறப்பாகக் கற்றுக்கொண்டீர்கள்!",
        },
      },
      {
        id: "g3-sides",
        title: "Sides & Corners",
        titleTa: "பக்கங்களும் மூலைகளும்",
        kind: "sides",
        official: false,
        theme: "rainbow",
        voicePrompt: {
          "en-IN": "Count the glowing corners and sides, then tap the matching group.",
          "ta-IN": "வடிவத்தின் பக்கங்களையும் மூலைகளையும் எண்ணி சரியான குழுவில் போடுங்கள்.",
        },
        winLine: {
          "en-IN": "Every polygon found its home! What a lovely rainbow!",
          "ta-IN": "எல்லா வடிவங்களையும் பக்கங்களின் அடிப்படையில் சரியாகப் பிரித்தீர்கள்!",
        },
      },
      {
        id: "g3-tally",
        title: "Tally Workshop",
        titleTa: "கோடு கணக்கு (Tally)",
        kind: "tally",
        official: true,
        theme: "stars",
        voicePrompt: {
          "en-IN": "Count the fruits carefully and tap Add Tally. Every fifth mark makes a bundle!",
          "ta-IN": "பழங்களை எண்ணி கோடு போடுங்கள். ஐந்தாவது கோடு குறுக்கே போட்டு கட்டாக மாறும்.",
        },
        winLine: {
          "en-IN": "Golden stars sparkle for your neat bundles of five tally marks!",
          "ta-IN": "ஐந்து ஐந்தாக அழகாக Tally கோடுகள் போட்டு முடித்தீர்கள்!",
        },
      },
    ],
  },
  {
    id: "g4",
    gradeLabel: "Grade 4",
    streamCode: "C-8.1",
    title: "Fruit Survey",
    titleTa: "பழக் கணக்கெடுப்பு",
    outcome: "Collects data in tables and pictographs.",
    example: "Collects classmates' favourite fruits and displays them in a pictograph.",
    plantType: "rose",
    levels: [
      {
        id: "g4-table",
        title: "Survey Table",
        titleTa: "கணக்கெடுப்பு அட்டவணை",
        kind: "table",
        official: true,
        theme: "petals",
        voicePrompt: {
          "en-IN": "Count how many classmates chose Apple, Banana, Mango, and Orange.",
          "ta-IN": "நண்பர்கள் தேர்ந்தெடுத்த ஆப்பிள், வாழை, மாம்பழம், ஆரஞ்சு எண்ணிக்கையை நிரப்புங்கள்.",
        },
        winLine: {
          "en-IN": "Exact counts! Apple 4, Banana 3, Mango 5, Orange 2!",
          "ta-IN": "கணக்கெடுப்பு அட்டவணை சரியாக நிரப்பப்பட்டது!",
        },
      },
      {
        id: "g4-picto",
        title: "Build Pictograph",
        titleTa: "பட வரைபடம்",
        kind: "picto",
        official: true,
        theme: "fruits",
        voicePrompt: {
          "en-IN": "One fruit picture stands for one child. Add fruits to build the pictograph.",
          "ta-IN": "ஒரு பழம் ஒரு மாணவரைக் குறிக்கும். பட வரைபடத்தை அமையுங்கள்.",
        },
        winLine: {
          "en-IN": "Your pictograph makes every friend's choice so easy to see!",
          "ta-IN": "அழகான பட வரைபடத்தை உருவாக்கிவிட்டீர்கள்!",
        },
      },
      {
        id: "g4-quiz",
        title: "Read Survey Data",
        titleTa: "தரவைப் படி",
        kind: "quiz",
        official: true,
        theme: "balloons",
        voicePrompt: {
          "en-IN": "Look at the pictograph and answer which fruit has the most, least, and total.",
          "ta-IN": "வரைபடத்தைப் பார்த்து அதிகம், குறைவு, மொத்தம் கேள்விகளுக்கு விடையளியுங்கள்.",
        },
        winLine: {
          "en-IN": "Wonderful data reading! You answered every survey question!",
          "ta-IN": "எல்லா கேள்விகளுக்கும் மிகச் சரியாக விடையளித்தீர்கள்!",
        },
      },
    ],
  },
  {
    id: "g5",
    gradeLabel: "Grade 5",
    streamCode: "C-8.1",
    title: "Graph Builder",
    titleTa: "வரைபட அமைப்பாளர்",
    outcome: "Reads and draws bar graphs; interprets data.",
    example: "Draws and interprets a bar graph showing favourite fruits.",
    plantType: "lily",
    levels: [
      {
        id: "g5-bars",
        title: "Stack Bar Graph",
        titleTa: "பட்டை வரைபடம்",
        kind: "bars",
        official: true,
        theme: "trophy",
        voicePrompt: {
          "en-IN": "Stack blocks to build each fruit bar: Apple 4, Banana 3, Mango 5, Orange 2.",
          "ta-IN": "ஆப்பிள் 4, வாழை 3, மாம்பழம் 5, ஆரஞ்சு 2 என பட்டைகளை உயர்த்துங்கள்.",
        },
        winLine: {
          "en-IN": "Champion graph builder! Every stacked bar matches the survey perfectly!",
          "ta-IN": "பட்டை வரைபடத்தை மிகச் சரியாகக் கட்டமைத்தீர்கள்!",
        },
      },
      {
        id: "g5-axes",
        title: "Label Axes",
        titleTa: "அச்சுப் பெயர்கள்",
        kind: "axes",
        official: true,
        theme: "stars",
        voicePrompt: {
          "en-IN": "Tap a label and place it on the correct Y-axis or X-axis of the bar graph.",
          "ta-IN": "சரியான பெயரைத் தேர்ந்தெடுத்து செங்குத்து மற்றும் கிடைமட்ட அச்சுகளில் வையுங்கள்.",
        },
        winLine: {
          "en-IN": "Perfectly labelled axes! Now anyone can read your bar graph!",
          "ta-IN": "இரண்டு அச்சுகளுக்கும் சரியான பெயர்களை இட்டீர்கள்!",
        },
      },
      {
        id: "g5-flowers",
        title: "Flower Data Reader",
        titleTa: "மலர் தரவு வாசிப்பு",
        kind: "flowers",
        official: false,
        theme: "trophy",
        voicePrompt: {
          "en-IN": "Read this new garden flower bar graph and answer the questions.",
          "ta-IN": "புதிய மலர் பட்டை வரைபடத்தைப் பார்த்து கேள்விகளுக்குப் பதிலளியுங்கள்.",
        },
        winLine: {
          "en-IN": "You read a brand new bar graph like a young scientist!",
          "ta-IN": "புதிய வரைபடத்தையும் மிக எளிதாக வாசித்துவிட்டீர்கள்!",
        },
      },
    ],
  },
];

/* Game Content Items */
const KG_COLOUR_ITEMS = [
  { id: "c1", asset: "apple.webp", short: "Apple", target: "red" },
  { id: "c2", asset: "ball-blue.webp", short: "Ball", target: "blue" },
  { id: "c3", asset: "strawberry.webp", short: "Berry", target: "red" },
  { id: "c4", asset: "block-blue.webp", short: "Block", target: "blue" },
  { id: "c5", asset: "ball-red.webp", short: "Ball", target: "red" },
  { id: "c6", asset: "block-red.webp", short: "Block", target: "red" },
  { id: "c7", asset: "ball-blue.webp", short: "Ball", target: "blue" },
  { id: "c8", asset: "apple.webp", short: "Apple", target: "red" },
];

const KG_SHAPE_ITEMS = [
  { id: "s1", shape: "circle", color: "#E2635B", short: "Circle", target: "circle" },
  { id: "s2", shape: "square", color: "#3B82F6", short: "Square", target: "square" },
  { id: "s3", shape: "circle", color: "#3B82F6", short: "Circle", target: "circle" },
  { id: "s4", shape: "square", color: "#E2635B", short: "Square", target: "square" },
  { id: "s5", shape: "circle", color: "#F59E0B", short: "Circle", target: "circle" },
  { id: "s6", shape: "square", color: "#10B981", short: "Square", target: "square" },
];

const KG_SIZE_ITEMS = [
  { id: "z1", asset: "ball-red.webp", short: "Ball", sizeClass: "scale-[1.08]", target: "big" },
  { id: "z2", asset: "ball-blue.webp", short: "Ball", sizeClass: "scale-[0.46]", target: "small" },
  { id: "z3", asset: "apple.webp", short: "Apple", sizeClass: "scale-[1.08]", target: "big" },
  { id: "z4", asset: "apple.webp", short: "Apple", sizeClass: "scale-[0.46]", target: "small" },
  { id: "z5", asset: "block-blue.webp", short: "Block", sizeClass: "scale-[1.08]", target: "big" },
  { id: "z6", asset: "block-red.webp", short: "Block", sizeClass: "scale-[0.46]", target: "small" },
];

const G1_HUNT_ROUNDS = [
  {
    prompt: "Find all Red Circles",
    targetColor: "#E05A52",
    targetShape: "circle",
    tokens: [
      { id: "t1", shape: "circle", color: "#E05A52", label: "Red Circle", match: true },
      { id: "t2", shape: "square", color: "#E05A52", label: "Red Square", match: false },
      { id: "t3", shape: "circle", color: "#3B82F6", label: "Blue Circle", match: false },
      { id: "t4", shape: "circle", color: "#E05A52", label: "Red Circle", match: true },
      { id: "t5", shape: "triangle", color: "#10B981", label: "Green Triangle", match: false },
      { id: "t6", shape: "circle", color: "#E05A52", label: "Red Circle", match: true },
    ],
  },
  {
    prompt: "Find all Blue Squares",
    targetColor: "#2563EB",
    targetShape: "square",
    tokens: [
      { id: "u1", shape: "square", color: "#2563EB", label: "Blue Square", match: true },
      { id: "u2", shape: "circle", color: "#2563EB", label: "Blue Circle", match: false },
      { id: "u3", shape: "square", color: "#F59E0B", label: "Yellow Square", match: false },
      { id: "u4", shape: "square", color: "#2563EB", label: "Blue Square", match: true },
      { id: "u5", shape: "triangle", color: "#2563EB", label: "Blue Triangle", match: false },
      { id: "u6", shape: "square", color: "#2563EB", label: "Blue Square", match: true },
    ],
  },
];

const G1_ODD_ROUNDS = [
  {
    prompt: "Which one is the odd one out?",
    cards: [
      { id: "o1", asset: "apple.webp", label: "Apple", odd: false },
      { id: "o2", asset: "banana.webp", label: "Banana", odd: false },
      { id: "o3", asset: "ball-blue.webp", label: "Blue Ball", odd: true },
      { id: "o4", asset: "mango.webp", label: "Mango", odd: false },
    ],
  },
  {
    prompt: "Which shape does not belong?",
    cards: [
      { id: "p1", shape: "circle", color: "#2563EB", label: "Blue Circle", odd: false },
      { id: "p2", shape: "circle", color: "#2563EB", label: "Blue Circle", odd: false },
      { id: "p3", shape: "circle", color: "#2563EB", label: "Blue Circle", odd: false },
      { id: "p4", shape: "triangle", color: "#E05A52", label: "Red Triangle", odd: true },
    ],
  },
];

const G2_FRUITS = [
  { id: "f1", asset: "apple.webp", name: "Apple", colourGroup: "red", typeGroup: "apple" },
  { id: "f2", asset: "strawberry.webp", name: "Berry", colourGroup: "red", typeGroup: "berry" },
  { id: "f3", asset: "banana.webp", name: "Banana", colourGroup: "yellow", typeGroup: "yellow" },
  { id: "f4", asset: "mango.webp", name: "Mango", colourGroup: "yellow", typeGroup: "yellow" },
  { id: "f5", asset: "orange.webp", name: "Orange", colourGroup: "orange", typeGroup: "citrus" },
  { id: "f6", asset: "grapes.webp", name: "Grapes", colourGroup: "purple", typeGroup: "berry" },
];

const G3_ODD_EVEN_NUMBERS = [3, 4, 7, 8, 5, 6];

const G3_SHAPES = [
  { id: "sh1", shape: "circle", color: "#3B82F6", label: "Circle", sides: 0, bin: "0" },
  { id: "sh2", shape: "triangle", color: "#F59E0B", label: "Triangle", sides: 3, bin: "3" },
  { id: "sh3", shape: "square", color: "#E05A52", label: "Square", sides: 4, bin: "4" },
  { id: "sh4", shape: "pentagon", color: "#10B981", label: "Pentagon", sides: 5, bin: "5+" },
  { id: "sh5", shape: "hexagon", color: "#8B5CF6", label: "Hexagon", sides: 6, bin: "5+" },
];

const G3_TALLY_ROUNDS = [
  { id: "tl1", asset: "apple.webp", fruit: "Apples", target: 5, label: "Count 5 Apples (1 full bundle!)" },
  { id: "tl2", asset: "mango.webp", fruit: "Mangoes", target: 7, label: "Count 7 Mangoes (5 + 2)" },
];

const FRUIT_SURVEY_DATA = [
  { id: "apple", name: "Apple", asset: "apple.webp", count: 4, color: "#E05A52" },
  { id: "banana", name: "Banana", asset: "banana.webp", count: 3, color: "#EAB308" },
  { id: "mango", name: "Mango", asset: "mango.webp", count: 5, color: "#F97316" },
  { id: "orange", name: "Orange", asset: "orange.webp", count: 2, color: "#FB923C" },
];

const CLASSMATE_CHOICES = [
  { id: 1, name: "Anu", fruit: "mango" },
  { id: 2, name: "Ravi", fruit: "apple" },
  { id: 3, name: "Diya", fruit: "banana" },
  { id: 4, name: "Kavi", fruit: "mango" },
  { id: 5, name: "Meera", fruit: "orange" },
  { id: 6, name: "Arun", fruit: "apple" },
  { id: 7, name: "Priya", fruit: "mango" },
  { id: 8, name: "Vihaan", fruit: "banana" },
  { id: 9, name: "Tara", fruit: "apple" },
  { id: 10, name: "Neel", fruit: "mango" },
  { id: 11, name: "Sana", fruit: "orange" },
  { id: 12, name: "Dev", fruit: "apple" },
  { id: 13, name: "Maya", fruit: "banana" },
  { id: 14, name: "Karthik", fruit: "mango" },
];

const G4_QUIZ_QUESTIONS = [
  { q: "Which fruit is liked by the MOST children?", options: ["Apple", "Banana", "Mango", "Orange"], answer: "Mango" },
  { q: "Which fruit is liked by the LEAST children?", options: ["Apple", "Banana", "Mango", "Orange"], answer: "Orange" },
  { q: "How many children answered the survey in total?", options: ["10", "12", "14", "16"], answer: "14" },
];

const FLOWER_DATASET = [
  { id: "rose", name: "Rose", count: 6, color: "#E11D48" },
  { id: "lotus", name: "Lotus", count: 4, color: "#EC4899" },
  { id: "lily", name: "Lily", count: 2, color: "#8B5CF6" },
  { id: "marigold", name: "Marigold", count: 5, color: "#F59E0B" },
];

const G5_QUIZ_QUESTIONS = [
  { q: "Which flower has the tallest bar?", options: ["Rose", "Lotus", "Lily", "Marigold"], answer: "Rose" },
  { q: "How many more Roses than Lilies are there?", options: ["2", "3", "4", "5"], answer: "4" },
];

/* ============================================================================
 * 5. INDEXEDDB SAFE HELPERS (for Gemini cached clay art)
 * ========================================================================== */
function openArtDb() {
  return new Promise((resolve, reject) => {
    try {
      if (typeof indexedDB === "undefined") {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    } catch (err) {
      reject(err);
    }
  });
}

async function idbGetAll() {
  try {
    const db = await openArtDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const out = {};
      const req = store.openCursor();
      req.onsuccess = (e) => {
        const cursor = e.target.result;
        if (cursor) {
          out[cursor.key] = cursor.value;
          cursor.continue();
        } else {
          resolve(out);
        }
      };
      req.onerror = () => resolve(out);
    });
  } catch {
    return {};
  }
}

async function idbPut(key, dataUrl) {
  try {
    const db = await openArtDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(dataUrl, key);
      tx.oncomplete = resolve;
      tx.onerror = reject;
    });
  } catch {
    /* ignore storage quota or privacy-mode errors */
  }
}

async function idbDelete(key) {
  try {
    const db = await openArtDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = resolve;
      tx.onerror = resolve;
    });
  } catch {
    /* ignore */
  }
}

/* ============================================================================
 * 5B. INDEXEDDB AUDIO CLIP HELPERS & VOICE CLIP CATALOG (Recorded-First Engine)
 * ========================================================================== */
function openAudioDb() {
  return new Promise((resolve, reject) => {
    try {
      if (typeof indexedDB === "undefined") {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      const req = indexedDB.open(AUDIO_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(AUDIO_STORE_NAME)) {
          db.createObjectStore(AUDIO_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    } catch (err) {
      reject(err);
    }
  });
}

async function audioIdbGetAll() {
  try {
    const db = await openAudioDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(AUDIO_STORE_NAME, "readonly");
      const store = tx.objectStore(AUDIO_STORE_NAME);
      const out = {};
      const req = store.openCursor();
      req.onsuccess = (e) => {
        const cursor = e.target.result;
        if (cursor) {
          out[cursor.key] = cursor.value;
          cursor.continue();
        } else {
          resolve(out);
        }
      };
      req.onerror = () => resolve(out);
    });
  } catch {
    return {};
  }
}

async function audioIdbPut(key, clipObj) {
  try {
    const db = await openAudioDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE_NAME, "readwrite");
      tx.objectStore(AUDIO_STORE_NAME).put(clipObj, key);
      tx.oncomplete = resolve;
      tx.onerror = reject;
    });
  } catch {
    /* ignore quota or privacy-mode errors */
  }
}

async function audioIdbDelete(key) {
  try {
    const db = await openAudioDb();
    await new Promise((resolve) => {
      const tx = db.transaction(AUDIO_STORE_NAME, "readwrite");
      tx.objectStore(AUDIO_STORE_NAME).delete(key);
      tx.oncomplete = resolve;
      tx.onerror = resolve;
    });
  } catch {
    /* ignore */
  }
}

function getVoiceClipCatalog() {
  const core = [
    { id: "welcome", title: "Home Greeting", text: "Hello, Little Explorer!" },
    { id: "login-welcome", title: "Login Welcome", text: "Welcome back, Little Explorer! What shall we learn today?" },
    { id: "owl-hi", title: "Owl Greeting", text: "Hello Little Explorer! What shall we learn together today?" },
    { id: "try-together", title: "Gentle Retry", text: "Let's try together!" },
    { id: "try-glow", title: "Glowing Basket Hint", text: "Let's try together. Look at the glowing basket." },
    { id: "try-buddy", title: "Odd/Even Buddy Hint", text: "Look at the buddy pairs and try again." },
    { id: "cheer-generic", title: "Cheer Again", text: "Hooray! You did a wonderful job!" },
    { id: "high-five", title: "Owl High-Five", text: "High five! You are wonderful and so bright!" },
  ];
  const levelClips = [];
  GRADE_COURSES.forEach((g) => {
    g.levels.forEach((lv) => {
      levelClips.push({
        id: lv.id,
        title: `${g.gradeLabel} · ${lv.title} (Guide)`,
        text: lv.voicePrompt?.["en-IN"] || lv.title,
      });
      levelClips.push({
        id: `${lv.id}-win`,
        title: `${g.gradeLabel} · ${lv.title} (Win)`,
        text: lv.winLine?.["en-IN"] || "Hooray! Wonderful job!",
      });
    });
  });
  return [...core, ...levelClips];
}

/* ============================================================================
 * 6. ERROR BOUNDARY (properly declared class component)
 * ========================================================================== */
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(err) {
    return { hasError: true, message: err?.message || "Something went gently wrong." };
  }

  componentDidCatch(err) {
    try {
      console.error("SparkLearn ErrorBoundary:", err);
    } catch {
      /* noop */
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-white flex items-center justify-center p-6 text-[#1E293B]">
          <div className="max-w-md w-full rounded-[28px] bg-white border border-[#E2E8F0] p-7 text-center sl-card-clay space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#4F84BF] text-white flex items-center justify-center sl-btn-clay">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-extrabold">Let us pause and refresh</h2>
            <p className="text-sm text-[#475569]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: "" })}
              className="px-6 py-3 rounded-2xl bg-[#4F84BF] hover:bg-[#4273AB] text-white font-bold cursor-pointer sl-btn-clay"
            >
              Try Again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

/* ============================================================================
 * 7. INDIAN ACCENT & SWEET LADY VOICE ENGINE + SOFT WEB AUDIO SOUNDS
 * ========================================================================== */
const INDIAN_NAME_HINTS =
  /\b(india|indian|neerja|prabhat|heera|ravi|veena|rishi|isha|sangeeta|lekha|pallavi|valluvar|swara|madhur|shruti|mohan|sobhana|midhun|sapna|gagan|kavya|ananya|aarti|priya|aditi|kajal|vani)\b/i;

const FEMALE_NAME_HINTS =
  /\b(neerja|heera|veena|isha|sangeeta|lekha|pallavi|swara|shruti|sobhana|sapna|kavya|ananya|aarti|priya|aditi|kajal|vani|female|woman|zira|aria|jenny|sonia|samantha|moira|karen|tessa)\b/i;

const MALE_NAME_HINTS = /\b(prabhat|ravi|rishi|valluvar|madhur|mohan|midhun|gagan|male|man|david|mark|daniel|george)\b/i;

function isIndianVoice(voice) {
  if (!voice) return false;
  const lang = (voice.lang || "").toLowerCase().replace("_", "-");
  if (lang.endsWith("-in") || /^(en|ta|hi|te|ml|kn)-in/.test(lang)) return true;
  if (INDIAN_NAME_HINTS.test(voice.name || "")) return true;
  return false;
}

function isLikelyFemaleVoice(voice) {
  const n = voice?.name || "";
  if (FEMALE_NAME_HINTS.test(n)) return true;
  if (MALE_NAME_HINTS.test(n)) return false;
  return false;
}

function findGoogleHiInVoice(voices) {
  if (!voices || voices.length === 0) return null;
  const normLang = (v) => (v.lang || "").toLowerCase().replace("_", "-");
  return (
    voices.find((v) => /google/i.test(v.name || "") && normLang(v) === "hi-in") ||
    voices.find((v) => /google/i.test(v.voiceURI || "") && normLang(v) === "hi-in") ||
    voices.find(
      (v) =>
        /google/i.test(v.name || "") &&
        /hi[-_]in|hindi|हिन्दी/i.test(`${v.name || ""} ${v.lang || ""}`)
    ) ||
    voices.find((v) => normLang(v) === "hi-in") ||
    null
  );
}

function pickBestNativeVoice(voices, targetLang, preferredURI, preferFemale = true) {
  if (!voices || voices.length === 0) return { voice: null, exactIndian: false, missingNative: true };
  if (preferredURI) {
    const manual = voices.find((v) => v.voiceURI === preferredURI);
    if (manual) return { voice: manual, exactIndian: isIndianVoice(manual), missingNative: false };
  }

  const normTarget = (targetLang || "en-IN").toLowerCase().replace("_", "-");
  if (normTarget === "en-in" || normTarget === "hi-in") {
    const googleHi = findGoogleHiInVoice(voices);
    if (googleHi) return { voice: googleHi, exactIndian: true, missingNative: false };
  }
  const baseLang = normTarget.split("-")[0];
  const langNameRe = LANG_HINTS[targetLang]?.re || null;

  const scored = voices.map((v) => {
    const vLang = (v.lang || "").toLowerCase().replace("_", "-");
    const vName = (v.name || "").toLowerCase();
    const haystack = `${v.name || ""} ${v.voiceURI || ""} ${v.lang || ""}`;
    let score = 0;
    let exactIndian = false;
    let matchesLang = false;

    if (vLang === normTarget) {
      score += 140;
      exactIndian = true;
      matchesLang = true;
    } else if (vLang.startsWith(`${baseLang}-`) || vLang === baseLang) {
      score += isIndianVoice(v) ? 120 : 95;
      exactIndian = isIndianVoice(v);
      matchesLang = true;
    } else if (langNameRe && baseLang !== "en" && langNameRe.test(haystack)) {
      score += 100;
      exactIndian = isIndianVoice(v);
      matchesLang = true;
    } else if (baseLang === "en" && isIndianVoice(v) && /\b(en|english|india|neerja|prabhat|heera|ravi|veena|rishi|isha|sangeeta)\b/i.test(vName + " " + vLang)) {
      score += 100;
      exactIndian = true;
      matchesLang = true;
    }

    if (/natural|online|neural/i.test(vName)) score += 28;
    if (/google/i.test(vName)) score += 12;
    if (preferFemale) {
      if (isLikelyFemaleVoice(v)) score += 22;
      else if (MALE_NAME_HINTS.test(vName)) score -= 10;
    }

    return { voice: v, score, exactIndian, matchesLang };
  });

  scored.sort((a, b) => b.score - a.score);
  const bestNative = scored.find((s) => s.matchesLang);
  if (bestNative) {
    return { voice: bestNative.voice, exactIndian: bestNative.exactIndian, missingNative: false };
  }
  return { voice: null, exactIndian: false, missingNative: true };
}

function useVoiceEngine(settings, recordedClips = {}, staticClips = {}) {
  const [voices, setVoices] = useState([]);
  const [speaking, setSpeaking] = useState(false);
  const [activeSource, setActiveSource] = useState("");
  const audioElRef = useRef(null);
  const objectUrlRef = useRef(null);
  const playTokenRef = useRef(0);

  const loadVoices = useCallback(() => {
    try {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        const list = window.speechSynthesis.getVoices() || [];
        const defaultVoice = findGoogleHiInVoice(list);
        const sorted = [...list].sort((a, b) => {
          if (defaultVoice) {
            if (a.voiceURI === defaultVoice.voiceURI) return -1;
            if (b.voiceURI === defaultVoice.voiceURI) return 1;
          }
          const ai = isIndianVoice(a) ? 0 : 1;
          const bi = isIndianVoice(b) ? 0 : 1;
          if (ai !== bi) return ai - bi;
          const af = isLikelyFemaleVoice(a) ? 0 : 1;
          const bf = isLikelyFemaleVoice(b) ? 0 : 1;
          if (af !== bf) return af - bf;
          return (a.name || "").localeCompare(b.name || "");
        });
        setVoices(sorted);
      }
    } catch {
      setVoices([]);
    }
  }, []);

  useEffect(() => {
    loadVoices();
    try {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.onvoiceschanged = loadVoices;
        return () => {
          window.speechSynthesis.onvoiceschanged = null;
        };
      }
    } catch {
      /* noop */
    }
  }, [loadVoices]);

  const match = useMemo(
    () => pickBestNativeVoice(voices, settings.language, settings.selectedVoiceURI, settings.preferFemaleVoice),
    [voices, settings.language, settings.selectedVoiceURI, settings.preferFemaleVoice]
  );

  const cleanupAudioEl = useCallback(() => {
    try {
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current.src = "";
        audioElRef.current = null;
      }
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    } catch {
      /* noop */
    }
  }, []);

  const stop = useCallback(() => {
    playTokenRef.current += 1;
    cleanupAudioEl();
    try {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      /* noop */
    }
    setSpeaking(false);
    setActiveSource("");
  }, [cleanupAudioEl]);

  useEffect(() => {
    return () => {
      cleanupAudioEl();
    };
  }, [cleanupAudioEl]);

  const playAudioSrc = useCallback(
    (src, sourceTag, token, rate = 1.0, revokeOnEnd = false) => {
      try {
        cleanupAudioEl();
        if (revokeOnEnd) objectUrlRef.current = src;
        const audio = new Audio(src);
        audioElRef.current = audio;
        audio.volume = 0.96;
        try {
          audio.playbackRate = Math.max(0.7, Math.min(1.3, rate));
        } catch {
          /* ignore browsers that lock playbackRate */
        }
        audio.onplay = () => {
          if (token === playTokenRef.current) {
            setSpeaking(true);
            setActiveSource(sourceTag);
          }
        };
        audio.onended = () => {
          if (revokeOnEnd && objectUrlRef.current === src) {
            URL.revokeObjectURL(src);
            objectUrlRef.current = null;
          }
          if (token === playTokenRef.current) {
            setSpeaking(false);
            setActiveSource("");
          }
        };
        audio.onerror = () => {
          if (revokeOnEnd && objectUrlRef.current === src) {
            URL.revokeObjectURL(src);
            objectUrlRef.current = null;
          }
          if (token === playTokenRef.current) {
            setSpeaking(false);
            setActiveSource("");
          }
        };
        const p = audio.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => {
            if (token === playTokenRef.current) {
              setSpeaking(false);
              setActiveSource("");
            }
          });
        }
      } catch {
        if (token === playTokenRef.current) {
          setSpeaking(false);
          setActiveSource("");
        }
      }
    },
    [cleanupAudioEl]
  );

  const playRawDataUrl = useCallback(
    (dataUrl, speed = 1.0) => {
      if (!dataUrl) return;
      stop();
      const token = ++playTokenRef.current;
      playAudioSrc(dataUrl, "sample", token, speed, false);
    },
    [stop, playAudioSrc]
  );

  const speakWithWebSpeech = useCallback(
    (rawText, lang, token) => {
      try {
        if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
        window.speechSynthesis.cancel();

        // Expand abbreviations ("KG" -> "Kindergarten", never "kilogram") and smooth cadence
        const text = normalizeSpeechText(rawText, lang);
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = lang;
        utter.rate = Math.max(0.55, Math.min(1.3, settings.voiceSpeed || 0.88));
        utter.pitch = Math.max(0.85, Math.min(1.25, settings.voicePitch || 1.0));
        utter.volume = 0.96;

        const chosen =
          lang !== settings.language
            ? pickBestNativeVoice(voices, lang, "", settings.preferFemaleVoice)
            : match;

        if (chosen.voice) {
          utter.voice = chosen.voice;
          utter.lang = chosen.voice.lang || lang;
        } else {
          utter.lang = lang;
        }

        utter.onstart = () => {
          if (token === playTokenRef.current) {
            setSpeaking(true);
            setActiveSource("device-tts");
          }
        };
        utter.onend = () => {
          if (token === playTokenRef.current) {
            setSpeaking(false);
            setActiveSource("");
          }
        };
        utter.onerror = () => {
          if (token === playTokenRef.current) {
            setSpeaking(false);
            setActiveSource("");
          }
        };
        window.speechSynthesis.speak(utter);
      } catch {
        if (token === playTokenRef.current) {
          setSpeaking(false);
          setActiveSource("");
        }
      }
    },
    [settings.language, settings.voiceSpeed, settings.voicePitch, settings.preferFemaleVoice, voices, match]
  );

  const speak = useCallback(
    (rawText, overrideLang, clipId) => {
      if (!settings.audioEnabled || !rawText) return;
      const lang = overrideLang || settings.language || "en-IN";
      cleanupAudioEl();
      try {
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          window.speechSynthesis.cancel();
        }
      } catch {
        /* noop */
      }
      const token = ++playTokenRef.current;

      // Priority 1: Uploaded / mic-recorded clip (IndexedDB) or bundled static clip (public/audio/manifest.json)
      if (settings.useRecordedAudio && clipId && clipId !== "__test_live__" && clipId !== "__device_only__") {
        const clip = recordedClips[`${lang}:${clipId}`] || (lang === "en-IN" ? recordedClips[clipId] : null);
        if (clip?.dataUrl) {
          const clipRate = settings.voiceSpeed ? Math.max(0.75, Math.min(1.25, settings.voiceSpeed / 0.88)) : 1.0;
          playAudioSrc(clip.dataUrl, "recorded", token, clipRate, false);
          return;
        }
        const staticFile = staticClips[`${lang}:${clipId}`] || (lang === "en-IN" ? staticClips[clipId] : null);
        if (staticFile) {
          const clipRate = settings.voiceSpeed ? Math.max(0.75, Math.min(1.25, settings.voiceSpeed / 0.88)) : 1.0;
          const staticUrl = staticFile.startsWith("/") || /^https?:\/\//.test(staticFile)
            ? staticFile
            : `${import.meta.env.BASE_URL}audio/${staticFile}`;
          playAudioSrc(staticUrl, "bundled", token, clipRate, false);
          return;
        }
      }

      // Priority 2: Optional external cloned-voice server (e.g., XTTS / F5-TTS / ElevenLabs proxy)
      const endpoint = (settings.customTtsEndpoint || "").trim();
      if (endpoint && clipId !== "__device_only__") {
        const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), 9000) : null;
        const headers = { "Content-Type": "application/json" };
        if ((settings.customTtsApiKey || "").trim()) {
          headers.Authorization = `Bearer ${settings.customTtsApiKey.trim()}`;
        }
        fetch(endpoint, {
          method: "POST",
          headers,
          body: JSON.stringify({
            text: normalizeSpeechText(rawText, lang),
            lang,
            clipId: clipId || "",
            speed: settings.voiceSpeed || 0.88,
          }),
          signal: controller?.signal,
        })
          .then((res) => {
            if (!res.ok) throw new Error(`TTS HTTP ${res.status}`);
            return res.blob();
          })
          .then((blob) => {
            if (timer) clearTimeout(timer);
            if (token !== playTokenRef.current) return;
            if (!blob || blob.size === 0) throw new Error("Empty audio");
            const objUrl = URL.createObjectURL(blob);
            playAudioSrc(objUrl, "cloned-api", token, 1.0, true);
          })
          .catch(() => {
            if (timer) clearTimeout(timer);
            if (token === playTokenRef.current) {
              speakWithWebSpeech(rawText, lang, token);
            }
          });
        return;
      }

      // Priority 3: Calibrated Indian female teacher Web Speech voice
      speakWithWebSpeech(rawText, lang, token);
    },
    [
      settings.audioEnabled,
      settings.language,
      settings.useRecordedAudio,
      settings.voiceSpeed,
      settings.customTtsEndpoint,
      settings.customTtsApiKey,
      recordedClips,
      staticClips,
      cleanupAudioEl,
      playAudioSrc,
      speakWithWebSpeech,
    ]
  );

  return { voices, match, staticClips, speaking, activeSource, speak, playRawDataUrl, stop, refresh: loadVoices };
}

function useSoundEffects(audioEnabled, musicEnabled) {
  const ctxRef = useRef(null);
  const musicTimerRef = useRef(null);

  const getCtx = useCallback(() => {
    if (typeof window === "undefined") return null;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!ctxRef.current) ctxRef.current = new AC();
      if (ctxRef.current.state === "suspended") ctxRef.current.resume().catch(() => {});
      return ctxRef.current;
    } catch {
      return null;
    }
  }, []);

  const tone = useCallback(
    (freq, dur = 0.16, type = "sine", vol = 0.08, delay = 0) => {
      if (!audioEnabled) return;
      const ctx = getCtx();
      if (!ctx) return;
      try {
        const now = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(vol, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.04);
      } catch {
        /* ignore audio failures */
      }
    },
    [audioEnabled, getCtx]
  );

  useEffect(() => {
    if (!musicEnabled || !audioEnabled) {
      if (musicTimerRef.current) clearInterval(musicTimerRef.current);
      musicTimerRef.current = null;
      return;
    }
    const notes = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3];
    let step = 0;
    musicTimerRef.current = setInterval(() => {
      const f = notes[(step * 2 + (step % 3)) % notes.length];
      tone(f, 1.4, "sine", 0.018);
      step += 1;
    }, 1800);
    return () => {
      if (musicTimerRef.current) clearInterval(musicTimerRef.current);
    };
  }, [musicEnabled, audioEnabled, tone]);

  return useMemo(
    () => ({
      pickup: () => tone(523.25, 0.11, "triangle", 0.06),
      snap: () => {
        tone(523.25, 0.16, "triangle", 0.08, 0);
        tone(659.25, 0.22, "sine", 0.075, 0.06);
      },
      gentleReturn: () => {
        tone(349.23, 0.18, "sine", 0.045, 0);
        tone(311.13, 0.22, "sine", 0.035, 0.08);
      },
      owlChirp: () => {
        tone(587.33, 0.12, "sine", 0.06, 0);
        tone(783.99, 0.16, "sine", 0.055, 0.09);
      },
      chalk: (isBundle) => {
        tone(isBundle ? 659.25 : 440, isBundle ? 0.22 : 0.08, "triangle", 0.06, 0);
        if (isBundle) tone(880, 0.28, "sine", 0.06, 0.08);
      },
      water: () => {
        tone(680, 0.09, "sine", 0.05, 0);
        tone(820, 0.11, "sine", 0.05, 0.06);
        tone(990, 0.14, "sine", 0.045, 0.12);
      },
      highFive: () => {
        tone(587.33, 0.12, "triangle", 0.07, 0);
        tone(783.99, 0.16, "triangle", 0.075, 0.07);
        tone(1046.5, 0.24, "sine", 0.065, 0.14);
      },
      celebrate: () => {
        [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5].forEach((n, i) => {
          tone(n, 0.42, i % 2 === 0 ? "triangle" : "sine", 0.075, i * 0.1);
        });
      },
    }),
    [tone]
  );
}

/* ============================================================================
 * 8. STUDIO-SHADED 3D CLAY & WOOD ILLUSTRATIONS + SMART ASSET LOADER
 * ========================================================================== */
function ClayBasketSvg({ color = "#DF6B63", dark = "#B44740", light = "#F8B4AE", outlineShape = null, className = "" }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 150 118" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`bk-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={light} />
          <stop offset="46%" stopColor={color} />
          <stop offset="100%" stopColor={dark} />
        </linearGradient>
        <linearGradient id={`bkr-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.6" />
          <stop offset="35%" stopColor={light} />
          <stop offset="100%" stopColor={dark} />
        </linearGradient>
        <linearGradient id={`bkin-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2D1E1A" stopOpacity="0.48" />
          <stop offset="100%" stopColor={dark} stopOpacity="0.88" />
        </linearGradient>
        <radialGradient id={`bs-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(30,41,59,0.28)" />
          <stop offset="100%" stopColor="rgba(30,41,59,0)" />
        </radialGradient>
      </defs>
      {/* Grounded contact shadow */}
      <ellipse cx="75" cy="108" rx="56" ry="8" fill={`url(#bs-${uid})`} />
      {/* 3D Side woven rim thickness */}
      <path d="M18 38 C18 22 132 22 132 38 L124 92 C122 102 28 102 26 92 Z" fill={dark} />
      {/* Deep recessed interior opening */}
      <ellipse cx="75" cy="36" rx="54" ry="15" fill={`url(#bkin-${uid})`} />
      {/* Woven 3D body with light-to-dark side curve */}
      <path d="M19 40 Q24 94 40 100 L110 100 Q126 94 131 40 Q75 56 19 40 Z" fill={`url(#bk-${uid})`} />
      {/* Glossy vertical side specular sheen */}
      <path d="M36 44 Q40 86 48 96 L60 98 Q54 84 52 46 Z" fill="rgba(255,255,255,0.22)" />
      {/* 3D curved horizontal weave coils */}
      {[54, 68, 82, 93].map((y, idx) => (
        <g key={y}>
          <path
            d={`M${22 + idx * 4.5} ${y} Q75 ${y + 9} ${128 - idx * 4.5} ${y}`}
            stroke="rgba(0,0,0,0.16)"
            strokeWidth="3.2"
            fill="none"
          />
          <path
            d={`M${22 + idx * 4.5} ${y - 2} Q75 ${y + 7} ${128 - idx * 4.5} ${y - 2}`}
            stroke="rgba(255,255,255,0.42)"
            strokeWidth="2.4"
            fill="none"
          />
        </g>
      ))}
      {/* Woven vertical ribs */}
      {[36, 54, 75, 96, 114].map((x) => (
        <path
          key={x}
          d={`M${x} 43 Q${75 + (x - 75) * 0.88} 72 ${75 + (x - 75) * 0.72} 99`}
          stroke="rgba(0,0,0,0.14)"
          strokeWidth="2.5"
          fill="none"
        />
      ))}
      {/* Thick rounded 3D front rim lip */}
      <path
        d="M14 34 Q75 52 136 34 C139 43 135 48 128 50 Q75 64 22 50 C15 48 11 43 14 34 Z"
        fill={`url(#bkr-${uid})`}
        stroke="rgba(255,255,255,0.55)"
        strokeWidth="1.4"
      />
      <ellipse cx="48" cy="40" rx="22" ry="3.2" fill="rgba(255,255,255,0.55)" transform="rotate(8 48 40)" />
      {/* Optional Shape / Size Outline Badge (pure visual cue — zero colour distraction!) */}
      {outlineShape === "circle" && (
        <g transform="translate(75, 76)">
          <circle cx="0" cy="0" r="19" fill="rgba(255,255,255,0.94)" stroke={dark} strokeWidth="2.2" />
          <circle cx="0" cy="0" r="11" fill="none" stroke="#334155" strokeWidth="3.5" />
        </g>
      )}
      {outlineShape === "square" && (
        <g transform="translate(75, 76)">
          <rect x="-19" y="-19" width="38" height="38" rx="9" fill="rgba(255,255,255,0.94)" stroke={dark} strokeWidth="2.2" />
          <rect x="-10.5" y="-10.5" width="21" height="21" rx="2.5" fill="none" stroke="#334155" strokeWidth="3.5" />
        </g>
      )}
      {outlineShape === "big" && (
        <g transform="translate(75, 76)">
          <circle cx="0" cy="0" r="19" fill="rgba(255,255,255,0.94)" stroke={dark} strokeWidth="2.2" />
          <circle cx="0" cy="0" r="12" fill="none" stroke="#334155" strokeWidth="3.2" strokeDasharray="5 3" />
        </g>
      )}
      {outlineShape === "small" && (
        <g transform="translate(75, 76)">
          <circle cx="0" cy="0" r="19" fill="rgba(255,255,255,0.94)" stroke={dark} strokeWidth="2.2" />
          <circle cx="0" cy="0" r="6" fill="none" stroke="#334155" strokeWidth="3.2" />
        </g>
      )}
    </svg>
  );
}

/* Tactile 3D Wooden Montessori Shape-Sorter Hole (Circle / Square Cutout) */
function ShapeSorterHoleSvg({ shape = "circle", active = false, className = "" }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 180 126" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`sh-top-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FBF3E8" />
          <stop offset="60%" stopColor="#ECD8C1" />
          <stop offset="100%" stopColor="#DFC3A3" />
        </linearGradient>
        <linearGradient id={`sh-edge-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C8A27B" />
          <stop offset="100%" stopColor="#9A724C" />
        </linearGradient>
        <linearGradient id={`sh-wall-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8F6B48" />
          <stop offset="100%" stopColor="#5C4128" />
        </linearGradient>
        <radialGradient id={`sh-pit-${uid}`} cx="50%" cy="62%" r="60%">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="70%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </radialGradient>
        <radialGradient id={`sh-shadow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(30,41,59,0.22)" />
          <stop offset="100%" stopColor="rgba(30,41,59,0)" />
        </radialGradient>
      </defs>

      {/* Soft contact shadow under wooden board */}
      <ellipse cx="90" cy="113" rx="74" ry="9" fill={`url(#sh-shadow-${uid})`} />

      {/* Thick 3D wooden board side/front edge */}
      <rect x="14" y="24" width="152" height="86" rx="22" fill={`url(#sh-edge-${uid})`} />
      {/* Subtle wood grain lines on front edge */}
      <path d="M28 100 Q90 103 152 100" stroke="rgba(255,255,255,0.22)" strokeWidth="2" fill="none" />

      {/* Sunlit top wooden surface */}
      <rect
        x="14"
        y="12"
        width="152"
        height="84"
        rx="22"
        fill={`url(#sh-top-${uid})`}
        stroke={active ? "#4F84BF" : "#FFFFFF"}
        strokeWidth={active ? "3.5" : "2"}
      />
      {/* Corner wooden dowel pins */}
      {[
        [29, 25],
        [151, 25],
        [29, 83],
        [151, 83],
      ].map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="3.2" fill="#C9A885" stroke="rgba(255,255,255,0.65)" strokeWidth="1" />
      ))}

      {/* Subtle wood grain streaks on top deck */}
      <path d="M26 42 Q52 38 72 41" stroke="rgba(166,132,100,0.16)" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M112 68 Q134 65 152 69" stroke="rgba(166,132,100,0.16)" strokeWidth="2" fill="none" strokeLinecap="round" />

      {shape === "circle" ? (
        <g>
          {/* Active glow ring when hovering or hinting */}
          {active && (
            <ellipse
              cx="90"
              cy="54"
              rx="39"
              ry="31"
              fill="none"
              stroke="#4F84BF"
              strokeWidth="4"
              strokeDasharray="6 5"
            />
          )}
          {/* Outer cutout bevel */}
          <ellipse cx="90" cy="54" rx="34" ry="26" fill={`url(#sh-wall-${uid})`} stroke="rgba(255,255,255,0.55)" strokeWidth="1.5" />
          {/* Deep dark recessed circle hole (shifted down to show thick top inner wall!) */}
          <ellipse cx="90" cy="58.5" rx="31" ry="21.5" fill={`url(#sh-pit-${uid})`} />
          {/* Inner bottom rim highlight */}
          <path d="M62 66 Q90 83 118 66" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="2" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          {/* Active glow outline when hovering or hinting */}
          {active && (
            <rect
              x="53"
              y="22"
              width="74"
              height="64"
              rx="10"
              fill="none"
              stroke="#4F84BF"
              strokeWidth="4"
              strokeDasharray="6 5"
            />
          )}
          {/* Outer cutout bevel */}
          <rect x="58" y="27" width="64" height="54" rx="7" fill={`url(#sh-wall-${uid})`} stroke="rgba(255,255,255,0.55)" strokeWidth="1.5" />
          {/* Deep dark recessed square hole (shifted down to show thick top inner wall!) */}
          <rect x="61.5" y="34" width="57" height="44" rx="5" fill={`url(#sh-pit-${uid})`} />
          {/* Inner wall corner bevel lines for unmistakable 3D depth */}
          <line x1="58" y1="27" x2="61.5" y2="34" stroke="rgba(0,0,0,0.22)" strokeWidth="1.5" />
          <line x1="122" y1="27" x2="118.5" y2="34" stroke="rgba(0,0,0,0.22)" strokeWidth="1.5" />
        </g>
      )}
    </svg>
  );
}

/* Tactile 3D Big vs Small Montessori Size-Sorting Mat (No Basket!) */
function SizeSorterMatSvg({ size = "big", active = false, className = "" }) {
  const uid = useId().replace(/:/g, "");
  const isBig = size === "big";
  return (
    <svg viewBox="0 0 180 126" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`sz-top-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={isBig ? "#ECFDF5" : "#EFF6FF"} />
          <stop offset="100%" stopColor={isBig ? "#D1FAE5" : "#DBEAFE"} />
        </linearGradient>
        <linearGradient id={`sz-edge-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={isBig ? "#6EE7B7" : "#93C5FD"} />
          <stop offset="100%" stopColor={isBig ? "#34D399" : "#60A5FA"} />
        </linearGradient>
        <radialGradient id={`sz-sh-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(30,41,59,0.18)" />
          <stop offset="100%" stopColor="rgba(30,41,59,0)" />
        </radialGradient>
      </defs>

      {isBig ? (
        <g>
          {/* Large grounded shadow */}
          <ellipse cx="90" cy="112" rx="76" ry="9" fill={`url(#sz-sh-${uid})`} />
          {/* Large 3D rounded tray/mat edge */}
          <rect x="12" y="20" width="156" height="90" rx="24" fill={`url(#sz-edge-${uid})`} />
          {/* Large sunlit top surface */}
          <rect
            x="12"
            y="10"
            width="156"
            height="88"
            rx="24"
            fill={`url(#sz-top-${uid})`}
            stroke={active ? "#16A34A" : "#FFFFFF"}
            strokeWidth={active ? "4" : "2.5"}
          />
          {/* Giant dashed size target ring */}
          <ellipse
            cx="90"
            cy="54"
            rx="54"
            ry="32"
            fill="rgba(255,255,255,0.58)"
            stroke={active ? "#16A34A" : "#059669"}
            strokeWidth="3"
            strokeDasharray="7 5"
          />
          {/* Subtle outward arrows indicating BIG size */}
          <path d="M24 54 L33 48 M24 54 L33 60 M156 54 L147 48 M156 54 L147 60" stroke="#059669" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ) : (
        <g>
          {/* Faint outer guide showing contrast against the BIG slot */}
          <rect
            x="12"
            y="10"
            width="156"
            height="88"
            rx="24"
            fill="none"
            stroke="#CBD5E1"
            strokeWidth="2"
            strokeDasharray="5 6"
          />
          {/* Tiny grounded shadow */}
          <ellipse cx="90" cy="83" rx="34" ry="5" fill={`url(#sz-sh-${uid})`} />
          {/* Small 3D rounded tray/mat edge */}
          <rect x="54" y="40" width="72" height="42" rx="14" fill={`url(#sz-edge-${uid})`} />
          {/* Small sunlit top surface */}
          <rect
            x="54"
            y="34"
            width="72"
            height="42"
            rx="14"
            fill={`url(#sz-top-${uid})`}
            stroke={active ? "#2563EB" : "#FFFFFF"}
            strokeWidth={active ? "3.5" : "2"}
          />
          {/* Tiny dashed size target ring */}
          <ellipse
            cx="90"
            cy="55"
            rx="18"
            ry="12"
            fill="rgba(255,255,255,0.68)"
            stroke={active ? "#2563EB" : "#3B82F6"}
            strokeWidth="2.5"
            strokeDasharray="4 4"
          />
        </g>
      )}
    </svg>
  );
}

function ButterflySvg({ color = "#F4A4C0", accent = "#FAD96B", className = "" }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 88 72" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`bf1-${uid}`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
          <stop offset="30%" stopColor={color} />
          <stop offset="100%" stopColor="#C46B8E" />
        </radialGradient>
        <radialGradient id={`bf2-${uid}`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="40%" stopColor={accent} />
          <stop offset="100%" stopColor="#D99B29" />
        </radialGradient>
      </defs>
      <ellipse cx="44" cy="64" rx="22" ry="5" fill="rgba(15,23,42,0.12)" />
      {/* 3D puffed wings */}
      <ellipse cx="26" cy="26" rx="20" ry="16" fill={`url(#bf1-${uid})`} transform="rotate(-24 26 26)" />
      <ellipse cx="62" cy="26" rx="20" ry="16" fill={`url(#bf1-${uid})`} transform="rotate(24 62 26)" />
      <ellipse cx="29" cy="46" rx="14" ry="12" fill={`url(#bf2-${uid})`} transform="rotate(14 29 46)" />
      <ellipse cx="59" cy="46" rx="14" ry="12" fill={`url(#bf2-${uid})`} transform="rotate(-14 59 46)" />
      {/* Glossy shine drops */}
      <ellipse cx="21" cy="20" rx="7" ry="4" fill="rgba(255,255,255,0.6)" transform="rotate(-30 21 20)" />
      <ellipse cx="67" cy="20" rx="7" ry="4" fill="rgba(255,255,255,0.6)" transform="rotate(30 67 20)" />
      <circle cx="29" cy="45" r="4.5" fill="rgba(255,255,255,0.52)" />
      <circle cx="59" cy="45" r="4.5" fill="rgba(255,255,255,0.52)" />
      {/* Velvet 3D clay body */}
      <rect x="40" y="17" width="8" height="36" rx="4" fill="#5B443E" />
      <circle cx="44" cy="17" r="6" fill="#6F534B" />
      <circle cx="42" cy="15" r="2" fill="rgba(255,255,255,0.45)" />
      <path d="M41 13 Q34 4 27 7" stroke="#5B443E" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M47 13 Q54 4 61 7" stroke="#5B443E" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <circle cx="27" cy="7" r="2.6" fill="#FDE047" />
      <circle cx="61" cy="7" r="2.6" fill="#FDE047" />
    </svg>
  );
}

function MedalSvg({ color = "#4F84BF", className = "" }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 70 84" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`md-${uid}`} cx="34%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="28%" stopColor="#FDE047" />
          <stop offset="72%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </radialGradient>
        <linearGradient id={`rib-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#8BB4DE" />
          <stop offset="55%" stopColor={color} />
          <stop offset="100%" stopColor="#355F91" />
        </linearGradient>
      </defs>
      <ellipse cx="35" cy="78" rx="18" ry="4" fill="rgba(30,41,59,0.16)" />
      <path d="M18 4 L35 38 L52 4 L40 4 L35 18 L30 4 Z" fill={`url(#rib-${uid})`} />
      {/* 3D medal edge extrusion */}
      <circle cx="35" cy="54" r="22" fill="#92400E" />
      {/* Beveled gold front face */}
      <circle cx="35" cy="50" r="22" fill={`url(#md-${uid})`} stroke="#FEF3C7" strokeWidth="2.5" />
      <circle cx="35" cy="50" r="16" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
      {/* Raised 3D star */}
      <path d="M35 36 L39.2 45 L49 46.2 L41.8 53 L43.6 62.5 L35 57.8 L26.4 62.5 L28.2 53 L21 46.2 L30.8 45 Z" fill="#FFFBEB" stroke="#D97706" strokeWidth="1.2" />
      <ellipse cx="26" cy="39" rx="7" ry="3.5" fill="rgba(255,255,255,0.48)" transform="rotate(-28 26 39)" />
    </svg>
  );
}

function FlowerVisual({ type = "daisy", potted = false, className = "", style = {} }) {
  const uid = useId().replace(/:/g, "");
  const palettes = {
    daisy: { petal: "#FFFFFF", petalDark: "#D6E6F7", center: "#FACC15", centerDark: "#D97706" },
    tulip: { petal: "#F9A8D4", petalDark: "#DB2777", center: "#FDE047", centerDark: "#D97706" },
    sunflower: { petal: "#FDE047", petalDark: "#EAB308", center: "#92400E", centerDark: "#451A03" },
    lotus: { petal: "#FBCFE8", petalDark: "#BE185D", center: "#FDE047", centerDark: "#CA8A04" },
    rose: { petal: "#FDA4AF", petalDark: "#E11D48", center: "#FFE4E6", centerDark: "#BE123C" },
    lily: { petal: "#DDD6FE", petalDark: "#7C3AED", center: "#FDE047", centerDark: "#CA8A04" },
  };
  const p = palettes[type] || palettes.daisy;
  return (
    <svg viewBox="0 0 90 116" className={className} style={style} aria-hidden="true">
      <defs>
        <radialGradient id={`fp-${uid}`} cx="36%" cy="24%" r="76%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
          <stop offset="32%" stopColor={p.petal} />
          <stop offset="100%" stopColor={p.petalDark} />
        </radialGradient>
        <radialGradient id={`fc-${uid}`} cx="34%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFFBEB" stopOpacity="0.8" />
          <stop offset="40%" stopColor={p.center} />
          <stop offset="100%" stopColor={p.centerDark} />
        </radialGradient>
        <linearGradient id={`fpot-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#F5A686" />
          <stop offset="42%" stopColor="#DE7C5A" />
          <stop offset="100%" stopColor="#A94F35" />
        </linearGradient>
      </defs>
      {/* Contact shadow */}
      <ellipse cx="45" cy={potted ? 110 : 102} rx={potted ? 26 : 18} ry="5" fill="rgba(30,41,59,0.16)" />
      {/* 3D Stem */}
      <path d="M45 90 Q42 64 45 42" stroke="#16A34A" strokeWidth="7" fill="none" strokeLinecap="round" />
      <path d="M43.5 88 Q41 64 43.5 43" stroke="#86EFAC" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      {/* 3D Plump leaves */}
      <ellipse cx="29" cy="68" rx="14" ry="7" fill="#22C55E" transform="rotate(-28 29 68)" />
      <ellipse cx="27" cy="66" rx="9" ry="3.2" fill="#86EFAC" transform="rotate(-28 27 66)" />
      <ellipse cx="61" cy="62" rx="14" ry="7" fill="#16A34A" transform="rotate(24 61 62)" />
      <ellipse cx="59" cy="60" rx="9" ry="3" fill="#4ADE80" transform="rotate(24 59 60)" />
      {/* Optional 3D Terracotta Clay Pot */}
      {potted && (
        <g>
          <path d="M24 84 L66 84 L59 109 L31 109 Z" fill={`url(#fpot-${uid})`} />
          <rect x="20" y="77" width="50" height="10" rx="5" fill={`url(#fpot-${uid})`} stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
          <ellipse cx="45" cy="78" rx="21" ry="3.5" fill="#6D4C41" />
        </g>
      )}
      {/* Multi-layered 3D petals */}
      {[30, 90, 150, 210, 270, 330].map((ang) => (
        <ellipse
          key={`bk-${ang}`}
          cx="45"
          cy="19"
          rx="9.5"
          ry="13.5"
          fill={p.petalDark}
          opacity="0.72"
          transform={`rotate(${ang} 45 35)`}
        />
      ))}
      {[0, 60, 120, 180, 240, 300].map((ang) => (
        <ellipse
          key={`ft-${ang}`}
          cx="45"
          cy="20"
          rx="10"
          ry="14"
          fill={`url(#fp-${uid})`}
          stroke="rgba(255,255,255,0.6)"
          strokeWidth="1.2"
          transform={`rotate(${ang} 45 35)`}
        />
      ))}
      {/* Glossy 3D center dome */}
      <circle cx="45" cy="35" r="11.5" fill={`url(#fc-${uid})`} stroke="rgba(255,255,255,0.65)" strokeWidth="1.8" />
      <ellipse cx="41" cy="31" rx="4.5" ry="2.6" fill="rgba(255,255,255,0.5)" transform="rotate(-24 41 31)" />
    </svg>
  );
}

/* True 3D Extruded Clay Polygons & Blocks */
function ClayPolygon({ shape = "circle", color = "#4F84BF", showSides = false, showCorners = false, className = "" }) {
  const uid = useId().replace(/:/g, "");
  const getVertices = () => {
    if (shape === "triangle") return [[60, 16], [102, 86], [18, 86]];
    if (shape === "square") return [[24, 20], [96, 20], [96, 86], [24, 86]];
    if (shape === "pentagon") return [[60, 14], [102, 42], [86, 88], [34, 88], [18, 42]];
    if (shape === "hexagon") return [[60, 14], [99, 34], [99, 72], [60, 92], [21, 72], [21, 34]];
    return null;
  };
  const verts = getVertices();
  const points = verts ? verts.map((p) => p.join(",")).join(" ") : "";
  const extrudedPoints = verts ? verts.map(([x, y]) => `${x},${y + 13}`).join(" ") : "";

  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`pg-${uid}`} cx="32%" cy="22%" r="76%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
          <stop offset="30%" stopColor={color} />
          <stop offset="100%" stopColor={color} />
        </radialGradient>
        <filter id={`sh-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="5" stdDeviation="3" floodColor="#1E293B" floodOpacity="0.22" />
        </filter>
      </defs>
      {/* Contact shadow */}
      <ellipse cx="60" cy="108" rx="38" ry="7" fill="rgba(30,41,59,0.18)" />
      {shape === "circle" ? (
        <g filter={`url(#sh-${uid})`}>
          {/* 3D thick extruded cylinder wall */}
          <ellipse cx="60" cy="64" rx="40" ry="37" fill={color} />
          <ellipse cx="60" cy="64" rx="40" ry="37" fill="rgba(15,23,42,0.28)" />
          {/* Glossy domed top face */}
          <ellipse cx="60" cy="52" rx="40" ry="37" fill={`url(#pg-${uid})`} stroke="rgba(255,255,255,0.65)" strokeWidth="3" />
          <ellipse cx="44" cy="36" rx="14" ry="7.5" fill="rgba(255,255,255,0.48)" transform="rotate(-24 44 36)" />
        </g>
      ) : (
        <g filter={`url(#sh-${uid})`}>
          {/* 3D Extruded Bottom Rim & Side Connectors */}
          <polygon points={extrudedPoints} fill={color} stroke={color} strokeWidth="6" strokeLinejoin="round" />
          <polygon points={extrudedPoints} fill="rgba(15,23,42,0.28)" />
          {verts.map(([x, y], idx) => {
            const [nx, ny] = verts[(idx + 1) % verts.length];
            return (
              <polygon
                key={`wall-${idx}`}
                points={`${x},${y} ${nx},${ny} ${nx},${ny + 13} ${x},${y + 13}`}
                fill={color}
                stroke={color}
                strokeWidth="2"
                strokeLinejoin="round"
              />
            );
          })}
          {verts.map(([x, y], idx) => {
            const [nx, ny] = verts[(idx + 1) % verts.length];
            return (
              <polygon
                key={`shade-${idx}`}
                points={`${x},${y} ${nx},${ny} ${nx},${ny + 13} ${x},${y + 13}`}
                fill="rgba(15,23,42,0.24)"
              />
            );
          })}
          {/* Top glossy clay face */}
          <polygon
            points={points}
            fill={`url(#pg-${uid})`}
            stroke={showSides ? "#4F84BF" : "rgba(255,255,255,0.68)"}
            strokeWidth={showSides ? 5 : 4}
            strokeLinejoin="round"
          />
          <ellipse cx="48" cy="38" rx="12" ry="5.5" fill="rgba(255,255,255,0.34)" transform="rotate(-18 48 38)" />
        </g>
      )}
      {showCorners &&
        verts &&
        verts.map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r="10.5" fill="#4F84BF" stroke="#FFFFFF" strokeWidth="2.5" />
            <text x={x} y={y + 4} textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFFFF">
              {i + 1}
            </text>
          </g>
        ))}
    </svg>
  );
}

/* 3D Extruded Toy Bar Block for Grade 5 Bar Graphs */
function Toy3DBlockBar({ color = "#4F84BF", className = "", style = {} }) {
  return (
    <div
      className={`relative w-full rounded-[8px] shadow-[0_4px_10px_-2px_rgba(30,41,59,0.22)] ${className}`}
      style={{
        background: `linear-gradient(135deg, ${color} 0%, ${color} 68%, rgba(15,23,42,0.22) 100%)`,
        borderTop: "4px solid rgba(255,255,255,0.48)",
        borderLeft: "2px solid rgba(255,255,255,0.3)",
        borderRight: "5px solid rgba(15,23,42,0.2)",
        borderBottom: "3px solid rgba(15,23,42,0.18)",
        ...style,
      }}
    >
      <div className="pointer-events-none absolute top-1 left-1.5 right-2 h-1.5 rounded-full bg-white/40" />
    </div>
  );
}

/* 3D Rounded Wooden/Chalk Tally Sticks */
function TallyDisplay({ count = 0, dark = false, animate = true }) {
  const uid = useId().replace(/:/g, "");
  const cTop = dark ? "#F8FAFC" : "#8BB4DE";
  const cMid = dark ? "#CBD5E1" : "#4F84BF";
  const cDark = dark ? "#64748B" : "#325882";
  const bundles = Math.floor(count / 5);
  const rem = count % 5;

  if (count === 0) {
    return <span className="text-[0.88em] font-bold text-[#64748B]">Tap Add Tally to place 3D sticks</span>;
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-6">
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <defs>
          <linearGradient id={`st-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={cTop} />
            <stop offset="50%" stopColor={cMid} />
            <stop offset="100%" stopColor={cDark} />
          </linearGradient>
          <linearGradient id={`sx-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FCD34D" />
            <stop offset="50%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>
        </defs>
      </svg>
      {Array.from({ length: bundles }).map((_, bIdx) => (
        <svg key={`b-${bIdx}`} viewBox="0 0 68 60" className="w-[70px] h-[60px] drop-shadow-sm">
          {[12, 24, 36, 48].map((x) => (
            <rect
              key={x}
              x={x - 3}
              y="6"
              width="7"
              height="48"
              rx="3.5"
              fill={`url(#st-${uid})`}
              className={animate ? "sl-item-drop" : ""}
            />
          ))}
          <line x1="6" y1="47" x2="60" y2="14" stroke="rgba(15,23,42,0.22)" strokeWidth="8" strokeLinecap="round" />
          <line x1="6" y1="44" x2="60" y2="11" stroke={`url(#sx-${uid})`} strokeWidth="7" strokeLinecap="round" className={animate ? "sl-chalk-draw" : ""} />
        </svg>
      ))}
      {rem > 0 && (
        <svg viewBox={`0 0 ${Math.max(24, rem * 15 + 10)} 60`} style={{ width: `${Math.max(24, rem * 15 + 10)}px` }} className="h-[60px] drop-shadow-sm">
          {Array.from({ length: rem }).map((_, rIdx) => (
            <rect
              key={rIdx}
              x={8 + rIdx * 15}
              y="6"
              width="7"
              height="48"
              rx="3.5"
              fill={`url(#st-${uid})`}
              className={animate ? "sl-item-drop" : ""}
            />
          ))}
        </svg>
      )}
    </div>
  );
}

/* Rich 3D Storybook Clay Garden Panorama (handcrafted, sunlit, zero AI flatness!) */
function RichGardenDioramaSvg({ gardenCount = 3, className = "", fullPage = false }) {
  const uid = useId().replace(/:/g, "");
  const types = ["daisy", "tulip", "sunflower", "lotus", "rose", "lily"];
  const blooms = Math.max(1, Math.min(6, gardenCount));

  return (
    <svg
      viewBox={fullPage ? "0 -110 680 330" : "0 0 680 210"}
      className={className}
      style={fullPage ? { overflow: "visible" } : undefined}
      preserveAspectRatio={fullPage ? "xMidYMax meet" : "xMidYMid slice"}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#CBE5FB" />
          <stop offset="55%" stopColor="#E9F4FE" />
          <stop offset="100%" stopColor="#FFFDF2" />
        </linearGradient>
        <radialGradient id={`sun-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="40%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#FDE68A" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`h1-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#B8E7B4" />
          <stop offset="100%" stopColor="#81C784" />
        </linearGradient>
        <linearGradient id={`h2-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8ED989" />
          <stop offset="100%" stopColor="#56B15C" />
        </linearGradient>
        <linearGradient id={`pond-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#CBE8FA" />
          <stop offset="60%" stopColor="#7AB7E4" />
          <stop offset="100%" stopColor="#5897CA" />
        </linearGradient>
        <linearGradient id={`path-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FEF7E6" />
          <stop offset="100%" stopColor="#E8D4B4" />
        </linearGradient>
      </defs>

      {/* Morning Sky (outer full-page backdrop handles the seamless sky gradient in fullPage mode) */}
      {!fullPage && <rect width="680" height="210" fill={`url(#sky-${uid})`} />}

      {/* Warm Sunlight Halo */}
      <circle cx="578" cy={fullPage ? "12" : "48"} r="68" fill={`url(#sun-${uid})`} opacity="0.8" />
      <circle cx="578" cy={fullPage ? "12" : "48"} r="24" fill="#FEF3C7" stroke="#FFFFFF" strokeWidth="3" />

      {/* Puffy 3D Clouds */}
      {[
        { x: 110, y: fullPage ? 6 : 42, s: 1 },
        { x: 350, y: fullPage ? -4 : 34, s: 0.82 },
        ...(fullPage
          ? [
              { x: -120, y: 24, s: 0.9 },
              { x: 800, y: 18, s: 0.92 },
            ]
          : []),
      ].map((c, idx) => (
        <g key={idx} transform={`translate(${c.x},${c.y}) scale(${c.s})`}>
          <ellipse cx="0" cy="10" rx="46" ry="12" fill="rgba(162,199,232,0.35)" />
          <circle cx="-24" cy="4" r="16" fill="#FFFFFF" />
          <circle cx="0" cy="-4" r="22" fill="#FFFFFF" />
          <circle cx="24" cy="5" r="15" fill="#FFFFFF" />
          <rect x="-26" y="4" width="52" height="14" rx="7" fill="#FFFFFF" />
        </g>
      ))}

      {/* Far Rolling Hill */}
      {fullPage && <rect x="-1200" y="106" width="3080" height="400" fill={`url(#h1-${uid})`} />}
      <path d="M-20 128 Q140 76 340 116 T700 100 L700 210 L-20 210 Z" fill={`url(#h1-${uid})`} />

      {/* Cozy White Wooden Picket Fence */}
      <g>
        <rect x={fullPage ? "-1200" : "0"} y="108" width={fullPage ? "3080" : "680"} height="5" fill="#F1F5F9" />
        <rect x={fullPage ? "-1200" : "0"} y="122" width={fullPage ? "3080" : "680"} height="5" fill="#E2E8F0" />
        {Array.from({ length: fullPage ? 96 : 24 }).map((_, i) => (
          <g key={i} transform={`translate(${(fullPage ? i - 36 : i) * 30 + 6}, 95)`}>
            <path d="M0 7 Q5.5 0 11 7 L11 36 L0 36 Z" fill="#FFFFFF" stroke="#DCE5EE" strokeWidth="1.2" />
            <rect x="2" y="8" width="2.5" height="24" rx="1" fill="#F8FAFC" />
          </g>
        ))}
      </g>

      {/* Mid Rolling Garden Meadow */}
      {fullPage && <rect x="-1200" y="128" width="3080" height="400" fill={`url(#h2-${uid})`} />}
      <path d="M-10 132 Q190 106 390 136 T690 126 L690 210 L-10 210 Z" fill={`url(#h2-${uid})`} />
      {fullPage && <rect x="-1200" y="156" width="3080" height="450" fill="#4FA656" />}
      <path d="M-10 156 Q240 132 450 162 T690 148 L690 210 L-10 210 Z" fill="#4FA656" />

      {/* Soft Curved Garden Path with 3D Stepping Stones */}
      <path d="M292 210 Q320 176 348 158 Q372 142 356 126 L388 126 Q408 144 388 164 Q366 184 352 210 Z" fill={`url(#path-${uid})`} opacity="0.55" />
      {[
        [366, 146, 18, 6],
        [356, 166, 22, 7.5],
        [334, 188, 26, 8.5],
      ].map(([cx, cy, rx, ry], i) => (
        <g key={i}>
          <ellipse cx={cx} cy={cy + 3} rx={rx} ry={ry} fill="#BCA687" />
          <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#FFFDF7" stroke="#E8DAC4" strokeWidth="1.2" />
        </g>
      ))}

      {/* Cute 3D Garden Pond & Lily Pad */}
      <g transform="translate(500, 144)">
        <ellipse cx="48" cy="24" rx="68" ry="20" fill="#3D8A46" />
        <ellipse cx="48" cy="24" rx="62" ry="17" fill={`url(#pond-${uid})`} stroke="#DDF0FC" strokeWidth="3" />
        <ellipse cx="28" cy="20" rx="18" ry="4" fill="rgba(255,255,255,0.45)" />
        {/* Lily pad */}
        <path d="M74 26 L88 21 A14 7 0 1 0 90 28 Z" fill="#4ADE80" stroke="#16A34A" strokeWidth="1" />
        <circle cx="80" cy="22" r="5" fill="#FBCFE8" />
      </g>

      {/* Lush 3D Rounded Shrubs */}
      {[
        [24, 134, 24],
        [52, 138, 19],
        [636, 128, 26],
        [664, 136, 20],
      ].map(([cx, cy, r], i) => (
        <g key={i}>
          <circle cx={cx} cy={cy + 5} r={r} fill="#2E7D32" />
          <circle cx={cx} cy={cy} r={r} fill="#55B559" />
          <circle cx={cx - r * 0.3} cy={cy - r * 0.3} r={r * 0.42} fill="#8BE08E" opacity="0.7" />
        </g>
      ))}

      {/* Tiny 3D Cute Ladybug on Meadow */}
      <g transform="translate(226, 186)">
        <ellipse cx="0" cy="5" rx="7" ry="3" fill="rgba(15,23,42,0.22)" />
        <ellipse cx="0" cy="0" rx="7.5" ry="5.5" fill="#E05A52" />
        <circle cx="6.5" cy="0" r="3" fill="#1E293B" />
        <circle cx="-2" cy="-1.5" r="1.3" fill="#1E293B" />
        <circle cx="2" cy="1.5" r="1.2" fill="#1E293B" />
        <ellipse cx="-2" cy="-2.5" rx="2.5" ry="1.1" fill="rgba(255,255,255,0.5)" />
      </g>

      {/* Blooming 3D Multi-Layered Potted Flowers Growing with Progress */}
      {[
        { x: 66, y: 102, s: 0.72 },
        { x: 146, y: 112, s: 0.78 },
        { x: 224, y: 98, s: 0.76 },
        { x: 394, y: 106, s: 0.72 },
        { x: 454, y: 112, s: 0.68 },
        { x: 582, y: 96, s: 0.74 },
      ]
        .slice(0, blooms)
        .map((spot, i) => (
          <g key={i} transform={`translate(${spot.x}, ${spot.y}) scale(${spot.s})`}>
            <FlowerVisual type={types[i % types.length]} potted className="w-16 h-20" />
          </g>
        ))}

      {/* Unplanted glowing clay seed mounds for remaining slots */}
      {[
        { x: 96, y: 174 },
        { x: 174, y: 180 },
        { x: 256, y: 170 },
        { x: 422, y: 174 },
        { x: 486, y: 182 },
        { x: 616, y: 170 },
      ]
        .slice(blooms)
        .map((m, i) => (
          <g key={`m-${i}`} transform={`translate(${m.x}, ${m.y})`}>
            <ellipse cx="0" cy="4" rx="16" ry="6" fill="#795548" />
            <ellipse cx="0" cy="0" rx="13" ry="4.5" fill="#A1887F" />
            <path d="M0 -1 Q-6 -10 -10 -6 Q-6 -1 0 -1 Z" fill="#86EFAC" />
            <path d="M0 -1 Q6 -11 10 -7 Q6 -1 0 -1 Z" fill="#4ADE80" />
          </g>
        ))}
    </svg>
  );
}

function ClaySvgPlaceholder({ name, gardenCount = 3, className = "" }) {
  const uid = useId().replace(/:/g, "");

  if (name === "basket-red.webp") return <ClayBasketSvg color="#DF6B63" dark="#B44740" light="#F8B4AE" className={className} />;
  if (name === "basket-blue.webp") return <ClayBasketSvg color="#5A91CC" dark="#3A6A9E" light="#9FC5EB" className={className} />;
  if (name === "butterfly.webp") return <ButterflySvg className={className} />;
  if (name === "medal.webp") return <MedalSvg color="#4F84BF" className={className} />;
  if (name === "garden-banner.webp") return <RichGardenDioramaSvg gardenCount={gardenCount} className={className} />;

  if (name === "owl.webp" || name === "owl-happy.webp") {
    const happy = name === "owl-happy.webp";
    return (
      <svg viewBox="0 0 128 128" className={className} aria-hidden="true">
        <defs>
          <radialGradient id={`ow-${uid}`} cx="34%" cy="26%" r="72%">
            <stop offset="0%" stopColor="#DEBAA0" />
            <stop offset="56%" stopColor="#A97B5D" />
            <stop offset="100%" stopColor="#724E37" />
          </radialGradient>
          <radialGradient id={`ob-${uid}`} cx="40%" cy="28%" r="70%">
            <stop offset="0%" stopColor="#FFFBF6" />
            <stop offset="100%" stopColor="#EAD7C5" />
          </radialGradient>
        </defs>
        <ellipse cx="64" cy="116" rx="36" ry="7.5" fill="rgba(30,41,59,0.18)" />
        {/* Rounded 3D clay wings */}
        <ellipse
          cx="22"
          cy={happy ? "54" : "68"}
          rx="15"
          ry="25"
          fill="#7D543B"
          transform={`rotate(${happy ? -40 : 18} 22 ${happy ? 54 : 68})`}
        />
        <ellipse
          cx="106"
          cy={happy ? "54" : "68"}
          rx="15"
          ry="25"
          fill="#7D543B"
          transform={`rotate(${happy ? 40 : -18} 106 ${happy ? 54 : 68})`}
        />
        {/* Ear tufts */}
        <path d="M35 34 Q31 12 52 27 Z" fill="#82583F" />
        <path d="M93 34 Q97 12 76 27 Z" fill="#82583F" />
        {/* Plump 3D body */}
        <ellipse cx="64" cy="68" rx="40" ry="42" fill={`url(#ow-${uid})`} />
        <ellipse cx="44" cy="36" rx="14" ry="7" fill="rgba(255,255,255,0.22)" transform="rotate(-18 44 36)" />
        {/* Sculpted belly */}
        <ellipse cx="64" cy="82" rx="27" ry="24" fill={`url(#ob-${uid})`} />
        {/* Soft scalloped clay belly feathers */}
        {[
          [50, 79], [64, 79], [78, 79],
          [56, 90], [72, 90],
        ].map(([x, y], i) => (
          <path key={i} d={`M${x - 6} ${y} Q${x} ${y + 5} ${x + 6} ${y}`} stroke="#CDB096" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        ))}
        {/* Glossy rosy clay cheeks */}
        <ellipse cx="36" cy="63" rx="7" ry="4" fill="#F9A8A8" opacity="0.55" />
        <ellipse cx="92" cy="63" rx="7" ry="4" fill="#F9A8A8" opacity="0.55" />
        {/* 3D glossy eye sockets */}
        <circle cx="47" cy="51" r="15" fill="#FFFFFF" stroke="#E7D8CB" strokeWidth="1.5" />
        <circle cx="81" cy="51" r="15" fill="#FFFFFF" stroke="#E7D8CB" strokeWidth="1.5" />
        {happy ? (
          <>
            <path d="M39 52 Q47 41 55 52" stroke="#1E293B" strokeWidth="4.2" fill="none" strokeLinecap="round" />
            <path d="M73 52 Q81 41 89 52" stroke="#1E293B" strokeWidth="4.2" fill="none" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="48" cy="52" r="7.5" fill="#1E293B" />
            <circle cx="80" cy="52" r="7.5" fill="#1E293B" />
            <circle cx="51" cy="48.5" r="2.8" fill="#FFFFFF" />
            <circle cx="83" cy="48.5" r="2.8" fill="#FFFFFF" />
            <circle cx="46" cy="55" r="1.2" fill="#FFFFFF" opacity="0.7" />
            <circle cx="78" cy="55" r="1.2" fill="#FFFFFF" opacity="0.7" />
          </>
        )}
        {/* Sculpted 3D Beak */}
        <path d="M56 59 Q64 71 72 59 Q64 53 56 59 Z" fill="#F59E0B" />
        <ellipse cx="62" cy="58" rx="4" ry="1.8" fill="#FEF08A" opacity="0.65" />
        {/* 3D Rounded Feet */}
        <ellipse cx="49" cy="109" rx="10" ry="5.5" fill="#F59E0B" />
        <ellipse cx="79" cy="109" rx="10" ry="5.5" fill="#F59E0B" />
      </svg>
    );
  }

  if (name === "apple.webp") {
    return (
      <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
        <defs>
          <radialGradient id={`ap-${uid}`} cx="32%" cy="26%" r="74%">
            <stop offset="0%" stopColor="#FFC1BC" />
            <stop offset="28%" stopColor="#E65D53" />
            <stop offset="82%" stopColor="#B8322A" />
            <stop offset="100%" stopColor="#8C2019" />
          </radialGradient>
        </defs>
        <ellipse cx="50" cy="91" rx="28" ry="6" fill="rgba(30,41,59,0.18)" />
        <path d="M50 28 Q50 11 58 9" stroke="#6B4226" strokeWidth="5.5" fill="none" strokeLinecap="round" />
        <ellipse cx="65" cy="18" rx="14" ry="7" fill="#22C55E" transform="rotate(-24 65 18)" />
        <ellipse cx="63" cy="16" rx="9" ry="3.2" fill="#86EFAC" transform="rotate(-24 63 16)" />
        <path d="M50 28 C26 17 12 40 18 65 C22 84 36 92 50 85 C64 92 78 84 82 65 C88 40 74 17 50 28 Z" fill={`url(#ap-${uid})`} />
        <ellipse cx="34" cy="42" rx="7.5" ry="14" fill="rgba(255,255,255,0.42)" transform="rotate(18 34 42)" />
        <circle cx="40" cy="60" r="3" fill="rgba(255,255,255,0.22)" />
      </svg>
    );
  }

  if (name === "banana.webp") {
    return (
      <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
        <defs>
          <linearGradient id={`bn-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFFBEB" />
            <stop offset="30%" stopColor="#FDE047" />
            <stop offset="78%" stopColor="#EAB308" />
            <stop offset="100%" stopColor="#A16207" />
          </linearGradient>
        </defs>
        <ellipse cx="52" cy="90" rx="32" ry="6" fill="rgba(30,41,59,0.16)" />
        <path d="M25 18 C12 50 34 89 80 79 C87 77 88 68 79 65 C48 66 36 44 39 19 Z" fill={`url(#bn-${uid})`} />
        <path d="M29 22 C21 48 39 76 74 71" stroke="rgba(255,255,255,0.52)" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M26 18 L39 19 L34 10 Z" fill="#78350F" />
        <circle cx="81" cy="72" r="4.2" fill="#78350F" />
      </svg>
    );
  }

  if (name === "mango.webp") {
    return (
      <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
        <defs>
          <radialGradient id={`mg-${uid}`} cx="32%" cy="24%" r="76%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="44%" stopColor="#FB923C" />
            <stop offset="100%" stopColor="#C2410C" />
          </radialGradient>
        </defs>
        <ellipse cx="50" cy="91" rx="28" ry="6" fill="rgba(30,41,59,0.18)" />
        <ellipse cx="55" cy="18" rx="15" ry="6.5" fill="#16A34A" transform="rotate(-18 55 18)" />
        <ellipse cx="53" cy="16.5" rx="9" ry="2.8" fill="#86EFAC" transform="rotate(-18 53 16.5)" />
        <path d="M48 21 C23 21 16 52 27 73 C37 91 67 88 77 64 C86 43 75 21 48 21 Z" fill={`url(#mg-${uid})`} />
        <ellipse cx="38" cy="40" rx="8" ry="14" fill="rgba(255,255,255,0.42)" transform="rotate(14 38 40)" />
      </svg>
    );
  }

  if (name === "orange.webp") {
    return (
      <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
        <defs>
          <radialGradient id={`or-${uid}`} cx="32%" cy="26%" r="74%">
            <stop offset="0%" stopColor="#FFEDD5" />
            <stop offset="32%" stopColor="#FB923C" />
            <stop offset="84%" stopColor="#EA580C" />
            <stop offset="100%" stopColor="#9A3412" />
          </radialGradient>
        </defs>
        <ellipse cx="50" cy="90" rx="28" ry="6" fill="rgba(30,41,59,0.18)" />
        <circle cx="50" cy="52" r="35" fill={`url(#or-${uid})`} />
        <ellipse cx="37" cy="34" rx="11" ry="6.5" fill="rgba(255,255,255,0.42)" transform="rotate(-24 37 34)" />
        <circle cx="50" cy="19" r="5" fill="#15803D" />
      </svg>
    );
  }

  if (name === "grapes.webp") {
    return (
      <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
        <defs>
          <radialGradient id={`gr-${uid}`} cx="30%" cy="26%" r="70%">
            <stop offset="0%" stopColor="#F3E8FF" />
            <stop offset="35%" stopColor="#A855F7" />
            <stop offset="100%" stopColor="#581C87" />
          </radialGradient>
        </defs>
        <ellipse cx="50" cy="92" rx="24" ry="5" fill="rgba(30,41,59,0.16)" />
        <path d="M50 22 Q50 10 58 10" stroke="#6B4226" strokeWidth="5" fill="none" strokeLinecap="round" />
        <ellipse cx="38" cy="18" rx="13" ry="6.5" fill="#22C55E" transform="rotate(20 38 18)" />
        {[[34,36],[50,36],[66,36],[40,52],[58,52],[42,68],[56,68],[49,81]].map(([cx, cy], i) => (
          <g key={i}>
            <circle cx={cx} cy={cy} r="11.5" fill={`url(#gr-${uid})`} />
            <circle cx={cx - 3.5} cy={cy - 4} r="3" fill="rgba(255,255,255,0.45)" />
          </g>
        ))}
      </svg>
    );
  }

  if (name === "strawberry.webp") {
    return (
      <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
        <defs>
          <radialGradient id={`st-${uid}`} cx="32%" cy="26%" r="74%">
            <stop offset="0%" stopColor="#FFE4E6" />
            <stop offset="30%" stopColor="#F43F5E" />
            <stop offset="86%" stopColor="#BE123C" />
            <stop offset="100%" stopColor="#881337" />
          </radialGradient>
        </defs>
        <ellipse cx="50" cy="92" rx="24" ry="5" fill="rgba(30,41,59,0.16)" />
        <path d="M21 30 C15 57 33 88 50 90 C67 88 85 57 79 30 C68 17 32 17 21 30 Z" fill={`url(#st-${uid})`} />
        <path d="M31 24 L50 13 L69 24 L58 30 L50 22 L42 30 Z" fill="#16A34A" />
        <ellipse cx="36" cy="40" rx="5.5" ry="9" fill="rgba(255,255,255,0.34)" transform="rotate(16 36 40)" />
        {[[36,44],[52,40],[64,46],[42,58],[58,60],[50,72]].map(([cx,cy],i)=>(
          <ellipse key={i} cx={cx} cy={cy} rx="2.4" ry="3.8" fill="#FEF08A" />
        ))}
      </svg>
    );
  }

  if (name === "ball-red.webp" || name === "ball-blue.webp") {
    const isBlue = name.includes("blue");
    return (
      <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
        <defs>
          <radialGradient id={`bl-${uid}`} cx="30%" cy="24%" r="76%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="22%" stopColor={isBlue ? "#9FC5EB" : "#F8A59E"} />
            <stop offset="68%" stopColor={isBlue ? "#4F84BF" : "#E05A52"} />
            <stop offset="100%" stopColor={isBlue ? "#2C5280" : "#9E2A22"} />
          </radialGradient>
        </defs>
        <ellipse cx="50" cy="90" rx="29" ry="6" fill="rgba(30,41,59,0.2)" />
        <circle cx="50" cy="50" r="36" fill={`url(#bl-${uid})`} />
        <ellipse cx="36" cy="32" rx="12" ry="6.5" fill="rgba(255,255,255,0.58)" transform="rotate(-28 36 32)" />
        <circle cx="48" cy="24" r="3" fill="rgba(255,255,255,0.48)" />
      </svg>
    );
  }

  if (name === "block-red.webp" || name === "block-blue.webp") {
    const isBlue = name.includes("blue");
    return (
      <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
        <ellipse cx="50" cy="90" rx="33" ry="6.5" fill="rgba(30,41,59,0.18)" />
        <polygon points="50,14 86,31 50,48 14,31" fill={isBlue ? "#B7D5F2" : "#FBC4BF"} stroke="rgba(255,255,255,0.65)" strokeWidth="1.5" strokeLinejoin="round" />
        <polygon points="14,31 50,48 50,87 14,69" fill={isBlue ? "#5A91CC" : "#E05A52"} stroke="rgba(255,255,255,0.3)" strokeWidth="1" strokeLinejoin="round" />
        <polygon points="86,31 50,48 50,87 86,69" fill={isBlue ? "#366191" : "#AA332B"} stroke="rgba(15,23,42,0.1)" strokeWidth="1" strokeLinejoin="round" />
        <polygon points="50,21 75,32 50,42 25,32" fill="rgba(255,255,255,0.34)" />
      </svg>
    );
  }

  if (name === "watering-can.webp") {
    return (
      <svg viewBox="0 0 110 96" className={className} aria-hidden="true">
        <defs>
          <linearGradient id={`wc-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#B8D7F4" />
            <stop offset="52%" stopColor="#5D94CE" />
            <stop offset="100%" stopColor="#3B6899" />
          </linearGradient>
        </defs>
        <ellipse cx="52" cy="86" rx="32" ry="6" fill="rgba(30,41,59,0.16)" />
        <path d="M22 48 Q4 26 24 19 Q46 16 45 34" stroke="#4F84BF" strokeWidth="8" fill="none" strokeLinecap="round" />
        <path d="M68 52 L92 29 L99 36 L70 63 Z" fill={`url(#wc-${uid})`} />
        <ellipse cx="96" cy="32" rx="7" ry="11" fill="#A6CBEE" stroke="#FFFFFF" strokeWidth="1.5" transform="rotate(-40 96 32)" />
        <rect x="26" y="34" width="46" height="44" rx="14" fill={`url(#wc-${uid})`} stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" />
        <ellipse cx="49" cy="36" rx="18" ry="4" fill="#3B6899" />
        <ellipse cx="40" cy="52" rx="6" ry="13" fill="rgba(255,255,255,0.36)" />
      </svg>
    );
  }

  if (name === "continue-colour.webp") {
    return (
      <svg viewBox="0 0 180 124" className={className} aria-hidden="true">
        <rect width="180" height="124" rx="18" fill="#F2F7FC" />
        <ellipse cx="90" cy="108" rx="78" ry="12" fill="rgba(79,132,191,0.1)" />
        {/* 3D Red Bowl */}
        <g transform="translate(46, 72)">
          <ellipse cx="0" cy="16" rx="28" ry="9" fill="rgba(30,41,59,0.15)" />
          <path d="M-28 0 Q0 28 28 0 Z" fill="#DF6B63" />
          <ellipse cx="0" cy="0" rx="28" ry="9" fill="#B44740" stroke="#F8B4AE" strokeWidth="2.5" />
          <circle cx="-8" cy="-4" r="9" fill="#F87171" />
          <circle cx="8" cy="-6" r="8" fill="#EF4444" />
          <circle cx="-11" cy="-7" r="2.8" fill="rgba(255,255,255,0.55)" />
        </g>
        {/* 3D Blue Bowl */}
        <g transform="translate(134, 72)">
          <ellipse cx="0" cy="16" rx="28" ry="9" fill="rgba(30,41,59,0.15)" />
          <path d="M-28 0 Q0 28 28 0 Z" fill="#5A91CC" />
          <ellipse cx="0" cy="0" rx="28" ry="9" fill="#3A6A9E" stroke="#9FC5EB" strokeWidth="2.5" />
          <circle cx="-6" cy="-5" r="9" fill="#81B4E5" />
          <circle cx="9" cy="-3" r="8" fill="#4F84BF" />
          <circle cx="-9" cy="-8" r="2.8" fill="rgba(255,255,255,0.55)" />
        </g>
        {/* 3D Sunny Yellow Center Bowl */}
        <g transform="translate(90, 40)">
          <ellipse cx="0" cy="16" rx="26" ry="8" fill="rgba(30,41,59,0.12)" />
          <path d="M-26 0 Q0 26 26 0 Z" fill="#FACC15" />
          <ellipse cx="0" cy="0" rx="26" ry="8" fill="#D97706" stroke="#FEF08A" strokeWidth="2.5" />
          <circle cx="0" cy="-6" r="10" fill="#FDE047" />
          <circle cx="-3" cy="-9" r="3" fill="rgba(255,255,255,0.62)" />
        </g>
      </svg>
    );
  }

  /* Perfectly proportioned 16:9 3D cards (zero clipping!) */
  if (name === "card-sorting.webp") {
    return (
      <svg viewBox="0 0 320 180" className={className} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <rect width="320" height="180" rx="20" fill="#F2F7FC" />
        <ellipse cx="160" cy="150" rx="134" ry="14" fill="rgba(79,132,191,0.12)" />
        {[
          { x: 24, c: "#6CA0D6", side: "#4874A6", top: "#A7C9EC", f: "#E05A52", fh: "#FFC1BC" },
          { x: 96, c: "#F2C14E", side: "#C89624", top: "#FCE199", f: "#FACC15", fh: "#FFFBEB" },
          { x: 168, c: "#63B983", side: "#3E8B5B", top: "#A7E2BE", f: "#FB923C", fh: "#FFEDD5" },
          { x: 240, c: "#B58CE0", side: "#845CB2", top: "#DEC7F5", f: "#A855F7", fh: "#F3E8FF" },
        ].map((b, i) => (
          <g key={i}>
            {/* 3D Floating Glossy Fruit */}
            <circle cx={b.x + 28} cy="56" r="22" fill={b.f} />
            <ellipse cx={b.x + 20} cy="47" rx="8" ry="5" fill={b.fh} opacity="0.7" transform={`rotate(-28 ${b.x + 20} 47)`} />
            <path d={`M${b.x + 28} 34 Q${b.x + 31} 24 ${b.x + 37} 23`} stroke="#6B4226" strokeWidth="3.5" fill="none" strokeLinecap="round" />
            {/* 3D Open Toy Crate */}
            <polygon points={`${b.x},92 ${b.x + 56},92 ${b.x + 62},82 ${b.x + 6},82`} fill={b.top} />
            <rect x={b.x} y="92" width="56" height="54" rx="10" fill={b.c} />
            <polygon points={`${b.x + 56},96 ${b.x + 62},82 ${b.x + 62},134 ${b.x + 56},144`} fill={b.side} />
            <rect x={b.x + 12} y="106" width="32" height="10" rx="5" fill="rgba(255,255,255,0.5)" />
          </g>
        ))}
      </svg>
    );
  }

  if (name === "card-numbers.webp") {
    return (
      <svg viewBox="0 0 320 180" className={className} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <rect width="320" height="180" rx="20" fill="#FAF6F2" />
        <ellipse cx="160" cy="154" rx="116" ry="13" fill="rgba(30,41,59,0.1)" />
        {/* 3D Block 1 (top) */}
        <g transform="translate(120, 18)">
          <polygon points="8,8 68,8 80,0 20,0" fill="#B6E6BE" />
          <polygon points="68,8 80,0 80,58 68,66" fill="#4E9F62" />
          <rect x="8" y="8" width="60" height="58" rx="12" fill="#77C986" stroke="rgba(255,255,255,0.65)" strokeWidth="2" />
          <text x="38" y="49" textAnchor="middle" fontSize="34" fontWeight="900" fill="#FFFFFF">1</text>
        </g>
        {/* 3D Block 2 (left) */}
        <g transform="translate(66, 84)">
          <polygon points="8,8 70,8 82,0 20,0" fill="#FBD0E2" />
          <polygon points="70,8 82,0 82,58 70,66" fill="#CC6E95" />
          <rect x="8" y="8" width="62" height="58" rx="12" fill="#EC96BA" stroke="rgba(255,255,255,0.65)" strokeWidth="2" />
          <text x="39" y="49" textAnchor="middle" fontSize="35" fontWeight="900" fill="#FFFFFF">2</text>
        </g>
        {/* 3D Block 3 (right) */}
        <g transform="translate(172, 84)">
          <polygon points="8,8 70,8 82,0 20,0" fill="#C4DCF5" />
          <polygon points="70,8 82,0 82,58 70,66" fill="#3D6FA6" />
          <rect x="8" y="8" width="62" height="58" rx="12" fill="#6DA1D6" stroke="rgba(255,255,255,0.65)" strokeWidth="2" />
          <text x="39" y="49" textAnchor="middle" fontSize="35" fontWeight="900" fill="#FFFFFF">3</text>
        </g>
      </svg>
    );
  }

  /* NEW 3rd Card Illustration: Data & Graphs (3D Bars + Apple & Mango) */
  if (name === "card-data.webp") {
    return (
      <svg viewBox="0 0 320 180" className={className} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <rect width="320" height="180" rx="20" fill="#F4F8F2" />
        <ellipse cx="160" cy="154" rx="124" ry="12" fill="rgba(30,41,59,0.1)" />
        {/* Wooden 3D Base Tray */}
        <polygon points="34,142 286,142 296,134 46,134" fill="#E8D2B7" />
        <rect x="34" y="142" width="252" height="12" rx="6" fill="#C9A882" />
        {/* 3D Bar Columns */}
        {[
          { x: 64, h: 48, front: "#E47E76", top: "#F9B8B2", side: "#B9524B" },
          { x: 118, h: 74, front: "#F2C14E", top: "#FCE199", side: "#C89624" },
          { x: 172, h: 102, front: "#6DA1D6", top: "#C4DCF5", side: "#3D6FA6" },
          { x: 226, h: 64, front: "#74C490", top: "#BCEAD0", side: "#468F61" },
        ].map((bar, idx) => {
          const y = 136 - bar.h;
          return (
            <g key={idx}>
              <polygon points={`${bar.x},${y} ${bar.x + 34},${y} ${bar.x + 44},${y - 8} ${bar.x + 10},${y - 8}`} fill={bar.top} />
              <polygon points={`${bar.x + 34},${y} ${bar.x + 44},${y - 8} ${bar.x + 44},${128} ${bar.x + 34},${136}`} fill={bar.side} />
              <rect x={bar.x} y={y} width="34" height={bar.h} rx="6" fill={bar.front} stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
              <rect x={bar.x + 6} y={y + 6} width="7" height={Math.max(8, bar.h - 14)} rx="3.5" fill="rgba(255,255,255,0.28)" />
            </g>
          );
        })}
        {/* Cute floating star */}
        <path d="M98 44 L102 53 L112 54 L104 60 L106 70 L98 64 L90 70 L92 60 L84 54 L94 53 Z" fill="#FACC15" stroke="#FFFBEB" strokeWidth="1.5" />
      </svg>
    );
  }

  // Fallback for celebration/decorative icons
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <circle cx="50" cy="50" r="36" fill="#F2F7FC" stroke="#B3D2EF" strokeWidth="4" />
      <path d="M50 24 L58 41 L76 43 L62 55 L66 73 L50 64 L34 73 L38 55 L24 43 L42 41 Z" fill="#4F84BF" />
    </svg>
  );
}

/* Interactive 3D Clay Owl Mascot (articulated wings, head-tilt, blinking, eye-tracking, talking beak, dance!) */
function Owl3DMascot({
  happy = false,
  waving = false,
  dancing = false,
  speaking = false,
  reducedMotion = false,
  className = "",
}) {
  const uid = useId().replace(/:/g, "");
  const [hovered, setHovered] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, ex: 0, ey: 0 });
  const isWaving = waving || hovered;
  const isExcited = happy || dancing;

  const handleMove = (e) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    setTilt({
      rx: Math.max(-16, Math.min(16, -ny * 15)),
      ry: Math.max(-20, Math.min(20, nx * 18)),
      ex: Math.max(-2.6, Math.min(2.6, nx * 2.6)),
      ey: Math.max(-2.2, Math.min(2.2, ny * 2.2)),
    });
  };

  const handleLeave = () => {
    setHovered(false);
    setTilt({ rx: 0, ry: 0, ex: 0, ey: 0 });
  };

  const bodyAnim = reducedMotion
    ? ""
    : dancing
    ? "sl-owl-dance"
    : isWaving
    ? "sl-owl-hop"
    : "sl-owl-breathe";

  return (
    <div
      className={`relative w-full h-full flex items-center justify-center ${className}`}
      style={{ perspective: "420px" }}
      onPointerEnter={() => setHovered(true)}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
    >
      <div
        className={`w-full h-full transition-transform duration-200 ease-out ${bodyAnim}`}
        style={{
          transformStyle: "preserve-3d",
          transform: reducedMotion
            ? undefined
            : `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        }}
      >
        <svg viewBox="0 0 128 128" className="w-full h-full overflow-visible drop-shadow-[0_6px_10px_rgba(79,102,130,0.22)]" aria-hidden="true">
          <defs>
            <radialGradient id={`o3-body-${uid}`} cx="34%" cy="24%" r="76%">
              <stop offset="0%" stopColor="#DFBFA3" />
              <stop offset="48%" stopColor="#B88B68" />
              <stop offset="86%" stopColor="#8F6344" />
              <stop offset="100%" stopColor="#724C33" />
            </radialGradient>
            <radialGradient id={`o3-belly-${uid}`} cx="42%" cy="26%" r="72%">
              <stop offset="0%" stopColor="#FFFBF4" />
              <stop offset="65%" stopColor="#F2DFC5" />
              <stop offset="100%" stopColor="#DEC29E" />
            </radialGradient>
            <radialGradient id={`o3-wing-${uid}`} cx="32%" cy="24%" r="76%">
              <stop offset="0%" stopColor="#D6B292" />
              <stop offset="55%" stopColor="#A67A59" />
              <stop offset="100%" stopColor="#764F34" />
            </radialGradient>
            <radialGradient id={`o3-face-${uid}`} cx="46%" cy="32%" r="70%">
              <stop offset="0%" stopColor="#FFF6E8" />
              <stop offset="78%" stopColor="#EDD5B7" />
              <stop offset="100%" stopColor="#D7B790" />
            </radialGradient>
            <linearGradient id={`o3-glass-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#9CD0F8" />
              <stop offset="52%" stopColor="#5D9AD2" />
              <stop offset="100%" stopColor="#3B6EA5" />
            </linearGradient>
            <linearGradient id={`o3-beak-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FDE047" />
              <stop offset="58%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#C26D0E" />
            </linearGradient>
            <radialGradient id={`o3-foot-${uid}`} cx="40%" cy="28%" r="70%">
              <stop offset="0%" stopColor="#D99B58" />
              <stop offset="100%" stopColor="#9A6030" />
            </radialGradient>
            <radialGradient id={`o3-shd-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(30,41,59,0.28)" />
              <stop offset="100%" stopColor="rgba(30,41,59,0)" />
            </radialGradient>
          </defs>

          {/* Soft 3D Ground Contact Shadow */}
          <ellipse
            cx="64"
            cy="115"
            rx="34"
            ry="7.5"
            fill={`url(#o3-shd-${uid})`}
            className={!reducedMotion ? (dancing ? "sl-owl-shadow-hop" : "") : ""}
          />

          {/* Sculpted 3D Feet */}
          <g className={!reducedMotion && dancing ? "sl-owl-foot-l" : ""} style={{ transformOrigin: "48px 108px" }}>
            <ellipse cx="42" cy="110" rx="5.5" ry="4.5" fill={`url(#o3-foot-${uid})`} />
            <ellipse cx="49" cy="111.5" rx="5.8" ry="4.8" fill={`url(#o3-foot-${uid})`} />
            <ellipse cx="56" cy="110" rx="5" ry="4.2" fill={`url(#o3-foot-${uid})`} />
          </g>
          <g className={!reducedMotion && dancing ? "sl-owl-foot-r" : ""} style={{ transformOrigin: "80px 108px" }}>
            <ellipse cx="72" cy="110" rx="5" ry="4.2" fill={`url(#o3-foot-${uid})`} />
            <ellipse cx="79" cy="111.5" rx="5.8" ry="4.8" fill={`url(#o3-foot-${uid})`} />
            <ellipse cx="86" cy="110" rx="5.5" ry="4.5" fill={`url(#o3-foot-${uid})`} />
          </g>

          {/* Left Articulated 3D Wing */}
          <g
            style={{ transformOrigin: "30px 66px" }}
            className={
              reducedMotion
                ? ""
                : dancing
                ? "sl-owl-wing-flap-l"
                : "sl-owl-wing-idle-l"
            }
          >
            <path
              d="M32 60 C14 66 10 88 22 98 C30 101 36 86 35 66 Z"
              fill={`url(#o3-wing-${uid})`}
            />
            <path
              d="M20 71 C16 78 17 86 22 91"
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="2.4"
              strokeLinecap="round"
              fill="none"
            />
          </g>

          {/* Right Articulated 3D Wing (Waves hello warmly!) */}
          <g
            style={{ transformOrigin: "98px 66px" }}
            className={
              reducedMotion
                ? ""
                : dancing
                ? "sl-owl-wing-flap-r"
                : isWaving
                ? "sl-owl-wing-wave"
                : "sl-owl-wing-idle-r"
            }
          >
            <path
              d="M96 60 C114 66 118 88 106 98 C98 101 92 86 93 66 Z"
              fill={`url(#o3-wing-${uid})`}
            />
            <path
              d="M108 71 C112 78 111 86 106 91"
              stroke="rgba(255,255,255,0.26)"
              strokeWidth="2.4"
              strokeLinecap="round"
              fill="none"
            />
          </g>

          {/* Sculpted 3D Clay Torso & Head */}
          <ellipse cx="64" cy="76" rx="38" ry="36" fill={`url(#o3-body-${uid})`} />

          {/* Soft Cream Scalloped Belly */}
          <ellipse cx="64" cy="88" rx="25" ry="20" fill={`url(#o3-belly-${uid})`} />
          <path d="M50 82 Q55 86 60 82 Q64 86 68 82 Q73 86 78 82" stroke="rgba(162,126,90,0.28)" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <path d="M54 91 Q59 95 64 91 Q69 95 74 91" stroke="rgba(162,126,90,0.22)" strokeWidth="2" strokeLinecap="round" fill="none" />

          {/* Curiously Tilting Head Group */}
          <g
            style={{ transformOrigin: "64px 56px" }}
            className={!reducedMotion ? (dancing ? "" : "sl-owl-head-tilt") : ""}
          >
            {/* Cute Clay Ear Tufts */}
            <path d="M31 32 C24 14 39 16 48 27 Z" fill={`url(#o3-body-${uid})`} />
            <path d="M97 32 C104 14 89 16 80 27 Z" fill={`url(#o3-body-${uid})`} />

            {/* Rounded 3D Head Dome */}
            <ellipse cx="64" cy="48" rx="37" ry="29" fill={`url(#o3-body-${uid})`} />
            {/* Studio Specular Rim Highlight on Crown */}
            <ellipse cx="52" cy="27" rx="18" ry="7" fill="rgba(255,255,255,0.24)" transform="rotate(-10 52 27)" />

            {/* Soft Facial Heart Mask */}
            <ellipse cx="49" cy="48" rx="17" ry="15" fill={`url(#o3-face-${uid})`} />
            <ellipse cx="79" cy="48" rx="17" ry="15" fill={`url(#o3-face-${uid})`} />

            {/* Rosy Clay Cheek Blush */}
            <ellipse cx="36" cy="56" rx="5.5" ry="3.2" fill="#F4A5AE" opacity={isExcited || isWaving ? 0.65 : 0.34} />
            <ellipse cx="92" cy="56" rx="5.5" ry="3.2" fill="#F4A5AE" opacity={isExcited || isWaving ? 0.65 : 0.34} />

            {/* Alive Eyes (Blink / Track Cursor / Happy Arcs!) */}
            {isExcited ? (
              <g stroke="#2B1D14" strokeWidth="3.6" strokeLinecap="round" fill="none">
                <path d="M41 49 Q49 40 57 49" />
                <path d="M71 49 Q79 40 87 49" />
              </g>
            ) : (
              <g className={!reducedMotion ? "sl-owl-blink" : ""} style={{ transformOrigin: "64px 48px" }}>
                {/* Left Eye */}
                <circle cx="49" cy="48" r="9" fill="#FFFFFF" />
                <g transform={`translate(${tilt.ex}, ${tilt.ey})`}>
                  <circle cx="49" cy="48" r="5.6" fill="#231812" />
                  <circle cx="47" cy="45.8" r="2.2" fill="#FFFFFF" />
                  <circle cx="51.2" cy="50" r="1.1" fill="#FFFFFF" opacity="0.7" />
                </g>
                {/* Right Eye */}
                <circle cx="79" cy="48" r="9" fill="#FFFFFF" />
                <g transform={`translate(${tilt.ex}, ${tilt.ey})`}>
                  <circle cx="79" cy="48" r="5.6" fill="#231812" />
                  <circle cx="77" cy="45.8" r="2.2" fill="#FFFFFF" />
                  <circle cx="81.2" cy="50" r="1.1" fill="#FFFFFF" opacity="0.7" />
                </g>
              </g>
            )}

            {/* Pastel Sky-Blue 3D Round Spectacles + Lens Glints */}
            <g>
              <line x1="28" y1="45" x2="34" y2="46" stroke={`url(#o3-glass-${uid})`} strokeWidth="4.2" strokeLinecap="round" />
              <line x1="94" y1="46" x2="100" y2="45" stroke={`url(#o3-glass-${uid})`} strokeWidth="4.2" strokeLinecap="round" />
              <path d="M60 47 Q64 43 68 47" stroke={`url(#o3-glass-${uid})`} strokeWidth="4.2" strokeLinecap="round" fill="none" />
              <circle cx="49" cy="48" r="13.5" fill="rgba(210,234,255,0.16)" stroke={`url(#o3-glass-${uid})`} strokeWidth="4.5" />
              <circle cx="79" cy="48" r="13.5" fill="rgba(210,234,255,0.16)" stroke={`url(#o3-glass-${uid})`} strokeWidth="4.5" />
              <path d="M40 42 Q43 38 47 38" stroke="rgba(255,255,255,0.7)" strokeWidth="2.2" strokeLinecap="round" fill="none" />
              <path d="M70 42 Q73 38 77 38" stroke="rgba(255,255,255,0.7)" strokeWidth="2.2" strokeLinecap="round" fill="none" />
            </g>

            {/* Talking Sculpted 3D Beak */}
            <g transform="translate(64, 57)">
              <path
                d="M-6 2 L6 2 L0 10 Z"
                fill="#B45309"
                style={{ transformOrigin: "0px 2px" }}
                className={!reducedMotion && speaking ? "sl-owl-talk" : ""}
              />
              <path d="M-7 -1 Q0 -6 7 -1 Q3 5 0 7 Q-3 5 -7 -1 Z" fill={`url(#o3-beak-${uid})`} />
              <ellipse cx="-2" cy="-1.5" rx="2.2" ry="1.1" fill="rgba(255,255,255,0.55)" />
            </g>
          </g>

          {/* Twinkling Cheer Sparkles when waving or celebrating */}
          {!reducedMotion && (isWaving || dancing) && (
            <g className="sl-twinkle">
              <path d="M16 28 L18.5 34 L24 36 L18.5 38 L16 44 L13.5 38 L8 36 L13.5 34 Z" fill="#FACC15" />
              <path d="M112 22 L114 27 L119 29 L114 31 L112 36 L110 31 L105 29 L110 27 Z" fill="#60A5FA" />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}

const BUNDLED_3D_ASSETS = {
  "continue-colour.webp": `${import.meta.env.BASE_URL}images/grade-kg.jpg`,
  "card-sorting.webp": `${import.meta.env.BASE_URL}images/card-sorting.jpg`,
  "card-numbers.webp": `${import.meta.env.BASE_URL}images/card-numbers.jpg`,
  "card-data.webp": `${import.meta.env.BASE_URL}images/card-data.jpg`,
};

const GRADE_THUMBNAILS = {
  kg: `${import.meta.env.BASE_URL}images/grade-kg.jpg`,
  g1: `${import.meta.env.BASE_URL}images/grade-g1.jpg`,
  g2: `${import.meta.env.BASE_URL}images/grade-g2.jpg`,
  g3: `${import.meta.env.BASE_URL}images/grade-g3.jpg`,
  g4: `${import.meta.env.BASE_URL}images/grade-g4.jpg`,
  g5: `${import.meta.env.BASE_URL}images/grade-g5.jpg`,
};

function getLevelThumbnail(gradeId, levelIdx) {
  if (levelIdx === 0) return GRADE_THUMBNAILS[gradeId] || BUNDLED_3D_ASSETS["card-sorting.webp"];
  if (gradeId === "kg") {
    return levelIdx === 1
      ? BUNDLED_3D_ASSETS["card-sorting.webp"]
      : `${import.meta.env.BASE_URL}images/kg-size.jpg`;
  }
  if (gradeId === "g1" || gradeId === "g2") {
    return levelIdx === 1
      ? BUNDLED_3D_ASSETS["card-sorting.webp"]
      : BUNDLED_3D_ASSETS["card-data.webp"];
  }
  if (gradeId === "g3") {
    return levelIdx === 1
      ? GRADE_THUMBNAILS.g1
      : BUNDLED_3D_ASSETS["card-data.webp"];
  }
  return levelIdx === 1
    ? BUNDLED_3D_ASSETS["card-data.webp"]
    : BUNDLED_3D_ASSETS["card-numbers.webp"];
}

function SmartAsset({
  name,
  alt = "",
  className = "",
  gardenCount = 3,
  customArt = {},
  waving = false,
  dancing = false,
  speaking = false,
  reducedMotion = false,
}) {
  const [publicFailed, setPublicFailed] = useState(false);

  if (customArt && customArt[name]) {
    return <img src={customArt[name]} alt={alt} className={className} draggable={false} />;
  }
  if (name === "owl.webp" || name === "owl-happy.webp") {
    return (
      <Owl3DMascot
        happy={name === "owl-happy.webp"}
        waving={waving}
        dancing={dancing}
        speaking={speaking}
        reducedMotion={reducedMotion}
        className={className}
      />
    );
  }
  if (BUNDLED_3D_ASSETS[name]) {
    return <img src={BUNDLED_3D_ASSETS[name]} alt={alt} className={className} draggable={false} />;
  }
  if (!publicFailed) {
    return (
      <img
        src={`/assets/${name}`}
        alt={alt}
        className={className}
        draggable={false}
        onError={() => setPublicFailed(true)}
      />
    );
  }
  return <ClaySvgPlaceholder name={name} gardenCount={gardenCount} className={className} />;
}

function FruitOrToy({ item, customArt = {} }) {
  if (item.shape) {
    return <ClayPolygon shape={item.shape} color={item.color} className="w-full h-full" />;
  }
  return (
    <div className={`w-full h-full flex items-center justify-center ${item.sizeClass || ""}`}>
      <SmartAsset name={item.asset} alt={item.short || item.name || ""} className="w-full h-full object-contain" customArt={customArt} />
    </div>
  );
}

function GradeMiniPicture({ gradeId, className = "w-10 h-10" }) {
  const src = GRADE_THUMBNAILS[gradeId] || GRADE_THUMBNAILS.kg;
  return <img src={src} alt={gradeId.toUpperCase()} className={`${className} object-cover rounded-xl`} draggable={false} />;
}

function MatchBurst({ color = "#4F84BF", label = "+1", reducedMotion = false }) {
  if (reducedMotion) return null;
  return (
    <div className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center sl-match-pop">
      <span
        className="px-2.5 py-0.5 rounded-full text-white text-[0.74em] font-black shadow-md whitespace-nowrap"
        style={{ backgroundColor: color }}
      >
        {label}
      </span>
      <div className="flex gap-2 mt-0.5">
        <Star className="w-3.5 h-3.5 sl-match-burst" style={{ color, fill: color }} />
      </div>
    </div>
  );
}

/* Completely static card — zero cursor/touch tilt or push-back */
function ClayTiltCard({ onClick, className = "", children }) {
  return (
    <div
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`sl-card-clay ${className}`}
    >
      {children}
    </div>
  );
}

/* ============================================================================
 * 9. PHYSICS PARTICLE CELEBRATION & 3D GOLDEN TROPHY + STAR CROWN
 * ========================================================================== */
function PhysicsCelebrationCanvas({ theme = "petals", active = true, reducedMotion = false, burstNonce = 0 }) {
  const canvasRef = useRef(null);
  const extraBurstsRef = useRef([]);

  useEffect(() => {
    if (!burstNonce) return;
    const canvas = canvasRef.current;
    const w = canvas?.clientWidth || 400;
    const h = canvas?.clientHeight || 400;
    const colors = ["#FDE047", "#F472B6", "#6DA1D6", "#4ADE80", "#FDBA74", "#C4B5FD"];
    for (let i = 0; i < 24; i++) {
      const a = (Math.PI * 2 * i) / 24 + Math.random() * 0.2;
      const spd = 2.4 + Math.random() * 3.8;
      extraBurstsRef.current.push({
        x: w / 2,
        y: h * 0.42,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 1.5,
        life: 1,
        size: 5 + Math.random() * 6,
        color: colors[i % colors.length],
      });
    }
  }, [burstNonce]);

  useEffect(() => {
    if (!active || reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let time = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = canvas.clientWidth || 400;
      height = canvas.clientHeight || 400;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const palettes = {
      petals: ["#F472B6", "#FBCFE8", "#8BB4DE", "#FDE047", "#86EFAC"],
      rainbow: ["#74A8DD", "#A78BFA", "#F472B6", "#FBBF24", "#4ADE80"],
      bubbles: ["#A7C9EC", "#CBE3F7", "#E4F2FC", "#B2EBF2"],
      shapes: ["#6DA1D6", "#E6756D", "#FACC15", "#5EC486", "#B794E6"],
      lanterns: ["#FBBF24", "#F59E0B", "#FDE68A", "#FB923C"],
      fruits: ["#E6756D", "#FACC15", "#FB923C", "#B794E6", "#4ADE80"],
      balloons: ["#74A8DD", "#F48FB1", "#FDE047", "#69D092", "#CE93D8"],
      stars: ["#FACC15", "#FEF08A", "#8BB4DE", "#F9A8D4"],
      trophy: ["#FACC15", "#6DA1D6", "#F48FB1", "#69D092"],
    };
    const colors = palettes[theme] || palettes.petals;

    const count = theme === "balloons" || theme === "lanterns" ? 18 : 48;
    const particles = Array.from({ length: count }).map((_, i) => ({
      x: Math.random() * width,
      y: theme === "bubbles" || theme === "balloons" || theme === "lanterns" ? height + Math.random() * 180 : -Math.random() * 260,
      vy: theme === "bubbles" || theme === "balloons" || theme === "lanterns" ? -(0.65 + Math.random() * 1.0) : 0.9 + Math.random() * 1.6,
      vx: (Math.random() - 0.5) * 0.75,
      size: theme === "balloons" ? 18 + Math.random() * 9 : theme === "lanterns" ? 15 + Math.random() * 8 : 6 + Math.random() * 7.5,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.06,
      wobble: Math.random() * Math.PI * 2,
      kind: i % 3 === 0 ? "ribbon" : i % 3 === 1 ? "petal" : "spark",
      color: colors[i % colors.length],
    }));

    const draw = () => {
      time += 0.008;
      ctx.clearRect(0, 0, width, height);

      /* Rotating warm golden sunbeams behind celebration */
      ctx.save();
      ctx.translate(width / 2, height * 0.36);
      ctx.rotate(time * 0.45);
      for (let r = 0; r < 12; r++) {
        ctx.rotate((Math.PI * 2) / 12);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-24, Math.max(width, height) * 0.8);
        ctx.lineTo(24, Math.max(width, height) * 0.8);
        ctx.closePath();
        ctx.fillStyle = r % 2 === 0 ? "rgba(253,230,138,0.16)" : "rgba(186,216,245,0.12)";
        ctx.fill();
      }
      ctx.restore();

      if (theme === "rainbow") {
        ctx.save();
        ctx.globalAlpha = 0.28;
        ["#74A8DD", "#A78BFA", "#F48FB1", "#FDE047"].forEach((c, idx) => {
          ctx.beginPath();
          ctx.arc(width / 2, height * 0.94, Math.min(width, height) * (0.64 - idx * 0.065), Math.PI, 0);
          ctx.strokeStyle = c;
          ctx.lineWidth = 16;
          ctx.stroke();
        });
        ctx.restore();
      }

      /* Background celebration particles */
      particles.forEach((p) => {
        p.wobble += 0.032;
        p.x += p.vx + Math.sin(p.wobble) * 0.65;
        p.y += p.vy;
        p.angle += p.spin;

        const rise = theme === "bubbles" || theme === "balloons" || theme === "lanterns";
        if (rise && p.y < -45) {
          p.y = height + 36;
          p.x = Math.random() * width;
        } else if (!rise && p.y > height + 36) {
          p.y = -24;
          p.x = Math.random() * width;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(rise ? Math.sin(p.wobble) * 0.14 : p.angle);

        if (theme === "bubbles") {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.strokeStyle = "#6DA1D6";
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(-p.size * 0.3, -p.size * 0.3, p.size * 0.25, 0, Math.PI * 2);
          ctx.fillStyle = "#FFFFFF";
          ctx.fill();
        } else if (theme === "balloons") {
          ctx.strokeStyle = "#94A3B8";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, p.size);
          ctx.quadraticCurveTo(6, p.size + 14, -2, p.size + 28);
          ctx.stroke();
          ctx.fillStyle = p.color;
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 0.8, p.size, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.5)";
          ctx.beginPath();
          ctx.ellipse(-p.size * 0.28, -p.size * 0.36, p.size * 0.2, p.size * 0.3, -0.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (theme === "lanterns") {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = 0.78;
          ctx.beginPath();
          ctx.roundRect(-p.size * 0.65, -p.size * 0.85, p.size * 1.3, p.size * 1.7, 9);
          ctx.fill();
          ctx.fillStyle = "#FEF9C3";
          ctx.beginPath();
          ctx.arc(0, p.size * 0.08, p.size * 0.38, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === "spark" || theme === "stars" || theme === "trophy") {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = 0.88;
          ctx.beginPath();
          for (let s = 0; s < 5; s++) {
            const a = (s * 4 * Math.PI) / 5 - Math.PI / 2;
            const px = Math.cos(a) * p.size;
            const py = Math.sin(a) * p.size;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
        } else if (p.kind === "ribbon") {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = 0.82;
          ctx.scale(Math.cos(p.wobble * 1.8), 1);
          ctx.fillRect(-p.size, -p.size * 0.32, p.size * 2, p.size * 0.64);
        } else {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = 0.8;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.56, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      /* Extra interactive sparkle bursts (from High-Five / Cheer / Water taps!) */
      extraBurstsRef.current = extraBurstsRef.current.filter((b) => b.life > 0.02);
      extraBurstsRef.current.forEach((b) => {
        b.x += b.vx;
        b.y += b.vy;
        b.vy += 0.09;
        b.life -= 0.018;
        ctx.save();
        ctx.globalAlpha = Math.max(0, b.life);
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.size * b.life, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [theme, active, reducedMotion]);

  if (!active || reducedMotion) return null;
  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 w-full h-full z-0" aria-hidden="true" />;
}

/* Interactive 3D Sculpted Golden Trophy + Hovering Faceted Star (drag to spin!) */
function InteractiveStar3D({ reducedMotion = false, boostNonce = 0 }) {
  const canvasRef = useRef(null);
  const rotRef = useRef({ yaw: 0.35, pitch: -0.14, vyaw: 0.02, dragging: false, lastX: 0, lastY: 0 });

  useEffect(() => {
    if (boostNonce) rotRef.current.vyaw = 0.16;
  }, [boostNonce]);

  useEffect(() => {
    if (reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 180;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const rim = [];
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = i % 2 === 0 ? 34 : 15;
      rim.push([Math.cos(a) * r, Math.sin(a) * r - 28, 0]);
    }
    const front = [0, -28, 14];
    const back = [0, -28, -14];

    const faces = [];
    for (let i = 0; i < 10; i++) {
      const j = (i + 1) % 10;
      faces.push([front, rim[i], rim[j], i % 2 === 0 ? "#FEF08A" : "#F59E0B"]);
      faces.push([back, rim[j], rim[i], i % 2 === 0 ? "#EAB308" : "#D97706"]);
    }

    const project = ([x, y, z], yaw, pitch) => {
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      const x1 = x * cy + z * sy;
      const z1 = -x * sy + z * cy;
      const y2 = y * cp - z1 * sp;
      const z2 = y * sp + z1 * cp;
      const persp = 260 / (260 + z2);
      return [size / 2 + x1 * persp, size / 2 + y2 * persp, z2];
    };

    let rafId = 0;
    let t = 0;
    const render = () => {
      t += 0.035;
      const s = rotRef.current;
      if (!s.dragging) {
        s.yaw += s.vyaw;
        s.vyaw += (0.02 - s.vyaw) * 0.03;
      }

      ctx.clearRect(0, 0, size, size);

      /* Soft glowing golden halo behind star */
      const glow = ctx.createRadialGradient(size / 2, size / 2 - 22, 8, size / 2, size / 2 - 22, 62);
      glow.addColorStop(0, "rgba(253,224,71,0.48)");
      glow.addColorStop(1, "rgba(253,224,71,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2 - 22, 62, 0, Math.PI * 2);
      ctx.fill();

      /* Soft floor shadow */
      ctx.fillStyle = "rgba(79,132,191,0.18)";
      ctx.beginPath();
      ctx.ellipse(size / 2, size - 14, 42, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      /* Sculpted 3D Golden Cup Pedestal underneath star */
      const cupGrad = ctx.createLinearGradient(size / 2 - 30, 108, size / 2 + 30, 158);
      cupGrad.addColorStop(0, "#FEF08A");
      cupGrad.addColorStop(0.45, "#F59E0B");
      cupGrad.addColorStop(1, "#B45309");
      // Base plinth
      ctx.fillStyle = "#8C5427";
      ctx.beginPath();
      ctx.roundRect(size / 2 - 30, 146, 60, 16, 7);
      ctx.fill();
      ctx.fillStyle = "#B8753D";
      ctx.beginPath();
      ctx.roundRect(size / 2 - 24, 138, 48, 12, 6);
      ctx.fill();
      // Stem
      ctx.fillStyle = cupGrad;
      ctx.fillRect(size / 2 - 8, 120, 16, 20);
      // Cup Handles
      ctx.strokeStyle = "#F59E0B";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(size / 2 - 26, 110, 10, Math.PI * 0.45, Math.PI * 1.55);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(size / 2 + 26, 110, 10, Math.PI * 1.45, Math.PI * 0.55);
      ctx.stroke();
      // Cup Bowl
      ctx.fillStyle = cupGrad;
      ctx.beginPath();
      ctx.roundRect(size / 2 - 28, 96, 56, 30, [6, 6, 22, 22]);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.4)";
      ctx.beginPath();
      ctx.ellipse(size / 2 - 11, 108, 5, 10, 0.2, 0, Math.PI * 2);
      ctx.fill();

      /* Orbiting glossy 3D clay pearls */
      const pearls = [
        { ang: t, color: "#74A8DD" },
        { ang: t + Math.PI * 0.66, color: "#F48FB1" },
        { ang: t + Math.PI * 1.33, color: "#69D092" },
      ].map((p) => ({
        ...p,
        pos: project([Math.cos(p.ang) * 58, -28 + Math.sin(p.ang * 1.5) * 14, Math.sin(p.ang) * 44], s.yaw * 0.22, -0.1),
      }));

      pearls
        .filter((p) => p.pos[2] < 0)
        .forEach((p) => {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.pos[0], p.pos[1], 7, 0, Math.PI * 2);
          ctx.fill();
        });

      const bob = Math.sin(t * 1.2) * 4;
      const projectedFaces = faces.map(([a, b, c, baseColor]) => {
        const pa = project([a[0], a[1] + bob, a[2]], s.yaw, s.pitch);
        const pb = project([b[0], b[1] + bob, b[2]], s.yaw, s.pitch);
        const pc = project([c[0], c[1] + bob, c[2]], s.yaw, s.pitch);
        return { pa, pb, pc, z: (pa[2] + pb[2] + pc[2]) / 3, baseColor };
      });
      projectedFaces.sort((u, v) => u.z - v.z);

      projectedFaces.forEach((f) => {
        ctx.beginPath();
        ctx.moveTo(f.pa[0], f.pa[1]);
        ctx.lineTo(f.pb[0], f.pb[1]);
        ctx.lineTo(f.pc[0], f.pc[1]);
        ctx.closePath();
        ctx.fillStyle = f.baseColor;
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.5)";
        ctx.lineWidth = 0.8;
        ctx.stroke();
      });

      pearls
        .filter((p) => p.pos[2] >= 0)
        .forEach((p) => {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.pos[0], p.pos[1], 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.65)";
          ctx.beginPath();
          ctx.arc(p.pos[0] - 2.4, p.pos[1] - 2.4, 2.5, 0, Math.PI * 2);
          ctx.fill();
        });

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [reducedMotion]);

  if (reducedMotion) {
    return <MedalSvg color="#4F84BF" className="w-24 h-28 mx-auto" />;
  }

  return (
    <canvas
      ref={canvasRef}
      title="Drag to spin 3D trophy"
      className="w-[180px] h-[180px] cursor-grab active:cursor-grabbing touch-none drop-shadow-md"
      onPointerDown={(e) => {
        rotRef.current.dragging = true;
        rotRef.current.lastX = e.clientX;
        rotRef.current.lastY = e.clientY;
        e.currentTarget.setPointerCapture?.(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!rotRef.current.dragging) return;
        const dx = e.clientX - rotRef.current.lastX;
        const dy = e.clientY - rotRef.current.lastY;
        rotRef.current.yaw += dx * 0.015;
        rotRef.current.pitch = Math.max(-0.85, Math.min(0.85, rotRef.current.pitch + dy * 0.01));
        rotRef.current.vyaw = dx * 0.008;
        rotRef.current.lastX = e.clientX;
        rotRef.current.lastY = e.clientY;
      }}
      onPointerUp={() => {
        rotRef.current.dragging = false;
      }}
    />
  );
}

/* ============================================================================
 * 10. SHARED OWL COACH GUIDE (Context Side Rail on md+, Slim Strip on Mobile)
 * ========================================================================== */
const GameCoachContext = createContext(null);

function GameCoachPanel({ coach, onHint, reducedMotion, language = "en-IN", customArt = {} }) {
  if (!coach) return null;
  return (
    <aside
      aria-label="Game Guide"
      className="w-full md:w-[228px] lg:w-[264px] xl:w-[292px] shrink-0 rounded-[20px] md:rounded-[28px] bg-[#F8FBFF] border border-[#DCE8F2] p-3 md:p-5 lg:p-6 sl-card-clay flex flex-col items-stretch md:items-center md:justify-center gap-2 md:gap-5 text-left md:text-center"
    >
      <div className="flex flex-row md:flex-col items-center gap-2.5 md:gap-4 min-w-0">
        <div className="shrink-0 w-10 h-10 md:w-28 md:h-28 lg:w-32 lg:h-32">
          <SmartAsset
            name={coach.happy ? "owl-happy.webp" : "owl.webp"}
            alt="Owl guide"
            reducedMotion={reducedMotion}
            waving={false}
            dancing={coach.happy}
            className="w-full h-full"
            customArt={customArt}
          />
        </div>
        <p className="min-w-0 flex-1 md:flex-none text-[0.86em] md:text-[1.04em] lg:text-[1.12em] font-bold text-[#1E293B] leading-snug break-words">
          {coach.msg}
        </p>
      </div>
      {(coach.badge || (coach.hasHint && onHint)) && (
        <div className="flex flex-row md:flex-col items-center justify-end md:justify-center gap-2 md:gap-3 md:w-full">
          {coach.badge && (
            <span className="px-3 md:px-5 py-1 md:py-1.5 rounded-full bg-[#4F84BF] text-white text-[0.75em] md:text-[0.9em] font-extrabold whitespace-nowrap sl-chip-blue">
              {coach.badge}
            </span>
          )}
          {coach.hasHint && onHint && (
            <button
              type="button"
              onClick={onHint}
              className="px-3.5 md:px-5 py-1 md:py-2.5 md:w-full rounded-xl md:rounded-2xl bg-[#4F84BF] border border-[#4273AB] text-white text-[0.76em] md:text-[0.95em] font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer hover:bg-[#4273AB] sl-btn-clay"
            >
              <HelpCircle className="w-3.5 h-3.5 md:w-4 md:h-4 shrink-0" />
              <span>{tFor(language, "hint")}</span>
            </button>
          )}
        </div>
      )}
    </aside>
  );
}

function OwlCoachBar({ msg, happy = false, onHint, reducedMotion, badge = "", customArt = {} }) {
  const coachCtx = useContext(GameCoachContext);
  const hintRef = useRef(onHint);
  hintRef.current = onHint;
  const hasHint = Boolean(onHint);

  useEffect(() => {
    if (!coachCtx) return undefined;
    coachCtx.setCoach({ msg, happy, badge, hasHint });
  }, [coachCtx, msg, happy, badge, hasHint]);

  useEffect(() => {
    if (!coachCtx) return undefined;
    coachCtx.setHintFn(hasHint ? () => hintRef.current?.() : null);
  }, [coachCtx, hasHint]);

  useEffect(() => {
    if (!coachCtx) return undefined;
    return () => {
      coachCtx.setCoach(null);
      coachCtx.setHintFn(null);
    };
  }, [coachCtx]);

  if (coachCtx) return null;

  return (
    <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 rounded-[18px] bg-[#F8FBFF] border border-[#DCE8F2] p-2.5 mb-2 sl-card-clay">
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <div className="shrink-0 w-10 h-10">
          <SmartAsset
            name={happy ? "owl-happy.webp" : "owl.webp"}
            alt="Owl guide"
            reducedMotion={reducedMotion}
            waving={false}
            dancing={happy}
            className="w-full h-full"
            customArt={customArt}
          />
        </div>
        <p className="text-[0.86em] font-bold text-[#1E293B] leading-snug break-words">{msg}</p>
      </div>
      <div className="shrink-0 flex items-center gap-2 ml-auto">
        {badge && (
          <span className="px-2.5 py-0.5 rounded-full bg-[#4F84BF] text-white text-[0.74em] font-extrabold whitespace-nowrap sl-chip-blue">
            {badge}
          </span>
        )}
        {onHint && (
          <button
            type="button"
            onClick={onHint}
            className="px-2.5 py-1 rounded-xl bg-[#4F84BF] border border-[#4273AB] text-white text-[0.76em] font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer hover:bg-[#4273AB] sl-btn-clay"
          >
            <HelpCircle className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Hint</span>
          </button>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 11. REUSABLE POINTER DRAG-AND-DROP HOOK + SIX PLAYABLE GAMES (KG to Grade 5)
 * ========================================================================== */
function usePointerDrag({ onDrop, onPickup, padding = 18 }) {
  const targetRefs = useRef({});
  const dragRef = useRef(null);
  const justDraggedRef = useRef(false);
  const onDropRef = useRef(onDrop);
  const onPickupRef = useRef(onPickup);
  onDropRef.current = onDrop;
  onPickupRef.current = onPickup;

  const [dragState, setDragState] = useState(null);
  const [hoverId, setHoverId] = useState(null);

  const registerTarget = useCallback(
    (id) => (el) => {
      if (el) targetRefs.current[id] = el;
      else delete targetRefs.current[id];
    },
    []
  );

  const hitTest = useCallback(
    (x, y) => {
      for (const [id, el] of Object.entries(targetRefs.current)) {
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (
          x >= r.left - padding &&
          x <= r.right + padding &&
          y >= r.top - padding &&
          y <= r.bottom + padding
        ) {
          return id;
        }
      }
      return null;
    },
    [padding]
  );

  useEffect(() => {
    const onMove = (e) => {
      const cur = dragRef.current;
      if (!cur || e.pointerId !== cur.pointerId) return;
      const dx = e.clientX - cur.x;
      const moved = cur.moved || Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY) > 6;
      const over = moved ? hitTest(e.clientX, e.clientY) : null;
      const next = {
        ...cur,
        x: e.clientX,
        y: e.clientY,
        tilt: Math.max(-16, Math.min(16, dx * 0.85)),
        moved,
      };
      dragRef.current = next;
      setHoverId(over);
      setDragState(next);
    };

    const finish = (e, canceled = false) => {
      const cur = dragRef.current;
      if (!cur || e.pointerId !== cur.pointerId) return;
      const over = !canceled && cur.moved ? hitTest(e.clientX, e.clientY) : null;
      dragRef.current = null;
      setDragState(null);
      setHoverId(null);
      if (cur.moved) {
        justDraggedRef.current = true;
        setTimeout(() => {
          justDraggedRef.current = false;
        }, 60);
        if (over) onDropRef.current?.(cur.item, over);
      }
    };

    const onUp = (e) => finish(e, false);
    const onCancel = (e) => finish(e, true);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    };
  }, [hitTest]);

  const startDrag = useCallback((e, item) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return;
    onPickupRef.current?.(item);
    const init = {
      item,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      tilt: 0,
      moved: false,
    };
    dragRef.current = init;
    setDragState(init);
  }, []);

  return { dragState, hoverId, registerTarget, startDrag, justDraggedRef };
}

/* --- KG: Colour Garden (Colour / Shape / Size) with Drag, Tap & Keyboard --- */
function KGColourGardenGame({ level, settings, voice, sounds, onWin, customArt }) {
  const lang = settings.language || "en-IN";
  const baseItems = useMemo(() => {
    const src = level.kind === "shape" ? KG_SHAPE_ITEMS : level.kind === "size" ? KG_SIZE_ITEMS : KG_COLOUR_ITEMS;
    return settings.extraPractice ? src : src.slice(0, 6);
  }, [level.kind, settings.extraPractice]);

  const baskets = useMemo(() => {
    if (level.kind === "shape") {
      return [
        {
          id: "circle",
          label: tFor(lang, "circles"),
          labelTa: tFor("ta-IN", "circles"),
          color: "#4F84BF",
          border: "#D9C5B0",
          outlineShape: "circle",
          sorterHole: "circle",
        },
        {
          id: "square",
          label: tFor(lang, "squares"),
          labelTa: tFor("ta-IN", "squares"),
          color: "#4F84BF",
          border: "#D9C5B0",
          outlineShape: "square",
          sorterHole: "square",
        },
      ];
    }
    if (level.kind === "size") {
      return [
        {
          id: "big",
          label: tFor(lang, "bigToys"),
          labelTa: tFor("ta-IN", "bigToys"),
          color: "#16A34A",
          border: "#BBF7D0",
          outlineShape: "big",
          sizeMat: "big",
        },
        {
          id: "small",
          label: tFor(lang, "smallToys"),
          labelTa: tFor("ta-IN", "smallToys"),
          color: "#2563EB",
          border: "#BFDBFE",
          outlineShape: "small",
          sizeMat: "small",
        },
      ];
    }
    return [
      { id: "red", label: tFor(lang, "redToys"), labelTa: tFor("ta-IN", "redToys"), color: "#DF6B63", border: "#F4C2BE", basketAsset: "basket-red.webp" },
      { id: "blue", label: tFor(lang, "blueToys"), labelTa: tFor("ta-IN", "blueToys"), color: "#4F84BF", border: "#C4DAF0", basketAsset: "basket-blue.webp" },
    ];
  }, [level.kind, lang]);

  const [tray, setTray] = useState(baseItems);
  const [placed, setPlaced] = useState(() => ({ [baskets[0].id]: [], [baskets[1].id]: [] }));
  const [selectedId, setSelectedId] = useState(null);
  const [hintTarget, setHintTarget] = useState(null);
  const [tries, setTries] = useState(0);
  const [msg, setMsg] = useState(() => getLevelPrompt(level, lang));
  const [happy, setHappy] = useState(false);
  const [basketAnim, setBasketAnim] = useState({});
  const [basketBurst, setBasketBurst] = useState({});
  const [wrongItemAnim, setWrongItemAnim] = useState({ id: null, nonce: 0 });

  useEffect(() => {
    setMsg(getLevelPrompt(level, lang));
  }, [level, lang]);

  const placeItem = useCallback(
    (itemId, basketId) => {
      const item = tray.find((x) => x.id === itemId);
      if (!item) return;

      if (item.target === basketId) {
        sounds.snap();
        setTray((prev) => prev.filter((x) => x.id !== itemId));
        setPlaced((prev) => ({ ...prev, [basketId]: [...(prev[basketId] || []), item] }));
        setSelectedId(null);
        setHintTarget(null);
        setTries(0);
        setHappy(true);
        setBasketAnim((p) => ({ ...p, [basketId]: { type: "catch", nonce: Date.now() } }));
        setBasketBurst((p) => ({ ...p, [basketId]: Date.now() }));
        setMsg(
          level.kind === "shape"
            ? lang === "ta-IN"
              ? "அருமை! சரியான துளையில் போட்டீர்கள்!"
              : getLevelPrompt(level, lang)
            : level.kind === "size"
            ? lang === "ta-IN"
              ? "அருமை! அளவுக்கு ஏற்ற இடத்தில் வைத்தீர்கள்!"
              : getLevelPrompt(level, lang)
            : lang === "ta-IN"
            ? "அருமை! சரியான கூடையில் போட்டீர்கள்!"
            : "Lovely! Right in the matching basket!"
        );
        if (tray.length === 1) {
          setTimeout(() => onWin(getLevelWinLine(level, lang)), 280);
        }
      } else {
        sounds.gentleReturn();
        const nextTries = tries + 1;
        setTries(nextTries);
        setHappy(false);
        setWrongItemAnim({ id: itemId, nonce: Date.now() });
        setBasketAnim((p) => ({ ...p, [basketId]: { type: "wobble", nonce: Date.now() } }));
        if (nextTries >= 2) {
          setHintTarget(item.target);
          const glowKey =
            level.kind === "shape"
              ? "followGlowHole"
              : level.kind === "size"
              ? "followGlowSpace"
              : "followGlowBasket";
          const glowText = tFor(lang, glowKey);
          setMsg(glowText);
          voice.speak(glowText, undefined, "try-glow");
        } else {
          const retryHint = tFor(lang, "tryAgain");
          setMsg(retryHint);
          voice.speak(retryHint, undefined, "try-together");
        }
      }
    },
    [tray, tries, sounds, voice, lang, level, onWin]
  );

  // Keyboard shortcuts: 1/2 or Left/Right arrows, H for hint
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
      if (e.key.toLowerCase() === "h" && tray[0]) {
        setSelectedId(tray[0].id);
        setHintTarget(tray[0].target);
        setMsg(
          level.kind === "shape"
            ? "Look at the glowing hole!"
            : level.kind === "size"
            ? "Look at the glowing space!"
            : "Look at the glowing basket!"
        );
      } else if ((e.key === "1" || e.key === "ArrowLeft") && (selectedId || tray[0])) {
        placeItem(selectedId || tray[0].id, baskets[0].id);
      } else if ((e.key === "2" || e.key === "ArrowRight") && (selectedId || tray[0])) {
        placeItem(selectedId || tray[0].id, baskets[1].id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, tray, baskets, placeItem]);

  const {
    dragState,
    hoverId: hoverBasket,
    registerTarget: registerBasket,
    startDrag: handlePointerDown,
    justDraggedRef,
  } = usePointerDrag({
    onPickup: (item) => {
      sounds.pickup();
      setSelectedId(item.id);
    },
    onDrop: (item, basketId) => {
      placeItem(item.id, basketId);
    },
  });

  return (
    <div className="md:flex-1 md:min-h-0 flex flex-col gap-3 sm:gap-4 lg:gap-5 select-none">
      <OwlCoachBar
        msg={msg}
        happy={happy}
        badge={`${baseItems.length - tray.length}/${baseItems.length}`}
        reducedMotion={settings.reducedMotion}
        customArt={customArt}
        onHint={() => {
          if (tray[0]) {
            setSelectedId(tray[0].id);
            setHintTarget(tray[0].target);
            setMsg(
              level.kind === "shape"
                ? "Follow the glowing hole!"
                : level.kind === "size"
                ? "Follow the glowing space!"
                : "Follow the glowing basket!"
            );
          }
        }}
      />

      {/* Tray */}
      <div className="md:flex-1 rounded-[22px] sm:rounded-[24px] bg-white border border-[#E2E8F0] p-3 sm:p-5 min-h-[120px] sm:min-h-[150px] grid grid-cols-3 sm:flex sm:flex-wrap items-center justify-items-center sm:justify-center sm:content-center gap-2 sm:gap-4 sl-card-clay">
        {tray.map((item, idx) => {
          const sel = selectedId === item.id;
          const isWrong = wrongItemAnim.id === item.id;
          const isBeingDragged = dragState?.moved && dragState.item.id === item.id;
          return (
            <button
              key={item.id}
              type="button"
              style={{
                touchAction: "none",
                animationDelay: !sel && !isWrong ? `${(idx % 4) * 0.35}s` : undefined,
              }}
              onPointerDown={(e) => handlePointerDown(e, item)}
              onClick={() => {
                if (justDraggedRef.current) return;
                setSelectedId(item.id);
                voice.speak(item.short, undefined, `item-${item.id}`);
              }}
              className={`w-full max-w-[116px] sm:w-[132px] sm:max-w-none lg:w-[152px] xl:w-[166px] h-[106px] sm:h-[148px] lg:h-[168px] xl:h-[182px] rounded-[20px] sm:rounded-[24px] bg-white border-2 p-2 sm:p-3 flex flex-col items-center justify-between gap-1 sm:gap-1.5 transition-all cursor-grab active:cursor-grabbing ${
                sel
                  ? "border-[#4F84BF] -translate-y-1.5 -rotate-2 shadow-xl ring-4 ring-[#D4E4F5]"
                  : "border-[#D4E4F5] sl-card-clay"
              } ${isBeingDragged ? "opacity-25 scale-90" : ""} ${
                !settings.reducedMotion && !sel && !isWrong && !isBeingDragged ? "sl-toy-idle" : ""
              }`}
            >
              <div
                key={isWrong ? `w-${wrongItemAnim.nonce}` : "ok"}
                className={`w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 pointer-events-none shrink-0 ${
                  isWrong && !settings.reducedMotion ? "sl-wobble" : ""
                }`}
              >
                <FruitOrToy item={item} customArt={customArt} />
              </div>
              <span className="text-[0.82em] sm:text-[0.92em] lg:text-[0.98em] font-bold text-[#365980] text-center leading-tight">{item.short}</span>
            </button>
          );
        })}
      </div>

      {/* Baskets */}
      <div className="flex-1 grid grid-cols-1 min-[420px]:grid-cols-2 gap-3 sm:gap-5 lg:gap-6 items-stretch">
        {baskets.map((b, idx) => {
          const isH = hintTarget === b.id;
          const isHovered = hoverBasket === b.id;
          const anim = basketAnim[b.id];
          const burstNonce = basketBurst[b.id];
          const inside = placed[b.id] || [];
          return (
            <button
              key={b.id}
              ref={registerBasket(b.id)}
              type="button"
              onClick={() => (selectedId ? placeItem(selectedId, b.id) : voice.speak(b.label, undefined, `basket-${b.id}`))}
              className={`relative rounded-[24px] p-3 sm:p-5 border-[3px] min-h-[150px] sm:min-h-[210px] flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer overflow-visible sl-card-clay ${
                isH && !settings.reducedMotion ? "sl-pulse" : ""
              } ${isHovered ? "shadow-xl border-dashed" : ""}`}
              style={{
                backgroundColor: "#FFFFFF",
                borderColor: isHovered || isH ? b.color : b.border,
              }}
            >
              {burstNonce && (
                <MatchBurst
                  key={burstNonce}
                  color={b.color}
                  label="+1"
                  reducedMotion={settings.reducedMotion}
                />
              )}

              <span
                className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white text-[0.86em] sm:text-[0.98em] font-bold mb-1 sl-card-clay border border-[#E2E8F0]"
                style={{ color: b.color }}
              >
                {b.outlineShape === "circle" && (
                  <span className="w-3.5 h-3.5 rounded-full border-2 border-[#334155] shrink-0" aria-hidden="true" />
                )}
                {b.outlineShape === "square" && (
                  <span className="w-3.5 h-3.5 rounded-[2px] border-2 border-[#334155] shrink-0" aria-hidden="true" />
                )}
                {b.outlineShape === "big" && (
                  <span className="w-4 h-4 rounded-full bg-[#16A34A] shrink-0" aria-hidden="true" />
                )}
                {b.outlineShape === "small" && (
                  <span className="w-2 h-2 rounded-full bg-[#2563EB] shrink-0" aria-hidden="true" />
                )}
                <span>
                  {b.label} {selectedId ? `(${idx + 1})` : ""}
                </span>
              </span>

              <div
                key={`${b.id}-${anim?.nonce || 0}`}
                className={`relative ${b.sorterHole || b.sizeMat ? "w-36 h-24 sm:w-56 sm:h-40 lg:w-72 lg:h-48" : "w-28 h-20 sm:w-44 sm:h-32 lg:w-52 lg:h-36"} ${b.basketScale || ""} ${
                  !settings.reducedMotion
                    ? anim?.type === "catch"
                      ? "sl-basket-catch"
                      : anim?.type === "wobble"
                      ? "sl-wobble"
                      : isHovered
                      ? "sl-basket-hover"
                      : ""
                    : ""
                }`}
              >
                {!b.sorterHole && !b.sizeMat && (
                  <div className="flex flex-wrap justify-center gap-1 absolute -top-2 inset-x-4 z-10 pointer-events-none">
                    {inside.slice(-4).map((it) => (
                      <div key={it.id} className="w-8 h-8 sl-item-drop">
                        <FruitOrToy item={it} customArt={customArt} />
                      </div>
                    ))}
                  </div>
                )}
                {b.sizeMat && (
                  <div className="absolute inset-0 flex items-center justify-center gap-1 z-30 pointer-events-none px-6 pb-3">
                    {inside.slice(-3).map((it) => (
                      <div
                        key={it.id}
                        className={`${b.sizeMat === "big" ? "w-11 h-11 sm:w-12 sm:h-12" : "w-5 h-5 sm:w-6 sm:h-6"} sl-item-drop`}
                      >
                        <FruitOrToy item={{ ...it, sizeClass: "scale-100" }} customArt={customArt} />
                      </div>
                    ))}
                  </div>
                )}
                {b.sorterHole ? (
                  <ShapeSorterHoleSvg
                    shape={b.sorterHole}
                    active={isHovered || isH}
                    className="w-full h-full object-contain relative z-20"
                  />
                ) : b.sizeMat ? (
                  <SizeSorterMatSvg
                    size={b.sizeMat}
                    active={isHovered || isH}
                    className="w-full h-full object-contain relative z-20"
                  />
                ) : b.outlineShape ? (
                  <ClayBasketSvg
                    color={b.basketColor}
                    dark={b.basketDark}
                    light={b.basketLight}
                    outlineShape={b.outlineShape}
                    className="w-full h-full object-contain relative z-20"
                  />
                ) : (
                  <SmartAsset name={b.basketAsset} alt={b.label} className="w-full h-full object-contain relative z-20" customArt={customArt} />
                )}
              </div>
              {b.sorterHole && inside.length > 0 && (
                <div className="flex flex-wrap justify-center gap-1.5 mt-1">
                  {inside.slice(-5).map((it) => (
                    <div key={it.id} className="w-7 h-7 sl-item-drop">
                      <FruitOrToy item={it} customArt={customArt} />
                    </div>
                  ))}
                </div>
              )}

              <span className="text-[0.76em] font-extrabold text-[#475569] mt-1">{inside.length} {tFor(lang, "sorted")}</span>
            </button>
          );
        })}
      </div>

      {/* Drag Ghost */}
      {dragState?.moved && (
        <div
          className="pointer-events-none fixed z-50 w-24 h-24 -translate-x-1/2 -translate-y-1/2 drop-shadow-2xl"
          style={{ left: dragState.x, top: dragState.y, transform: `translate(-50%, -50%) scale(1.12) rotate(${dragState.tilt}deg)` }}
        >
          <FruitOrToy item={dragState.item} customArt={customArt} />
        </div>
      )}
    </div>
  );
}

/* --- Grade 1: Shape Detective (Hunt + Odd One Out) --- */
function Grade1ShapeDetectiveGame({ level, settings, voice, sounds, onWin, customArt }) {
  const [roundIdx, setRoundIdx] = useState(0);
  const [foundIds, setFoundIds] = useState([]);
  const [wrongAnim, setWrongAnim] = useState({ id: null, nonce: 0 });
  const [foundBurst, setFoundBurst] = useState({ id: null, nonce: 0 });
  const [msg, setMsg] = useState(() => getLevelPrompt(level, settings.language));
  const [happy, setHappy] = useState(false);

  useEffect(() => {
    setMsg(getLevelPrompt(level, settings.language));
  }, [level, settings.language]);

  if (level.kind === "hunt") {
    const huntRound = G1_HUNT_ROUNDS[roundIdx];
    const targetIds = huntRound.tokens.filter((t) => t.match).map((t) => t.id);

    const handleTapToken = (tok) => {
      if (foundIds.includes(tok.id)) return;
      if (tok.match) {
        sounds.snap();
        const next = [...foundIds, tok.id];
        setFoundIds(next);
        setFoundBurst({ id: tok.id, nonce: Date.now() });
        setHappy(true);
        setMsg(`Found a ${tok.label}!`);
        if (next.length === targetIds.length) {
          if (roundIdx + 1 < G1_HUNT_ROUNDS.length) {
            setTimeout(() => {
              setRoundIdx((r) => r + 1);
              setFoundIds([]);
              setMsg("Great! Now spot the next pair of clues!");
            }, 900);
          } else {
            setTimeout(() => onWin(level.winLine["en-IN"]), 700);
          }
        }
      } else {
        sounds.gentleReturn();
        setHappy(false);
        setWrongAnim({ id: tok.id, nonce: Date.now() });
        setMsg(`That's a ${tok.label}. Let's check both colour and shape!`);
        voice.speak("Let's try together. Check both colour and shape.", undefined, "try-together");
      }
    };

    return (
      <div className="md:flex-1 md:min-h-0 flex flex-col gap-3 sm:gap-4">
        <OwlCoachBar msg={msg} happy={happy} badge={`${foundIds.length}/${targetIds.length}`} reducedMotion={settings.reducedMotion} customArt={customArt} />
        {/* Target Magnifying Badge */}
        <div className="rounded-[20px] sm:rounded-[22px] bg-white border border-[#CFE2F4] px-3.5 sm:px-5 py-2.5 sm:py-3 flex items-center justify-center gap-2.5 sm:gap-4 w-full max-w-2xl mx-auto sl-card-clay">
          <Search className={`w-5 h-5 sm:w-7 sm:h-7 text-[#4F84BF] shrink-0 ${!settings.reducedMotion ? "sl-float" : ""}`} />
          <span className="font-extrabold text-[0.94em] sm:text-[1.24em] text-[#365980] leading-snug text-center">{huntRound.prompt}</span>
          <div className={`w-11 h-11 sm:w-14 sm:h-14 bg-white rounded-xl p-1 shrink-0 sl-card-clay border border-[#CFE2F4] ${!settings.reducedMotion ? "sl-swish" : ""}`}>
            <ClayPolygon shape={huntRound.targetShape} color={huntRound.targetColor} className="w-full h-full" />
          </div>
        </div>

        {/* Detective Grid Board */}
        <div className="md:flex-1 md:min-h-0 grid grid-cols-3 grid-rows-3 gap-2 sm:gap-4 max-w-3xl mx-auto w-full bg-white p-2.5 sm:p-5 rounded-[22px] sm:rounded-[26px] border border-[#E2E8F0] sl-card-clay">
          {huntRound.tokens.map((tok, idx) => {
            const found = foundIds.includes(tok.id);
            const isWrong = wrongAnim.id === tok.id;
            const isBurst = foundBurst.id === tok.id;
            return (
              <button
                key={tok.id}
                type="button"
                onClick={() => handleTapToken(tok)}
                className={`relative min-h-[76px] sm:min-h-[112px] rounded-[20px] sm:rounded-[22px] p-2 sm:p-3 flex flex-col items-center justify-center border-2 transition-all cursor-pointer overflow-visible ${
                  found
                    ? "bg-[#F2F7FC] border-[#4F84BF] scale-95 shadow-inner"
                    : "bg-white border-[#CFE2F4] sl-card-clay hover:border-[#4F84BF]"
                }`}
              >
                {isBurst && (
                  <MatchBurst key={foundBurst.nonce} color="#4F84BF" label="Match!" reducedMotion={settings.reducedMotion} />
                )}
                <div
                  key={isWrong ? `w-${wrongAnim.nonce}` : `ok-${idx}`}
                  className={`w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 ${
                    isWrong && !settings.reducedMotion ? "sl-wobble" : found && !settings.reducedMotion ? "sl-bounce" : ""
                  }`}
                >
                  <ClayPolygon shape={tok.shape} color={tok.color} className="w-full h-full" />
                </div>
                {found && <CheckCircle2 className={`w-5 h-5 text-[#4F84BF] mt-0.5 ${!settings.reducedMotion ? "sl-item-drop" : ""}`} />}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  /* Odd One Out Mode */
  const oddRound = G1_ODD_ROUNDS[roundIdx];
  const revealedOdd = foundIds.length > 0;

  return (
    <div className="md:flex-1 md:min-h-0 flex flex-col justify-center gap-4 sm:gap-7 pb-1">
      <OwlCoachBar msg={msg} happy={happy} badge={`Round ${roundIdx + 1}/${G1_ODD_ROUNDS.length}`} reducedMotion={settings.reducedMotion} customArt={customArt} />
      <p className="text-center font-black text-[1.16em] sm:text-[1.48em] lg:text-[1.64em] text-[#365980]">{oddRound.prompt}</p>
      <div className="md:flex-1 sm:max-h-[380px] grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-5 lg:gap-6 w-full items-stretch">
        {oddRound.cards.map((card) => {
          const highlighted = foundIds.includes(card.id);
          const isWrong = wrongAnim.id === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => {
                if (card.odd) {
                  sounds.snap();
                  setFoundIds([card.id]);
                  setFoundBurst({ id: card.id, nonce: Date.now() });
                  setHappy(true);
                  setMsg(`Yes! ${card.label} is the odd one out!`);
                  setTimeout(() => {
                    if (roundIdx + 1 < G1_ODD_ROUNDS.length) {
                      setRoundIdx((r) => r + 1);
                      setFoundIds([]);
                      setMsg("Great eye! Find the odd one in this set.");
                    } else {
                      onWin(level.winLine["en-IN"]);
                    }
                  }, 1000);
                } else {
                  sounds.gentleReturn();
                  setWrongAnim({ id: card.id, nonce: Date.now() });
                  setMsg(`${card.label} fits the group. Look for the different one!`);
                  voice.speak("Let's try together. Look for the different one.", undefined, "try-together");
                }
              }}
              className={`relative min-h-[140px] sm:min-h-[230px] rounded-[22px] sm:rounded-[30px] p-3 sm:p-6 border-[3px] flex flex-col items-center justify-center gap-2.5 sm:gap-4 transition-all cursor-pointer overflow-visible ${
                highlighted
                  ? "bg-[#F2F7FC] border-[#4F84BF] scale-105 shadow-xl"
                  : revealedOdd
                  ? "bg-white border-[#E2E8F0] opacity-55 sl-card-clay"
                  : "bg-white border-[#CFE2F4] sl-card-clay hover:border-[#4F84BF]"
              }`}
            >
              {highlighted && (
                <MatchBurst key={foundBurst.nonce} color="#4F84BF" label="Found!" reducedMotion={settings.reducedMotion} />
              )}
              <div key={isWrong ? `w-${wrongAnim.nonce}` : "ok"} className={`w-20 h-20 sm:w-28 sm:h-28 lg:w-32 lg:h-32 ${isWrong && !settings.reducedMotion ? "sl-wobble" : ""}`}>
                {card.shape ? (
                  <ClayPolygon shape={card.shape} color={card.color} className="w-full h-full" />
                ) : (
                  <SmartAsset name={card.asset} alt={card.label} className="w-full h-full object-contain" customArt={customArt} />
                )}
              </div>
              <span className="font-black text-[1em] sm:text-[1.15em] lg:text-[1.22em] text-[#1E293B]">{card.label}</span>
              {highlighted && (
                <span className={`px-3 py-0.5 rounded-full bg-[#4F84BF] text-white text-[0.74em] font-extrabold sl-chip-blue ${!settings.reducedMotion ? "sl-item-drop" : ""}`}>
                  Odd One!
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* --- Grade 2: Fruit Market (Colour, Type, My Own Rule) --- */
function Grade2FruitMarketGame({ level, settings, voice, sounds, onWin, customArt }) {
  const [tray, setTray] = useState(G2_FRUITS);
  const [selectedId, setSelectedId] = useState(null);
  const [placed, setPlaced] = useState({});
  const [lastPlacedId, setLastPlacedId] = useState(null);
  const [crateAnim, setCrateAnim] = useState({});
  const [crateBurst, setCrateBurst] = useState({});
  const [crateLabels, setCrateLabels] = useState({ A: "Sweet & Soft", B: "Tangy & Crisp" });
  const [msg, setMsg] = useState(() => getLevelPrompt(level, settings.language));
  const [happy, setHappy] = useState(false);

  useEffect(() => {
    setMsg(getLevelPrompt(level, settings.language));
  }, [level, settings.language]);

  const lang = settings.language || "en-IN";
  const labelOpts = ["Sweet & Soft", "Tangy & Crisp", "Round Fruits", "Long / Bunch"];

  const crates = useMemo(() => {
    if (level.kind === "by-colour") {
      return [
        { id: "red", label: tFor(lang, "redFruits"), accent: "#DC2626", border: "#FCA5A5" },
        { id: "yellow", label: tFor(lang, "yellowFruits"), accent: "#CA8A04", border: "#FDE047" },
        { id: "orange", label: tFor(lang, "orangeFruits"), accent: "#EA580C", border: "#FDBA74" },
        { id: "purple", label: tFor(lang, "purpleFruits"), accent: "#7C3AED", border: "#D8B4FE" },
      ];
    }
    if (level.kind === "by-type") {
      return [
        { id: "apple", label: tFor(lang, "applesCrate"), accent: "#DC2626", border: "#B3D2EF", selectedBorder: "#4F84BF" },
        { id: "berry", label: tFor(lang, "berriesCrate"), accent: "#7C3AED", border: "#B3D2EF", selectedBorder: "#4F84BF" },
        { id: "yellow", label: tFor(lang, "yellowCrate"), accent: "#CA8A04", border: "#B3D2EF", selectedBorder: "#4F84BF" },
        { id: "citrus", label: tFor(lang, "citrusCrate"), accent: "#EA580C", border: "#B3D2EF", selectedBorder: "#4F84BF" },
      ];
    }
    return [
      { id: "A", label: crateLabels.A, accent: "#4F84BF", border: "#B3D2EF" },
      { id: "B", label: crateLabels.B, accent: "#3E6EA6", border: "#B3D2EF" },
    ];
  }, [level.kind, crateLabels, lang]);

  const assignToCrate = (crateId, explicitFruitId = selectedId) => {
    if (!explicitFruitId) {
      setMsg(tFor(lang, "tapFruitFirst"));
      return;
    }
    const fruit = tray.find((f) => f.id === explicitFruitId);
    if (!fruit) return;

    const correct =
      level.kind === "own-rule" ||
      (level.kind === "by-colour" ? fruit.colourGroup === crateId : fruit.typeGroup === crateId);

    if (correct) {
      sounds.snap();
      setTray((p) => p.filter((x) => x.id !== fruit.id));
      setPlaced((p) => ({ ...p, [crateId]: [...(p[crateId] || []), fruit] }));
      setLastPlacedId(fruit.id);
      setCrateAnim((p) => ({ ...p, [crateId]: { type: "catch", nonce: Date.now() } }));
      setCrateBurst((p) => ({ ...p, [crateId]: Date.now() }));
      setSelectedId(null);
      setHappy(true);
      setMsg(`Placed ${fruit.name} neatly!`);
      if (tray.length === 1 && level.kind !== "own-rule") {
        setTimeout(() => onWin(getLevelWinLine(level, lang)), 650);
      }
    } else {
      sounds.gentleReturn();
      setHappy(false);
      setCrateAnim((p) => ({ ...p, [crateId]: { type: "wobble", nonce: Date.now() } }));
      setMsg(`Try another crate for ${fruit.name}!`);
      voice.speak("Let's try another crate.", undefined, "try-together");
    }
  };

  const {
    dragState: fruitDrag,
    hoverId: hoverCrate,
    registerTarget: registerCrate,
    startDrag: startFruitDrag,
    justDraggedRef: fruitJustDraggedRef,
  } = usePointerDrag({
    onPickup: (fruit) => {
      sounds.pickup();
      setSelectedId(fruit.id);
    },
    onDrop: (fruit, crateId) => {
      assignToCrate(crateId, fruit.id);
    },
  });

  return (
    <div className="md:flex-1 md:min-h-0 flex flex-col gap-3 sm:gap-4 lg:gap-5 select-none">
      <OwlCoachBar msg={msg} happy={happy} badge={`${G2_FRUITS.length - tray.length}/${G2_FRUITS.length}`} reducedMotion={settings.reducedMotion} customArt={customArt} />

      {/* Custom rule label picker for Own Rule mode */}
      {level.kind === "own-rule" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-[20px] bg-white border border-[#E2E8F0] p-3 sm:p-4 sl-card-clay">
          {["A", "B"].map((id) => (
            <div key={id} className="flex items-center gap-2 flex-wrap">
              <span className="text-[0.84em] font-extrabold text-[#365980] flex items-center gap-1">
                <Tag className="w-4 h-4 text-[#4F84BF]" /> Crate {id}:
              </span>
              {labelOpts.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setCrateLabels((p) => ({ ...p, [id]: opt }))}
                  className={`px-3 py-1 rounded-lg text-[0.8em] font-bold cursor-pointer sl-chip-blue ${
                    crateLabels[id] === opt ? "bg-[#4F84BF] text-white" : "bg-[#F2F7FC] border border-[#CFE2F4] text-[#3E6EA6]"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* Market Counter Tray */}
      <div className="md:flex-1 rounded-[22px] sm:rounded-[24px] bg-white border border-[#E2E8F0] p-3 sm:p-5 min-h-[120px] sm:min-h-[150px] grid grid-cols-3 sm:flex sm:flex-wrap items-center justify-items-center sm:justify-center sm:content-center gap-2 sm:gap-4 lg:gap-5 sl-card-clay">
        {tray.length === 0 && level.kind === "own-rule" ? (
          <button
            type="button"
            onClick={() => onWin("Creative grouping! You built and labelled your own stalls!")}
            className="col-span-3 px-7 py-3 rounded-2xl bg-[#4F84BF] hover:bg-[#4273AB] text-white font-extrabold text-[1.05em] flex items-center gap-2 cursor-pointer sl-btn-clay"
          >
            <CheckCircle2 className="w-5 h-5" />
            {tFor(lang, "saveMyFruitRule")}
          </button>
        ) : (
          tray.map((f, idx) => {
            const sel = selectedId === f.id;
            const isDragging = fruitDrag?.moved && fruitDrag.item.id === f.id;
            return (
              <button
                key={f.id}
                type="button"
                style={{
                  touchAction: "none",
                  animationDelay: !sel && !isDragging ? `${(idx % 4) * 0.3}s` : undefined,
                }}
                onPointerDown={(e) => startFruitDrag(e, f)}
                onClick={() => {
                  if (fruitJustDraggedRef.current) return;
                  sounds.pickup();
                  setSelectedId((p) => (p === f.id ? null : f.id));
                  voice.speak(f.name, undefined, `fruit-${f.id}`);
                }}
                className={`w-full max-w-[112px] sm:w-[132px] sm:max-w-none lg:w-[148px] xl:w-[162px] h-[106px] sm:h-[148px] lg:h-[166px] xl:h-[180px] rounded-[20px] sm:rounded-[24px] bg-white border-2 p-2 sm:p-3.5 flex flex-col items-center justify-between gap-1 sm:gap-1.5 transition-all cursor-grab active:cursor-grabbing ${
                  sel ? "border-[#4F84BF] -translate-y-1.5 -rotate-2 shadow-lg ring-4 ring-[#CFE2F4]" : "border-[#CFE2F4] sl-card-clay"
                } ${isDragging ? "opacity-25 scale-90" : ""} ${!settings.reducedMotion && !sel && !isDragging ? "sl-toy-idle" : ""}`}
              >
                <div className="w-14 h-14 sm:w-[72px] sm:h-[72px] lg:w-20 lg:h-20 shrink-0 pointer-events-none">
                  <FruitOrToy item={f} customArt={customArt} />
                </div>
                <span className="text-[0.84em] sm:text-[0.94em] lg:text-[1em] font-bold text-[#365980] text-center leading-tight pointer-events-none">{f.name}</span>
              </button>
            );
          })
        )}
      </div>

      {/* Crates */}
      <div className={`flex-1 grid gap-3 sm:gap-4 lg:gap-5 items-stretch ${crates.length === 4 ? "grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4" : crates.length === 3 ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1 min-[420px]:grid-cols-2"}`}>
        {crates.map((crate) => {
          const inside = placed[crate.id] || [];
          const anim = crateAnim[crate.id];
          const burst = crateBurst[crate.id];
          const isHovered = hoverCrate === crate.id;
          return (
            <button
              key={crate.id}
              ref={registerCrate(crate.id)}
              type="button"
              onClick={() => assignToCrate(crate.id)}
              className={`relative rounded-[22px] sm:rounded-[24px] p-3 sm:p-5 border-[3px] min-h-[140px] sm:min-h-[210px] flex flex-col items-center justify-between gap-2.5 sm:gap-3 transition-all cursor-pointer overflow-visible sl-card-clay ${
                isHovered ? "scale-[1.03] shadow-xl border-dashed bg-[#F8FBFF]" : selectedId && !settings.reducedMotion ? "sl-pulse" : ""
              }`}
              style={{
                backgroundColor: isHovered ? "#F2F7FC" : "#FFFFFF",
                borderColor: isHovered || selectedId ? crate.selectedBorder || crate.accent : crate.border,
              }}
            >
              {burst && <MatchBurst key={burst} color={crate.accent} label="+1" reducedMotion={settings.reducedMotion} />}
              <div
                key={`${crate.id}-${anim?.nonce || 0}`}
                className={`w-full flex-1 flex flex-col items-center justify-start gap-3 ${
                  !settings.reducedMotion && anim
                    ? anim.type === "catch"
                      ? "sl-basket-catch"
                      : "sl-wobble"
                    : ""
                }`}
              >
                <span
                  className="px-4 py-1.5 rounded-xl bg-white font-extrabold text-[0.94em] sm:text-[1.06em] sl-card-clay border border-[#E2E8F0] flex items-center gap-1.5"
                  style={{ color: crate.accent }}
                >
                  {crate.label}
                </span>
                <div className="flex-1 flex flex-wrap items-center justify-center content-center gap-2 min-h-[68px]">
                  {inside.map((f) => (
                    <div
                      key={f.id}
                      className={`w-14 h-14 sm:w-16 sm:h-16 bg-white rounded-2xl p-1.5 sl-card-clay border border-[#E2E8F0] ${
                        f.id === lastPlacedId && !settings.reducedMotion ? "sl-item-drop" : ""
                      }`}
                    >
                      <FruitOrToy item={f} customArt={customArt} />
                    </div>
                  ))}
                </div>
              </div>
              <span className="text-[0.86em] sm:text-[0.94em] font-bold text-[#64748B]">{inside.length} {tFor(lang, "inside")}</span>
            </button>
          );
        })}
      </div>

      {/* Drag Ghost */}
      {fruitDrag?.moved && (
        <div
          className="pointer-events-none fixed z-50 w-24 h-24 -translate-x-1/2 -translate-y-1/2 drop-shadow-2xl"
          style={{
            left: fruitDrag.x,
            top: fruitDrag.y,
            transform: `translate(-50%, -50%) scale(1.12) rotate(${fruitDrag.tilt}deg)`,
          }}
        >
          <FruitOrToy item={fruitDrag.item} customArt={customArt} />
        </div>
      )}
    </div>
  );
}

/* --- Grade 3: Number Adventure (Odd/Even, Sides & Corners, Tally Slate) --- */
function Grade3NumberAdventureGame({ level, settings, voice, sounds, onWin, customArt }) {
  const [queue, setQueue] = useState(G3_ODD_EVEN_NUMBERS);
  const [sortedCounts, setSortedCounts] = useState({ odd: 0, even: 0 });
  const [shapeIdx, setShapeIdx] = useState(0);
  const [shapeDone, setShapeDone] = useState({});
  const [tallyIdx, setTallyIdx] = useState(0);
  const [chalkCount, setChalkCount] = useState(0);
  const [tallyBurst, setTallyBurst] = useState(0);
  const [binAnim, setBinAnim] = useState({});
  const [binBurst, setBinBurst] = useState({});
  const [msg, setMsg] = useState(() => getLevelPrompt(level, settings.language));
  const [happy, setHappy] = useState(false);

  useEffect(() => {
    setMsg(getLevelPrompt(level, settings.language));
  }, [level, settings.language]);

  const g3ActionRef = useRef(null);
  const {
    dragState: g3Drag,
    hoverId: g3HoverBin,
    registerTarget: registerG3Bin,
    startDrag: startG3Drag,
  } = usePointerDrag({
    onPickup: () => sounds.pickup(),
    onDrop: (_item, binId) => {
      g3ActionRef.current?.(binId);
    },
  });

  if (level.kind === "odd-even") {
    const current = queue[0];
    const pairs = current ? Math.floor(current / 2) : 0;
    const isEven = current ? current % 2 === 0 : true;

    const sortNumber = (choice) => {
      if (!current) return;
      const expected = isEven ? "even" : "odd";
      if (choice === expected) {
        sounds.snap();
        setSortedCounts((p) => ({ ...p, [choice]: p[choice] + 1 }));
        setBinAnim((p) => ({ ...p, [choice]: { type: "catch", nonce: Date.now() } }));
        setBinBurst((p) => ({ ...p, [choice]: Date.now() }));
        setQueue((q) => q.slice(1));
        setHappy(true);
        setMsg(`Yes! ${current} is ${expected}!`);
        if (queue.length === 1) setTimeout(() => onWin(getLevelWinLine(level, settings.language)), 700);
      } else {
        sounds.gentleReturn();
        setHappy(false);
        setBinAnim((p) => ({ ...p, [choice]: { type: "wobble", nonce: Date.now() } }));
        setMsg(isEven ? "Every dot has a buddy, so it is Even!" : "One dot is alone, so it is Odd!");
        voice.speak("Look at the buddy pairs and try again.", undefined, "try-buddy");
      }
    };
    g3ActionRef.current = sortNumber;

    return (
      <div className="md:flex-1 md:min-h-0 flex flex-col justify-center gap-4 sm:gap-6 select-none">
        <OwlCoachBar msg={msg} happy={happy} badge={`${G3_ODD_EVEN_NUMBERS.length - queue.length}/${G3_ODD_EVEN_NUMBERS.length}`} reducedMotion={settings.reducedMotion} customArt={customArt} />
        {current && (
          <div
            role="button"
            tabIndex={0}
            style={{ touchAction: "none" }}
            onPointerDown={(e) => startG3Drag(e, { kind: "number", value: current })}
            aria-label={`Drag number ${current} to Odd or Even`}
            className={`rounded-[28px] bg-white border-2 border-[#CFE2F4] hover:border-[#4F84BF] p-6 sm:p-8 max-w-xl mx-auto w-full text-center sl-card-clay space-y-5 cursor-grab active:cursor-grabbing transition-transform ${
              g3Drag?.moved ? "opacity-40 scale-95" : ""
            }`}
          >
            <div className="w-24 h-24 sm:w-28 sm:h-28 mx-auto rounded-[24px] bg-[#F2F7FC] border-2 border-[#B3D2EF] flex items-center justify-center text-5xl font-black text-[#3E6EA6] sl-card-clay pointer-events-none">
              {current}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 min-h-[76px] pointer-events-none">
              {Array.from({ length: pairs }).map((_, i) => (
                <div
                  key={i}
                  className="flex gap-1.5 p-2 rounded-2xl bg-white border border-[#B3D2EF] sl-card-clay"
                >
                  {/* 3D Glossy Clay Marbles */}
                  <span
                    className="w-7 h-7 rounded-full block shadow-md"
                    style={{ background: "radial-gradient(circle at 32% 28%, #FFFFFF 0%, #8EB9E6 26%, #4F84BF 70%, #2C5280 100%)" }}
                  />
                  <span
                    className="w-7 h-7 rounded-full block shadow-md"
                    style={{ background: "radial-gradient(circle at 32% 28%, #FFFFFF 0%, #8EB9E6 26%, #4F84BF 70%, #2C5280 100%)" }}
                  />
                </div>
              ))}
              {!isEven && (
                <div className="p-2 rounded-2xl bg-white border-2 border-dashed border-[#E39A6C] sl-card-clay">
                  <span
                    className="w-7 h-7 rounded-full block shadow-md"
                    style={{ background: "radial-gradient(circle at 32% 28%, #FFF7ED 0%, #FDBA74 26%, #E07F42 72%, #9A4112 100%)" }}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3 sm:gap-6 max-w-3xl mx-auto w-full">
          {[
            { id: "odd", label: tFor(settings.language, "oddNumbers"), border: "#EFC1A3", accent: "#C6632E" },
            { id: "even", label: tFor(settings.language, "evenNumbers"), border: "#B3D2EF", accent: "#3E6EA6" },
          ].map((bin) => {
            const anim = binAnim[bin.id];
            const burst = binBurst[bin.id];
            const isHovered = g3HoverBin === bin.id;
            return (
              <button
                key={bin.id}
                ref={registerG3Bin(bin.id)}
                type="button"
                onClick={() => sortNumber(bin.id)}
                className={`relative rounded-[26px] p-6 sm:p-8 min-h-[140px] sm:min-h-[168px] border-[3px] flex flex-col items-center justify-center gap-2 transition-all cursor-pointer overflow-visible sl-card-clay ${
                  isHovered ? "scale-[1.03] shadow-xl border-dashed bg-[#F2F7FC]" : "bg-white"
                }`}
                style={{ borderColor: isHovered ? bin.accent : bin.border }}
              >
                {burst && <MatchBurst key={burst} color={bin.accent} label="+1" reducedMotion={settings.reducedMotion} />}
                <div
                  key={`${bin.id}-${anim?.nonce || 0}`}
                  className={`flex flex-col items-center gap-1 ${
                    !settings.reducedMotion && anim
                      ? anim.type === "catch"
                        ? "sl-basket-catch"
                        : "sl-wobble"
                      : ""
                  }`}
                >
                  <span className="font-black text-[1.08em]" style={{ color: bin.accent }}>{bin.label}</span>
                  <span className="px-3 py-0.5 rounded-full bg-[#4F84BF] text-white text-[0.78em] font-bold sl-chip-blue">
                    {sortedCounts[bin.id]} {tFor(settings.language, "sorted")}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {g3Drag?.moved && g3Drag.item?.kind === "number" && (
          <div
            className="pointer-events-none fixed z-50 w-24 h-24 rounded-[24px] bg-[#F2F7FC] border-2 border-[#4F84BF] flex items-center justify-center text-5xl font-black text-[#3E6EA6] shadow-2xl"
            style={{
              left: g3Drag.x,
              top: g3Drag.y,
              transform: `translate(-50%, -50%) scale(1.08) rotate(${g3Drag.tilt}deg)`,
            }}
          >
            {g3Drag.item.value}
          </div>
        )}
      </div>
    );
  }

  if (level.kind === "sides") {
    const active = G3_SHAPES[shapeIdx];
    const placeShape = (binId) => {
      if (!active) return;
      if (active.bin === binId) {
        sounds.snap();
        setShapeDone((p) => ({ ...p, [active.id]: binId }));
        setBinAnim((p) => ({ ...p, [binId]: { type: "catch", nonce: Date.now() } }));
        setBinBurst((p) => ({ ...p, [binId]: Date.now() }));
        setHappy(true);
        setMsg(`Yes! ${active.label} has ${active.sides} sides!`);
        if (shapeIdx + 1 < G3_SHAPES.length) {
          setTimeout(() => setShapeIdx((s) => s + 1), 500);
        } else {
          setTimeout(() => onWin(getLevelWinLine(level, settings.language)), 700);
        }
      } else {
        sounds.gentleReturn();
        setHappy(false);
        setBinAnim((p) => ({ ...p, [binId]: { type: "wobble", nonce: Date.now() } }));
        setMsg(`Count the numbered dots on the ${active.label}!`);
      }
    };
    g3ActionRef.current = placeShape;

    return (
      <div className="md:flex-1 md:min-h-0 flex flex-col justify-center gap-4 sm:gap-6 select-none">
        <OwlCoachBar msg={msg} happy={happy} badge={`${Object.keys(shapeDone).length}/${G3_SHAPES.length}`} reducedMotion={settings.reducedMotion} customArt={customArt} />
        {active && (
          <div
            role="button"
            tabIndex={0}
            style={{ touchAction: "none" }}
            onPointerDown={(e) => startG3Drag(e, { kind: "shape", shape: active })}
            aria-label={`Drag ${active.label} to its side-count group`}
            className={`max-w-md w-full mx-auto rounded-[28px] bg-white border-2 border-[#CFE2F4] hover:border-[#4F84BF] p-6 text-center sl-card-clay space-y-2 cursor-grab active:cursor-grabbing transition-transform ${
              g3Drag?.moved ? "opacity-40 scale-95" : ""
            }`}
          >
            <div key={active.id} className={`w-40 h-40 sm:w-48 sm:h-48 mx-auto pointer-events-none ${!settings.reducedMotion && !g3Drag?.moved ? "sl-float" : ""}`}>
              <ClayPolygon shape={active.shape} color={active.color} showSides showCorners className="w-full h-full" />
            </div>
            <p className="font-extrabold text-[1.28em] text-[#1E293B] pointer-events-none">{active.label}</p>
            <p className="text-[0.94em] font-bold text-[#4F84BF] pointer-events-none">
              {active.sides} {tFor(settings.language, "sidesLabel")} • {active.sides} {tFor(settings.language, "cornersLabel")}
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 min-[380px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 max-w-4xl mx-auto w-full">
          {[
            { id: "0", label: tFor(settings.language, "sides0"), border: "#B3D2EF", accent: "#3E6EA6" },
            { id: "3", label: tFor(settings.language, "sides3"), border: "#B3D2EF", accent: "#3E6EA6" },
            { id: "4", label: tFor(settings.language, "sides4"), border: "#B3D2EF", accent: "#3E6EA6" },
            { id: "5+", label: tFor(settings.language, "sides5p"), border: "#B3D2EF", accent: "#3E6EA6" },
          ].map((bin) => {
            const anim = binAnim[bin.id];
            const burst = binBurst[bin.id];
            const isHovered = g3HoverBin === bin.id;
            return (
              <button
                key={bin.id}
                ref={registerG3Bin(bin.id)}
                type="button"
                onClick={() => placeShape(bin.id)}
                className={`relative rounded-[22px] p-4 border-2 font-extrabold transition-all cursor-pointer flex flex-col items-center gap-2 overflow-visible sl-btn-clay text-[#3E6EA6] ${
                  isHovered ? "scale-[1.04] bg-[#F2F7FC] border-[#4F84BF] border-dashed shadow-xl" : "bg-white border-[#CFE2F4] hover:border-[#4F84BF]"
                }`}
              >
                {burst && <MatchBurst key={burst} color={bin.accent} label="+1" reducedMotion={settings.reducedMotion} />}
                <div
                  key={`${bin.id}-${anim?.nonce || 0}`}
                  className={`flex flex-col items-center gap-2 ${
                    !settings.reducedMotion && anim
                      ? anim.type === "catch"
                        ? "sl-basket-catch"
                        : "sl-wobble"
                      : ""
                  }`}
                >
                  <span>{bin.label}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#4F84BF] text-white text-[0.76em] sl-chip-blue">
                    {Object.values(shapeDone).filter((v) => v === bin.id).length} {tFor(settings.language, "sorted")}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {g3Drag?.moved && g3Drag.item?.kind === "shape" && (
          <div
            className="pointer-events-none fixed z-50 w-28 h-28 drop-shadow-2xl"
            style={{
              left: g3Drag.x,
              top: g3Drag.y,
              transform: `translate(-50%, -50%) scale(1.08) rotate(${g3Drag.tilt}deg)`,
            }}
          >
            <ClayPolygon
              shape={g3Drag.item.shape.shape}
              color={g3Drag.item.shape.color}
              showSides
              showCorners
              className="w-full h-full"
            />
          </div>
        )}
      </div>
    );
  }

  /* Tally Workshop Mode */
  const round = G3_TALLY_ROUNDS[tallyIdx];
  return (
    <div className="md:flex-1 md:min-h-0 flex flex-col justify-center gap-3.5 sm:gap-4">
      <OwlCoachBar msg={msg} happy={happy} badge={`Batch ${tallyIdx + 1}/${G3_TALLY_ROUNDS.length}`} reducedMotion={settings.reducedMotion} customArt={customArt} />
      <div className="md:flex-1 lg:max-h-[460px] grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 items-stretch">
        {/* Fruit Batch to Count */}
        <div className="rounded-[26px] bg-white border border-[#E2E8F0] p-5 flex flex-col items-center justify-center gap-4 sl-card-clay">
          <p className="font-extrabold text-[1.12em] text-[#1E293B]">{round.label}</p>
          <div className="flex flex-wrap justify-center gap-3">
            {Array.from({ length: round.target }).map((_, i) => (
              <div
                key={i}
                style={{ animationDelay: `${i * 0.14}s` }}
                className={`w-16 h-16 bg-white rounded-2xl p-2 sl-card-clay border border-[#E2E8F0] ${
                  !settings.reducedMotion ? "sl-toy-idle" : ""
                }`}
              >
                <SmartAsset name={round.asset} alt={round.fruit} className="w-full h-full object-contain" customArt={customArt} />
              </div>
            ))}
          </div>
        </div>

        {/* Interactive Tally Slate (clean white with soft blue frame & shadow) */}
        <div className="relative rounded-[26px] bg-white border-4 border-[#6C9FD4] p-5 flex flex-col justify-between gap-4 text-[#365980] sl-card-clay overflow-visible">
          {tallyBurst > 0 && (
            <MatchBurst key={tallyBurst} color="#4F84BF" label="5 Bundle!" reducedMotion={settings.reducedMotion} />
          )}
          <div className="flex items-center justify-between">
            <span className="font-extrabold text-[#365980]">Tally Slate</span>
            <span className="px-3 py-1 rounded-full bg-[#4F84BF] text-white font-extrabold text-[0.9em] sl-chip-blue">{chalkCount}</span>
          </div>

          <div className="min-h-[96px] flex items-center justify-center bg-white border-2 border-dashed border-[#B3D2EF] rounded-2xl p-4">
            <TallyDisplay count={chalkCount} dark={false} animate={!settings.reducedMotion} />
          </div>

          <div className="flex flex-wrap gap-2.5 justify-center">
            <button
              type="button"
              onClick={() => {
                if (chalkCount >= 15) return;
                const next = chalkCount + 1;
                sounds.chalk(next % 5 === 0);
                setChalkCount(next);
                if (next % 5 === 0) setTallyBurst(Date.now());
              }}
              className="flex-1 min-w-[140px] py-3.5 px-4 rounded-2xl bg-[#4F84BF] text-white font-extrabold text-[1em] hover:bg-[#4273AB] cursor-pointer flex items-center justify-center gap-2 sl-btn-clay"
            >
              <Plus className="w-5 h-5" /> Add Tally
            </button>
            <button
              type="button"
              onClick={() => setChalkCount((c) => Math.max(0, c - 1))}
              className="py-3.5 px-4 rounded-2xl bg-[#F2F7FC] border border-[#CFE2F4] text-[#3E6EA6] hover:bg-[#E2EEF9] font-bold cursor-pointer sl-btn-clay"
              aria-label="Remove tally"
            >
              <Minus className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (chalkCount === round.target) {
                  sounds.snap();
                  setHappy(true);
                  if (tallyIdx + 1 < G3_TALLY_ROUNDS.length) {
                    setMsg("Awesome tally bundle! Let us count the next batch.");
                    setTimeout(() => {
                      setTallyIdx((t) => t + 1);
                      setChalkCount(0);
                      setHappy(false);
                    }, 900);
                  } else {
                    onWin("Wonderful! You mastered bundles of five tally marks!");
                  }
                } else {
                  sounds.gentleReturn();
                  setMsg(`You drew ${chalkCount}. Try matching ${round.target} fruits!`);
                }
              }}
              className="py-3.5 px-5 rounded-2xl bg-[#3E6EA6] hover:bg-[#355F91] text-white font-extrabold cursor-pointer flex items-center gap-1.5 sl-btn-clay"
            >
              <Check className="w-5 h-5" /> Check
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* --- Grade 4: Fruit Survey (Table, Pictograph, Quiz) --- */
function Grade4FruitSurveyGame({ level, settings, sounds, onWin, customArt }) {
  const [tableCounts, setTableCounts] = useState({ apple: 0, banana: 0, mango: 0, orange: 0 });
  const [pictoCounts, setPictoCounts] = useState({ apple: 0, banana: 0, mango: 0, orange: 0 });
  const [rowBurst, setRowBurst] = useState({});
  const [qIdx, setQIdx] = useState(0);
  const [quizFeedback, setQuizFeedback] = useState({ opt: null, type: "", nonce: 0 });
  const [msg, setMsg] = useState(() => getLevelPrompt(level, settings.language));
  const [happy, setHappy] = useState(false);

  useEffect(() => {
    setMsg(getLevelPrompt(level, settings.language));
  }, [level, settings.language]);

  if (level.kind === "table") {
    return (
      <div className="flex-1 min-h-0 flex flex-col justify-between gap-4">
        <OwlCoachBar msg={msg} happy={happy} badge="14 Classmates" reducedMotion={settings.reducedMotion} customArt={customArt} />
        {/* 14 Realistic Classmate Choice Cards */}
        <div className="flex-1 grid grid-cols-3 min-[460px]:grid-cols-4 sm:grid-cols-7 gap-2 sm:gap-3 bg-white p-3 sm:p-4 rounded-[22px] sm:rounded-[24px] border border-[#E2E8F0] items-stretch sl-card-clay">
          {CLASSMATE_CHOICES.map((c) => {
            const f = FRUIT_SURVEY_DATA.find((x) => x.id === c.fruit);
            return (
              <div key={c.id} className="bg-white rounded-2xl p-2 sm:p-2.5 border border-[#E2E8F0] flex flex-col items-center justify-center gap-1.5 sl-card-clay">
                <div
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center font-extrabold text-[0.8em] text-white shadow-sm"
                  style={{ background: "radial-gradient(circle at 32% 28%, #8EB9E6 0%, #4F84BF 70%, #325882 100%)" }}
                >
                  {c.name[0]}
                </div>
                <span className="text-[0.74em] sm:text-[0.8em] font-bold text-[#1E293B] leading-tight">{c.name}</span>
                <div className="w-8 h-8 sm:w-10 sm:h-10">
                  <SmartAsset name={f.asset} alt={f.name} className="w-full h-full object-contain" customArt={customArt} />
                </div>
              </div>
            );
          })}
        </div>

        {/* Editable Frequency Table */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {FRUIT_SURVEY_DATA.map((f) => (
            <div key={f.id} className="rounded-[22px] p-3.5 sm:p-4 bg-white border border-[#E2E8F0] flex flex-col items-center gap-2.5 sl-card-clay">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10">
                  <SmartAsset name={f.asset} alt={f.name} className="w-full h-full object-contain" customArt={customArt} />
                </div>
                <span className="font-extrabold text-[1em] text-[#1E293B]">{f.name}</span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setTableCounts((p) => ({ ...p, [f.id]: Math.max(0, p[f.id] - 1) }))}
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#F2F7FC] border border-[#CFE2F4] text-[#3E6EA6] flex items-center justify-center cursor-pointer sl-btn-clay"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span
                  key={`tbl-${f.id}-${tableCounts[f.id]}`}
                  className={`text-[1.45em] font-extrabold w-8 text-center text-[#3E6EA6] ${!settings.reducedMotion ? "sl-bounce" : ""}`}
                >
                  {tableCounts[f.id]}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    sounds.pickup();
                    setTableCounts((p) => ({ ...p, [f.id]: Math.min(8, p[f.id] + 1) }));
                  }}
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#4F84BF] hover:bg-[#4273AB] text-white flex items-center justify-center cursor-pointer sl-btn-clay"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            const ok = FRUIT_SURVEY_DATA.every((f) => tableCounts[f.id] === f.count);
            if (ok) {
              sounds.snap();
              setHappy(true);
              onWin("Survey table complete! Apple 4, Banana 3, Mango 5, Orange 2!");
            } else {
              sounds.gentleReturn();
              setMsg("Double-check each fruit in the classmate cards: Apple 4, Banana 3, Mango 5, Orange 2.");
            }
          }}
          className="self-center px-8 py-3 rounded-2xl bg-[#4F84BF] hover:bg-[#4273AB] text-white font-extrabold text-[1em] cursor-pointer sl-btn-clay"
        >
          {tFor(settings.language, "checkSurveyTable")}
        </button>
      </div>
    );
  }

  if (level.kind === "picto") {
    return (
      <div className="flex-1 min-h-0 flex flex-col justify-between gap-3.5">
        <OwlCoachBar msg={msg} happy={happy} badge="1 fruit = 1 child" reducedMotion={settings.reducedMotion} customArt={customArt} />
        <div className="md:flex-1 rounded-[22px] sm:rounded-[24px] bg-white border border-[#E2E8F0] p-2.5 sm:p-5 flex flex-col justify-between gap-2.5 sl-card-clay">
          {FRUIT_SURVEY_DATA.map((f) => (
            <div key={f.id} className="relative md:flex-1 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 p-2.5 sm:p-3 rounded-2xl bg-white border border-[#E2E8F0] sl-card-clay overflow-visible">
              {rowBurst[f.id] && (
                <MatchBurst key={rowBurst[f.id]} color="#4F84BF" label="+1" reducedMotion={settings.reducedMotion} />
              )}
              <div className="flex items-center justify-between gap-2 sm:contents">
                <div className="sm:w-24 shrink-0">
                  <p className="font-extrabold text-[0.94em] text-[#1E293B]">{f.name}</p>
                  <p className="text-[0.74em] font-bold text-[#4F84BF]">Target: {f.count}</p>
                </div>

                <div className="shrink-0 flex items-center gap-1.5 sm:order-3">
                  <button
                    type="button"
                    onClick={() => setPictoCounts((p) => ({ ...p, [f.id]: Math.max(0, p[f.id] - 1) }))}
                    className="w-8 h-8 rounded-xl bg-[#F2F7FC] border border-[#CFE2F4] text-[#3E6EA6] flex items-center justify-center cursor-pointer sl-btn-clay"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.snap();
                      setPictoCounts((p) => ({ ...p, [f.id]: Math.min(7, p[f.id] + 1) }));
                      setRowBurst((p) => ({ ...p, [f.id]: Date.now() }));
                    }}
                    className="w-8 h-8 rounded-xl bg-[#4F84BF] hover:bg-[#4273AB] text-white flex items-center justify-center font-bold cursor-pointer sl-btn-clay"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="w-full sm:flex-1 sm:order-2 flex flex-wrap items-center gap-1.5 min-h-[40px] sm:min-h-[44px] bg-[#F8FBFF] sm:bg-transparent rounded-xl p-1.5 sm:p-0">
                {Array.from({ length: pictoCounts[f.id] }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`w-9 h-9 sm:w-10 sm:h-10 bg-white rounded-xl p-1 sl-card-clay border border-[#E2E8F0] ${
                      idx === pictoCounts[f.id] - 1 && !settings.reducedMotion ? "sl-item-drop" : ""
                    }`}
                  >
                    <SmartAsset name={f.asset} alt={f.name} className="w-full h-full object-contain" customArt={customArt} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            if (FRUIT_SURVEY_DATA.every((f) => pictoCounts[f.id] === f.count)) {
              sounds.snap();
              setHappy(true);
              onWin("Beautiful pictograph! Every child's choice is shown clearly!");
            } else {
              sounds.gentleReturn();
              setMsg("Match each row's fruit count to its target number!");
            }
          }}
          className="self-center px-7 py-2.5 rounded-2xl bg-[#4F84BF] hover:bg-[#4273AB] text-white font-extrabold cursor-pointer sl-btn-clay"
        >
          {tFor(settings.language, "checkPictograph")}
        </button>
      </div>
    );
  }

  /* Survey Quiz */
  const quiz = G4_QUIZ_QUESTIONS[qIdx];
  return (
    <div className="flex-1 min-h-0 flex flex-col justify-center gap-4 max-w-4xl mx-auto w-full">
      <OwlCoachBar msg={msg} happy={happy} badge={`Q${qIdx + 1}/${G4_QUIZ_QUESTIONS.length}`} reducedMotion={settings.reducedMotion} customArt={customArt} />
      <div className="rounded-[22px] sm:rounded-[24px] bg-white border border-[#E2E8F0] p-3.5 sm:p-5 space-y-2.5 sm:space-y-3 sl-card-clay">
        {FRUIT_SURVEY_DATA.map((f) => (
          <div key={f.id} className="flex items-center gap-2 sm:gap-3">
            <span className="w-16 sm:w-20 shrink-0 font-bold text-[0.86em] sm:text-[1em] text-[#1E293B] truncate">{f.name}</span>
            <div className="flex flex-wrap gap-1 sm:gap-1.5 min-w-0 flex-1">
              {Array.from({ length: f.count }).map((_, i) => (
                <div key={i} className="w-6 h-6 sm:w-8 sm:h-8 shrink-0">
                  <SmartAsset name={f.asset} alt={f.name} className="w-full h-full object-contain" customArt={customArt} />
                </div>
              ))}
            </div>
            <span className="shrink-0 px-2 sm:px-2.5 py-0.5 rounded-full bg-[#4F84BF] text-white font-extrabold text-[0.78em] sm:text-[0.82em] sl-chip-blue">{f.count}</span>
          </div>
        ))}
      </div>

      <div className="rounded-[24px] bg-white border border-[#E2E8F0] p-5 space-y-4 sl-card-clay">
        <p className="text-[1.12em] font-extrabold text-[#365980] text-center">{quiz.q}</p>
        <div className="grid grid-cols-2 gap-3">
          {quiz.options.map((opt) => {
            const isFb = quizFeedback.opt === opt;
            return (
              <button
                key={isFb ? `${opt}-${quizFeedback.nonce}` : opt}
                type="button"
                onClick={() => {
                  if (opt === quiz.answer) {
                    sounds.snap();
                    setHappy(true);
                    setQuizFeedback({ opt, type: "ok", nonce: Date.now() });
                    if (qIdx + 1 < G4_QUIZ_QUESTIONS.length) {
                      setMsg("Correct! Let us try the next question.");
                      setTimeout(() => {
                        setQIdx((q) => q + 1);
                        setQuizFeedback({ opt: null, type: "", nonce: 0 });
                      }, 700);
                    } else {
                      setTimeout(() => onWin(level.winLine["en-IN"]), 700);
                    }
                  } else {
                    sounds.gentleReturn();
                    setHappy(false);
                    setQuizFeedback({ opt, type: "wrong", nonce: Date.now() });
                    setMsg("Look closely at the fruit counts above and try again!");
                  }
                }}
                className={`py-3.5 px-4 rounded-2xl border font-extrabold cursor-pointer transition sl-btn-clay ${
                  isFb && quizFeedback.type === "ok"
                    ? "bg-[#4F84BF] border-[#3E6EA6] text-white sl-bounce"
                    : isFb && quizFeedback.type === "wrong"
                    ? "bg-[#F2F7FC] border-[#B3D2EF] text-[#365980] sl-wobble"
                    : "bg-[#F2F7FC] hover:bg-[#E2EEF9] border-[#CFE2F4] text-[#3E6EA6]"
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* --- Grade 5: Graph Builder (Bars, Axes, Flower Data Reader) --- */
function Grade5GraphBuilderGame({ level, settings, sounds, onWin, customArt }) {
  const [heights, setHeights] = useState({ apple: 0, banana: 0, mango: 0, orange: 0 });
  const [barBurst, setBarBurst] = useState({});
  const [selectedTag, setSelectedTag] = useState(null);
  const [axisLabels, setAxisLabels] = useState({ y: "", x: "" });
  const [axisAnim, setAxisAnim] = useState({});
  const [axisBurst, setAxisBurst] = useState({});
  const [qIdx, setQIdx] = useState(0);
  const [msg, setMsg] = useState(() => getLevelPrompt(level, settings.language));
  const [happy, setHappy] = useState(false);

  useEffect(() => {
    setMsg(getLevelPrompt(level, settings.language));
  }, [level, settings.language]);

  const g5AxisDropRef = useRef(null);
  const {
    dragState: axisDrag,
    hoverId: hoverAxis,
    registerTarget: registerAxis,
    startDrag: startAxisDrag,
    justDraggedRef: axisJustDraggedRef,
  } = usePointerDrag({
    onPickup: (tag) => {
      sounds.pickup();
      setSelectedTag(tag.id);
    },
    onDrop: (tag, axis) => {
      g5AxisDropRef.current?.(axis, tag.id);
    },
  });

  if (level.kind === "bars") {
    return (
      <div className="flex-1 min-h-0 flex flex-col justify-between gap-3.5 sm:gap-4">
        <OwlCoachBar msg={msg} happy={happy} badge="A:4 B:3 M:5 O:2" reducedMotion={settings.reducedMotion} customArt={customArt} />
        <div className="md:flex-1 rounded-[22px] sm:rounded-[24px] bg-white border border-[#E2E8F0] p-2.5 sm:p-5 flex flex-col justify-center sl-card-clay">
          <div className="w-full space-y-2 sm:space-y-2.5">
            {/* Row 1: Y-Axis Numbers + Exact 6-Row Plot Grid (216px = 6×36px mobile, 276px = 6×46px sm+) */}
            <div className="grid grid-cols-[26px_1fr] sm:grid-cols-[40px_1fr] items-stretch">
              {/* Y-Axis Scale (aligned row-by-row with blocks) */}
              <div className="relative h-[216px] sm:h-[276px] grid grid-rows-6 border-r-2 border-[#94BBE4] pr-1.5 sm:pr-2 text-[0.76em] sm:text-[0.88em] font-black text-[#365980]">
                {[6, 5, 4, 3, 2, 1].map((n) => (
                  <span key={n} className="flex items-center justify-end leading-none">
                    {n}
                  </span>
                ))}
                <span className="absolute -bottom-2 right-1.5 sm:right-2 text-[0.7em] sm:text-[0.76em] font-bold text-[#64748B] bg-white px-0.5 leading-none">
                  0
                </span>
              </div>

              {/* Plot Area with Dashed Gridlines + X-Axis Baseline */}
              <div className="relative h-[216px] sm:h-[276px] border-b-2 border-[#94BBE4]">
                {/* Horizontal guide lines aligned to every integer row */}
                <div className="pointer-events-none absolute inset-0 grid grid-rows-6">
                  {[6, 5, 4, 3, 2, 1].map((n) => (
                    <div key={n} className="border-t border-dashed border-[#DCE8F2]" />
                  ))}
                </div>

                {/* 4 Bar Columns */}
                <div className="relative z-10 h-full grid grid-cols-4 gap-1.5 sm:gap-5 px-1 sm:px-3">
                  {FRUIT_SURVEY_DATA.map((f) => (
                    <div key={f.id} className="relative h-full flex flex-col-reverse justify-start overflow-visible">
                      {barBurst[f.id] && (
                        <MatchBurst key={barBurst[f.id]} color={f.color} label={`${f.count}!`} reducedMotion={settings.reducedMotion} />
                      )}
                      {Array.from({ length: heights[f.id] }).map((_, b) => (
                        <div key={b} className="h-[36px] sm:h-[46px] w-full py-[2px] sm:py-[3px] flex items-stretch shrink-0">
                          <Toy3DBlockBar
                            color={f.color}
                            className={`h-full w-full ${!settings.reducedMotion ? "sl-bar-grow" : ""}`}
                          />
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Row 2: Controls & Fruit Labels (locked to exact same 2-column axis grid) */}
            <div className="grid grid-cols-[26px_1fr] sm:grid-cols-[40px_1fr] items-start pt-0.5">
              <div aria-hidden="true" />
              <div className="grid grid-cols-4 gap-1.5 sm:gap-5 px-1 sm:px-3">
                {FRUIT_SURVEY_DATA.map((f) => (
                  <div key={f.id} className="flex flex-col items-center gap-1 sm:gap-1.5 min-w-0">
                    <div className="flex items-center justify-center gap-1 sm:gap-1.5">
                      <button
                        type="button"
                        onClick={() => setHeights((p) => ({ ...p, [f.id]: Math.max(0, p[f.id] - 1) }))}
                        aria-label={`Remove ${f.name} block`}
                        className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-[#F2F7FC] hover:bg-[#E2EEF9] border border-[#CFE2F4] text-[#3E6EA6] flex items-center justify-center cursor-pointer sl-btn-clay"
                      >
                        <Minus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = Math.min(6, heights[f.id] + 1);
                          sounds.pickup();
                          setHeights((p) => ({ ...p, [f.id]: next }));
                          if (next === f.count) {
                            sounds.snap();
                            setBarBurst((p) => ({ ...p, [f.id]: Date.now() }));
                          }
                        }}
                        aria-label={`Add ${f.name} block`}
                        className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-[#4F84BF] hover:bg-[#4273AB] text-white flex items-center justify-center cursor-pointer sl-btn-clay"
                      >
                        <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-col items-center text-center min-w-0">
                      <div className="w-7 h-7 sm:w-8 sm:h-8">
                        <SmartAsset name={f.asset} alt={f.name} className="w-full h-full object-contain" customArt={customArt} />
                      </div>
                      <span className="text-[0.64em] sm:text-[0.78em] font-extrabold text-[#1E293B] leading-tight text-center break-words">
                        {f.name} ({heights[f.id]})
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (FRUIT_SURVEY_DATA.every((f) => heights[f.id] === f.count)) {
              sounds.snap();
              setHappy(true);
              onWin("Amazing bar graph! Every 3D stacked column matches the data!");
            } else {
              sounds.gentleReturn();
              setMsg("Check heights: Apple 4, Banana 3, Mango 5, Orange 2.");
            }
          }}
          className="self-center px-8 py-3.5 rounded-2xl bg-[#4F84BF] hover:bg-[#4273AB] text-white font-extrabold cursor-pointer sl-btn-clay"
        >
          {tFor(settings.language, "checkBarGraph")}
        </button>
      </div>
    );
  }

  if (level.kind === "axes") {
    const tags = [
      { id: "y", label: tFor(settings.language, "numChildren") },
      { id: "x", label: tFor(settings.language, "favFruits") },
    ];

    const placeTag = (axis, explicitTagId = selectedTag) => {
      if (!explicitTagId) {
        setMsg("Drag or tap a label pill, then drop it on an axis box.");
        return;
      }
      if (explicitTagId === axis) {
        sounds.snap();
        const labelText = tags.find((t) => t.id === explicitTagId).label;
        const next = { ...axisLabels, [axis]: labelText };
        setAxisLabels(next);
        setAxisAnim((p) => ({ ...p, [axis]: { type: "catch", nonce: Date.now() } }));
        setAxisBurst((p) => ({ ...p, [axis]: Date.now() }));
        setSelectedTag(null);
        setHappy(true);
        if (next.y && next.x) setTimeout(() => onWin(getLevelWinLine(level, settings.language)), 700);
      } else {
        sounds.gentleReturn();
        setHappy(false);
        setAxisAnim((p) => ({ ...p, [axis]: { type: "wobble", nonce: Date.now() } }));
        setMsg("Think: Which axis shows numbers and which shows fruit names?");
      }
    };
    g5AxisDropRef.current = placeTag;

    return (
      <div className="flex-1 min-h-0 flex flex-col justify-center gap-5 max-w-4xl mx-auto w-full select-none">
        <OwlCoachBar msg={msg} happy={happy} badge={tFor(settings.language, "labelYX")} reducedMotion={settings.reducedMotion} customArt={customArt} />
        <div className="flex flex-wrap justify-center gap-3">
          {tags.map((t) => {
            const placed = Boolean(axisLabels[t.id]);
            const isDragging = axisDrag?.moved && axisDrag.item.id === t.id;
            return (
              <button
                key={t.id}
                type="button"
                disabled={placed}
                style={{ touchAction: "none" }}
                onPointerDown={(e) => {
                  if (!placed) startAxisDrag(e, t);
                }}
                onClick={() => {
                  if (placed || axisJustDraggedRef.current) return;
                  setSelectedTag(t.id);
                }}
                className={`px-5 py-3 rounded-2xl border-2 font-extrabold transition-all sl-btn-clay ${
                  placed
                    ? "bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D] opacity-70 cursor-default"
                    : selectedTag === t.id
                    ? "bg-[#4F84BF] border-[#3E6EA6] text-white cursor-grab active:cursor-grabbing"
                    : "bg-[#F2F7FC] border-[#CFE2F4] text-[#3E6EA6] cursor-grab active:cursor-grabbing"
                } ${isDragging ? "opacity-30 scale-95" : ""}`}
              >
                {placed ? `✓ ${t.label}` : t.label}
              </button>
            );
          })}
        </div>

        <div className="rounded-[22px] sm:rounded-[26px] bg-white border border-[#E2E8F0] p-3 sm:p-5 sl-card-clay">
          <div className="grid grid-cols-[72px_1fr] sm:grid-cols-[118px_1fr] gap-2.5 sm:gap-4 items-stretch">
            <button
              key={`y-${axisAnim.y?.nonce || 0}`}
              ref={registerAxis("y")}
              type="button"
              onClick={() => placeTag("y")}
              className={`relative h-[168px] sm:h-[192px] rounded-2xl border-2 border-dashed flex items-center justify-center p-1.5 sm:p-2 text-center text-[0.7em] sm:text-[0.82em] font-extrabold text-[#3E6EA6] cursor-pointer overflow-visible sl-card-clay transition-all break-words ${
                hoverAxis === "y"
                  ? "bg-[#EBF4FC] border-[#4F84BF] scale-[1.03] shadow-xl"
                  : axisLabels.y
                  ? "bg-[#F0FDF4] border-[#86EFAC] border-solid text-[#15803D]"
                  : "bg-white border-[#6C9FD4]"
              } ${
                !settings.reducedMotion && axisAnim.y
                  ? axisAnim.y.type === "catch"
                    ? "sl-basket-catch"
                    : "sl-wobble"
                  : ""
              }`}
            >
              {axisBurst.y && <MatchBurst key={axisBurst.y} color="#4F84BF" label="Y-Axis!" reducedMotion={settings.reducedMotion} />}
              {axisLabels.y || tFor(settings.language, "yAxisPrompt")}
            </button>
            <div className="grid grid-cols-4 gap-1.5 sm:gap-3 items-end h-[168px] sm:h-[192px] border-l-2 border-b-2 border-[#94BBE4] pl-2 sm:pl-3 pb-1">
              {FRUIT_SURVEY_DATA.map((f) => (
                <Toy3DBlockBar key={f.id} color={f.color} style={{ height: `${(f.count / 6) * 100}%` }} />
              ))}
            </div>
            <div aria-hidden="true" />
            <button
              key={`x-${axisAnim.x?.nonce || 0}`}
              ref={registerAxis("x")}
              type="button"
              onClick={() => placeTag("x")}
              className={`relative w-full py-3 rounded-2xl border-2 border-dashed text-[0.82em] sm:text-[0.86em] font-extrabold text-[#3E6EA6] cursor-pointer overflow-visible sl-card-clay transition-all ${
                hoverAxis === "x"
                  ? "bg-[#EBF4FC] border-[#4F84BF] scale-[1.02] shadow-xl"
                  : axisLabels.x
                  ? "bg-[#F0FDF4] border-[#86EFAC] border-solid text-[#15803D]"
                  : "bg-white border-[#6C9FD4]"
              } ${
                !settings.reducedMotion && axisAnim.x
                  ? axisAnim.x.type === "catch"
                    ? "sl-basket-catch"
                    : "sl-wobble"
                  : ""
              }`}
            >
              {axisBurst.x && <MatchBurst key={axisBurst.x} color="#4F84BF" label="X-Axis!" reducedMotion={settings.reducedMotion} />}
              {axisLabels.x || tFor(settings.language, "xAxisPrompt")}
            </button>
          </div>
        </div>

        {axisDrag?.moved && (
          <div
            className="pointer-events-none fixed z-50 px-5 py-3 rounded-2xl bg-[#4F84BF] border-2 border-[#3E6EA6] text-white font-extrabold shadow-2xl whitespace-nowrap"
            style={{
              left: axisDrag.x,
              top: axisDrag.y,
              transform: `translate(-50%, -50%) scale(1.06) rotate(${axisDrag.tilt * 0.5}deg)`,
            }}
          >
            {axisDrag.item.label}
          </div>
        )}
      </div>
    );
  }

  /* Supplementary Flower Bar Graph Reader (3D extruded flower bars) */
  const flowerMax = Math.max(6, ...FLOWER_DATASET.map((fl) => fl.count));
  const quiz = G5_QUIZ_QUESTIONS[qIdx];
  return (
    <div className="flex-1 min-h-0 flex flex-col justify-center gap-4 max-w-4xl mx-auto w-full">
      <OwlCoachBar msg={msg} happy={happy} badge={`Q${qIdx + 1}/${G5_QUIZ_QUESTIONS.length}`} reducedMotion={settings.reducedMotion} customArt={customArt} />
      <div className="rounded-[24px] bg-white border border-[#E2E8F0] p-4 sm:p-5 sl-card-clay space-y-2">
        <div className="grid grid-cols-[24px_1fr] sm:grid-cols-[28px_1fr] items-stretch">
          <div className="h-[168px] sm:h-[192px] grid pr-1.5 sm:pr-2 border-r-2 border-[#94BBE4] text-[0.72em] sm:text-[0.76em] font-black text-[#365980]" style={{ gridTemplateRows: `repeat(${flowerMax}, minmax(0, 1fr))` }}>
            {Array.from({ length: flowerMax }, (_, i) => flowerMax - i).map((n) => (
              <span key={n} className="flex items-center justify-end leading-none">{n}</span>
            ))}
          </div>
          <div className="relative h-[168px] sm:h-[192px] border-b-2 border-[#94BBE4]">
            <div className="pointer-events-none absolute inset-0 grid" style={{ gridTemplateRows: `repeat(${flowerMax}, minmax(0, 1fr))` }}>
              {Array.from({ length: flowerMax }, (_, i) => (
                <div key={i} className="border-t border-dashed border-[#DCE8F2]" />
              ))}
            </div>
            <div className="relative z-10 h-full grid grid-cols-4 gap-1.5 sm:gap-4 px-1.5 sm:px-3 items-end">
              {FLOWER_DATASET.map((fl) => (
                <div key={fl.id} className="h-full flex flex-col justify-end items-center gap-1">
                  <span className="font-extrabold text-[0.8em] leading-none" style={{ color: fl.color }}>{fl.count}</span>
                  <Toy3DBlockBar
                    color={fl.color}
                    className={`w-full ${!settings.reducedMotion ? "sl-bar-grow" : ""}`}
                    style={{ height: `${(fl.count / flowerMax) * 100}%` }}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-[24px_1fr] sm:grid-cols-[28px_1fr]">
          <div aria-hidden="true" />
          <div className="grid grid-cols-4 gap-1.5 sm:gap-4 px-1.5 sm:px-3 text-center text-[0.72em] sm:text-[0.8em] font-bold text-[#1E293B]">
            {FLOWER_DATASET.map((fl) => (
              <span key={fl.id} className="truncate">{fl.name}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-[24px] bg-white border border-[#E2E8F0] p-5 space-y-3 sl-card-clay">
        <p className="text-center font-extrabold text-[1.1em] text-[#365980]">{quiz.q}</p>
        <div className="grid grid-cols-2 gap-3">
          {quiz.options.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => {
                if (opt === quiz.answer) {
                  sounds.snap();
                  setHappy(true);
                  if (qIdx + 1 < G5_QUIZ_QUESTIONS.length) {
                    setQIdx((q) => q + 1);
                    setMsg("Great reading! Next question.");
                  } else {
                    onWin(level.winLine["en-IN"]);
                  }
                } else {
                  sounds.gentleReturn();
                  setMsg("Compare the heights of the flower bars and try again!");
                }
              }}
              className="py-3 rounded-2xl bg-[#F2F7FC] hover:bg-[#E2EEF9] border border-[#CFE2F4] font-extrabold text-[#3E6EA6] cursor-pointer sl-btn-clay"
            >
              {opt}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 12. 7-STAGE GAME ENGINE SHELL (Intro -> Demo -> Play -> Joyful Celebration)
 * ========================================================================== */
const PRAISE_BADGES = {
  kg: "Kind Colour Star",
  g1: "Sharp Shape Detective",
  g2: "Fruit Stall Helper",
  g3: "Bright Number Buddy",
  g4: "Super Survey Star",
  g5: "Graph Champion",
};

function GameEngine({
  grade,
  level,
  progress = DEFAULT_PROGRESS,
  settings,
  voice,
  sounds,
  onWinComplete,
  onPlantGrown,
  onNextLevel,
  onExit,
  customArt,
}) {
  const [stage, setStage] = useState("intro");
  const [winLine, setWinLine] = useState(level.winLine["en-IN"]);
  const [cheerBurst, setCheerBurst] = useState(0);
  const [plantReplayNonce, setPlantReplayNonce] = useState(0);
  const [celebrationPlant, setCelebrationPlant] = useState(null);
  const [mountPlant, setMountPlant] = useState(false);
  const [coach, setCoach] = useState(null);
  const coachHintRef = useRef(null);
  const lastSpokenRef = useRef("");
  const replayFnRef = useRef(null);

  // Defer 3D reward preloading until AFTER the game opens & browser is idle (0ms click!)
  useEffect(() => {
    if (stage === "celebrate") {
      setMountPlant(true);
      return undefined;
    }
    if (mountPlant) return undefined;
    let cancelled = false;
    let idleId = null;
    let timerId = null;
    const trigger = () => {
      if (!cancelled) setMountPlant(true);
    };
    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      idleId = window.requestIdleCallback(trigger, { timeout: 1400 });
    } else {
      timerId = setTimeout(trigger, 650);
    }
    return () => {
      cancelled = true;
      if (idleId !== null && typeof window !== "undefined" && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
      }
      if (timerId !== null) clearTimeout(timerId);
    };
  }, [stage, mountPlant]);

  const coachCtxValue = useMemo(
    () => ({
      setCoach,
      setHintFn: (fn) => {
        coachHintRef.current = fn;
      },
    }),
    []
  );

  const stageLabel = getLevelTitle(level, settings.language);
  const lvIdx = grade.levels.findIndex((l) => l.id === level.id);
  const nextLevel = lvIdx >= 0 && lvIdx + 1 < grade.levels.length ? grade.levels[lvIdx + 1] : null;
  const name = settings.nickname || tFor(settings.language, "explorer");

  useEffect(() => {
    const localizedWin = winLine || getLevelWinLine(level, settings.language);
    const line =
      stage === "celebrate"
        ? `${tFor(settings.language, "hooray")}, ${name}!${localizedWin ? ` ${localizedWin}` : ""}`
        : getLevelPrompt(level, settings.language);
    const activeClipId = stage === "celebrate" ? `${level.id}-win` : level.id;
    replayFnRef.current = () => voice.speak(line, undefined, activeClipId);

    const key = `${level.id}-${stage}-${settings.language}`;
    if ((stage === "intro" || stage === "celebrate") && lastSpokenRef.current !== key) {
      lastSpokenRef.current = key;
      voice.speak(line, undefined, activeClipId);
    }
  }, [stage, winLine, level, settings.language, name, voice]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key.toLowerCase() === "r" && e.target.tagName !== "INPUT") {
        replayFnRef.current?.();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const preloadedPlant = useMemo(() => {
    const gradeLevels = settings.showSupplementary
      ? grade.levels
      : grade.levels.filter((l) => l.official);
    const totalLevels = Math.max(1, gradeLevels.length);
    const completedMap = progress?.completedLevels || {};
    const beforeDone = gradeLevels.filter((l) => Boolean(completedMap[l.id])).length;
    return {
      fromStage: computePlantStage(beforeDone, totalLevels),
    };
  }, [grade, progress, settings.showSupplementary]);

  const handleWin = useCallback(
    (msg) => {
      sounds.celebrate();
      const fallbackWin = getLevelWinLine(level, settings.language);
      setWinLine(settings.language !== "en-IN" ? fallbackWin : msg !== undefined ? msg : fallbackWin);
      const gradeLevels = settings.showSupplementary
        ? grade.levels
        : grade.levels.filter((l) => l.official);
      const totalLevels = Math.max(1, gradeLevels.length);
      const completedMap = progress?.completedLevels || {};
      const beforeDone = gradeLevels.filter((l) => Boolean(completedMap[l.id])).length;
      const alreadyDone = Boolean(completedMap[level.id]);
      const afterDone = alreadyDone ? beforeDone : Math.min(totalLevels, beforeDone + 1);
      const fromStage = computePlantStage(beforeDone, totalLevels);
      const toStage = computePlantStage(afterDone, totalLevels);
      setCelebrationPlant({ fromStage, toStage });
      setCheerBurst(Date.now());
      setStage("celebrate");
      onWinComplete(grade, level);
    },
    [sounds, level, grade, progress, settings.showSupplementary, onWinComplete]
  );

  return (
    <div className="h-full flex flex-col bg-white text-[#1E293B] overflow-hidden">
      {/* Static Game Header with Top-Right Listen Replay Button */}
      <header className="shrink-0 z-30 bg-white border-b border-[#E2E8F0] shadow-[0_4px_16px_-6px_rgba(15,23,42,0.08)] px-2.5 sm:px-3.5 py-1.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onExit}
          aria-label={tFor(settings.language, "back")}
          className="px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-[#4F84BF] hover:bg-[#4273AB] text-white font-bold text-[0.82em] sm:text-[0.84em] flex items-center gap-1.5 shrink-0 cursor-pointer sl-btn-clay"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span className="hidden min-[380px]:inline">{tFor(settings.language, "back")}</span>
        </button>

        <div className="min-w-0 flex-1 text-center px-1">
          <p className="text-[0.66em] sm:text-[0.7em] font-extrabold uppercase tracking-wider text-[#4F84BF] truncate">
            {getGradeLabel(grade, settings.language)} · {grade.streamCode}
          </p>
          <h1 className="text-[0.9em] sm:text-[0.98em] font-extrabold truncate text-[#1E293B]">{stageLabel}</h1>
        </div>

        <button
          type="button"
          onClick={() => replayFnRef.current?.()}
          aria-label={tFor(settings.language, "listen")}
          className="px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-[#4F84BF] hover:bg-[#4273AB] text-white font-bold text-[0.84em] flex items-center gap-1.5 shrink-0 cursor-pointer sl-btn-clay"
        >
          <Volume2 className={`w-4 h-4 shrink-0 ${voice.speaking ? "sl-pulse" : ""}`} />
          <span className="hidden sm:inline">{tFor(settings.language, "listen")}</span>
        </button>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden bg-white flex flex-col">
        <main
          className={`w-full flex flex-col ${
            stage === "play"
              ? "md:flex-1 md:min-h-full px-2.5 sm:px-4 lg:px-5 py-2.5 sm:py-3.5 lg:py-4 pb-6"
              : "min-h-full max-w-4xl mx-auto p-3 sm:p-4"
          }`}
        >
          {/* Stage 1: Picture Intro */}
          {stage === "intro" && (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-4">
              <div className="w-36 h-36 rounded-[28px] overflow-hidden bg-[#F2F7FC] border-2 border-[#CFE2F4] sl-card-clay flex items-center justify-center">
                <GradeMiniPicture gradeId={grade.id} className="w-full h-full rounded-none object-cover" />
              </div>
              <div className="space-y-1.5 max-w-md">
                <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[0.76em] font-extrabold bg-[#4F84BF] text-white sl-chip-blue">
                  {level.official ? tFor(settings.language, "official") : tFor(settings.language, "supplementary")}
                </span>
                <h2 className="text-2xl font-black tracking-tight text-[#1E293B]">{stageLabel}</h2>
                <p className="text-[0.94em] text-[#475569]">{grade.example}</p>
              </div>
              <div className="flex flex-wrap gap-3 justify-center">
                <button
                  type="button"
                  onClick={() => setStage("demo")}
                  className="px-5 py-2.5 rounded-2xl bg-[#F2F7FC] hover:bg-[#E2EEF9] border border-[#CFE2F4] text-[#3E6EA6] font-extrabold text-[0.94em] flex items-center gap-2 cursor-pointer sl-btn-clay"
                >
                  <Eye className="w-4 h-4" />
                  {tFor(settings.language, "demoLabel")}
                </button>
                <button
                  type="button"
                  onClick={() => setStage("play")}
                  className="px-6 py-2.5 rounded-2xl bg-[#4F84BF] text-white font-extrabold text-[0.94em] flex items-center gap-2 cursor-pointer sl-btn-clay hover:bg-[#4273AB]"
                >
                  <Play className="w-4 h-4" />
                  {tFor(settings.language, "start")}
                </button>
              </div>
            </div>
          )}

          {/* Stage 2: Calm Guided Demo */}
          {stage === "demo" && (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-6 py-6">
              <div className="max-w-lg w-full rounded-[30px] bg-white border border-[#E2E8F0] p-7 sl-card-clay space-y-5">
                <div className="flex items-center justify-center gap-6">
                  <div className={`w-20 h-20 rounded-2xl bg-white border border-[#E2E8F0] sl-card-clay p-2 ${!settings.reducedMotion ? "sl-hop" : ""}`}>
                    <SmartAsset name="apple.webp" alt="Example" className="w-full h-full object-contain" customArt={customArt} />
                  </div>
                  <ArrowRight className={`w-8 h-8 text-[#4F84BF] ${!settings.reducedMotion ? "sl-swish" : ""}`} />
                  <div className={`w-24 h-20 ${!settings.reducedMotion ? "sl-basket-hover" : ""}`}>
                    <SmartAsset name="basket-red.webp" alt="Basket" className="w-full h-full object-contain" customArt={customArt} />
                  </div>
                </div>
                <p className="font-bold text-[1.05em] text-[#1E293B]">
                  {tFor(settings.language, "demoHint")}
                </p>
                <button
                  type="button"
                  onClick={() => setStage("play")}
                  className="px-8 py-3.5 rounded-2xl bg-[#4F84BF] hover:bg-[#4273AB] text-white font-extrabold cursor-pointer sl-btn-clay"
                >
                  {tFor(settings.language, "start")}
                </button>
              </div>
            </div>
          )}

          {/* Stage 3–4: Interactive Gameplay (Coach Rail on Left, Full-Viewport Game Board) */}
          {stage === "play" && (
            <GameCoachContext.Provider value={coachCtxValue}>
              <div className="w-full md:flex-1 md:min-h-0 flex flex-col md:flex-row gap-3 sm:gap-4 lg:gap-5 items-stretch">
                <GameCoachPanel
                  coach={coach}
                  onHint={() => coachHintRef.current?.()}
                  reducedMotion={settings.reducedMotion}
                  language={settings.language}
                  customArt={customArt}
                />
                <div className="md:flex-1 min-w-0 md:min-h-0 flex flex-col bg-white rounded-[22px] sm:rounded-[30px] border border-[#E2E8F0] p-3 sm:p-5 lg:p-6 sl-card-clay">
                  {grade.id === "kg" && (
                    <KGColourGardenGame level={level} settings={settings} voice={voice} sounds={sounds} onWin={handleWin} customArt={customArt} />
                  )}
                  {grade.id === "g1" && (
                    <Grade1ShapeDetectiveGame level={level} settings={settings} voice={voice} sounds={sounds} onWin={handleWin} customArt={customArt} />
                  )}
                  {grade.id === "g2" && (
                    <Grade2FruitMarketGame level={level} settings={settings} voice={voice} sounds={sounds} onWin={handleWin} customArt={customArt} />
                  )}
                  {grade.id === "g3" && (
                    <Grade3NumberAdventureGame level={level} settings={settings} voice={voice} sounds={sounds} onWin={handleWin} customArt={customArt} />
                  )}
                  {grade.id === "g4" && (
                    <Grade4FruitSurveyGame level={level} settings={settings} sounds={sounds} onWin={handleWin} customArt={customArt} />
                  )}
                  {grade.id === "g5" && (
                    <Grade5GraphBuilderGame level={level} settings={settings} sounds={sounds} onWin={handleWin} customArt={customArt} />
                  )}
                </div>
              </div>
            </GameCoachContext.Provider>
          )}

          {/* Idle-preloaded, GPU-prewarmed 3D Plant Reward (0ms game open + 0ms reveal on win!) */}
          {mountPlant && (
          <div
            className={
              stage === "celebrate"
                ? "relative z-20 flex-1 rounded-[26px] sm:rounded-[32px] border border-[#E2E8F0] sl-card-clay overflow-hidden flex flex-col items-center justify-center text-center gap-3 p-3.5 sm:p-5 min-h-[420px] sm:min-h-[520px]"
                : "pointer-events-none opacity-0 fixed -left-[2400px] top-0 w-[640px] h-[340px] -z-10 overflow-hidden"
            }
            style={
              stage === "celebrate"
                ? { background: "linear-gradient(180deg, #FFFFFF 0%, #F4F9FE 58%, #FFFDF5 100%)" }
                : undefined
            }
            aria-hidden={stage !== "celebrate"}
          >
            {stage === "celebrate" && (
              <PhysicsCelebrationCanvas
                theme={level.theme || "petals"}
                active
                reducedMotion={settings.reducedMotion}
                burstNonce={cheerBurst}
              />
            )}

            <div className="relative z-10 flex flex-col items-center gap-3 max-w-3xl w-full">
              {/* Live 3D Plant Growth Animation (preloaded quietly during play!) */}
              <div
                className={
                  stage === "celebrate"
                    ? "w-full h-[230px] sm:h-[320px] lg:h-[370px] rounded-[22px] sm:rounded-[26px] overflow-hidden border border-[#DCE8F2] sl-card-clay"
                    : "w-[640px] h-[340px]"
                }
              >
                <PlantGrowthToy
                  stage={celebrationPlant?.toStage || preloadedPlant.fromStage}
                  startFromStage={celebrationPlant?.fromStage ?? preloadedPlant.fromStage}
                  paused={stage !== "celebrate"}
                  autoCelebrate
                  celebrateTrigger={plantReplayNonce}
                  disableSpeech
                  showControls={false}
                  reducedMotion={settings.reducedMotion}
                  audioEnabled={settings.audioEnabled}
                  language={settings.language}
                  onCelebrated={(st) => onPlantGrown?.(grade.id, st)}
                />
              </div>

              {stage === "celebrate" && (
                <>
                  {/* Warm Heartfelt Personalized Praise */}
                  <h2 className="text-2xl sm:text-3xl font-black text-[#365980] tracking-tight">
                    {tFor(settings.language, "hooray")}, {name}!
                  </h2>
                  <p className="max-w-lg text-[0.98em] font-bold text-[#334155] leading-relaxed">
                    {winLine || tFor(settings.language, "greatJob")}
                  </p>

                  {/* Joyful Action Row */}
                  <div className="flex flex-wrap gap-2.5 justify-center pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        sounds.celebrate();
                        setCheerBurst(Date.now());
                        setPlantReplayNonce(Date.now());
                        voice.speak(
                          `${tFor(settings.language, "hooray")} ${name}! ${tFor(settings.language, "greatJob")}`,
                          undefined,
                          "cheer-generic"
                        );
                      }}
                      className="px-5 py-2.5 rounded-2xl bg-[#F2F7FC] hover:bg-[#E2EEF9] border border-[#CFE2F4] text-[#3E6EA6] font-bold flex items-center gap-1.5 cursor-pointer sl-btn-clay"
                    >
                      <Star className="w-4 h-4" />
                      {tFor(settings.language, "cheerAgain")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setStage("play")}
                      className="px-5 py-2.5 rounded-2xl bg-[#F2F7FC] hover:bg-[#E2EEF9] border border-[#CFE2F4] text-[#3E6EA6] font-bold flex items-center gap-1.5 cursor-pointer sl-btn-clay"
                    >
                      <RotateCcw className="w-4 h-4" />
                      {tFor(settings.language, "playAgain")}
                    </button>
                    {nextLevel && onNextLevel && (
                      <button
                        type="button"
                        onClick={() => onNextLevel(nextLevel)}
                        className="px-6 py-2.5 rounded-2xl bg-[#4F84BF] hover:bg-[#4273AB] text-white font-extrabold flex items-center gap-1.5 cursor-pointer sl-btn-clay"
                      >
                        <ArrowRight className="w-5 h-5" />
                        Next Level
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onExit}
                      className="px-6 py-2.5 rounded-2xl bg-[#5CA86E] hover:bg-[#4C945D] text-white font-extrabold flex items-center gap-1.5 cursor-pointer sl-btn-clay"
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      {tFor(settings.language, "next")}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
          )}
        </main>
      </div>
    </div>
  );
}

/* ============================================================================
 * 13. MAIN APP SCREENS (Home, Lessons, Art Studio, Parent Hub, Settings)
 * ========================================================================== */
function HomeScreen({ session, settings, progress, voice, owlWaving, onOwlClick, onStartGame, onNavigate, customArt }) {
  const lang = settings.language;
  const studentGrade = session?.role === "student" && session?.gradeId
    ? GRADE_COURSES.find((g) => g.id === session.gradeId) || GRADE_COURSES[0]
    : null;
  const activeGrade = studentGrade || GRADE_COURSES.find((g) => g.id === progress.lastPlayed?.gradeId) || GRADE_COURSES[0];
  const visibleLevels = settings.showSupplementary
    ? activeGrade.levels
    : activeGrade.levels.filter((l) => l.official);
  const activeLevel =
    visibleLevels.find((l) => !progress.completedLevels[l.id]) ||
    visibleLevels.find((l) => l.id === progress.lastPlayed?.levelId) ||
    visibleLevels[0] ||
    activeGrade.levels[0];
  const doneInActiveGrade = activeGrade.levels.filter((l) => Boolean(progress.completedLevels[l.id])).length;

  const studentDisplay =
    session?.displayName ||
    (studentGrade ? `${getGradeLabel(studentGrade, lang)} ${tFor(lang, "explorer")}` : "");
  const greetingText = studentGrade
    ? `${tFor(lang, "hello").split(",")[0]}, ${studentDisplay}!`
    : tFor(lang, "hello");

  return (
    <div className="space-y-4">
      {/* Header matching attached layout (calm pastel blue accents on clean white) */}
      <header className="flex items-start justify-between gap-3">
        <div className="space-y-0.5 min-w-0 flex-1">
          <p className="text-[0.72em] font-extrabold tracking-[0.12em] text-[#4F84BF] uppercase">
            {tFor(lang, "eyebrow")}
          </p>
          <h1 className="text-[1.42em] sm:text-[1.66em] font-black text-[#1E293B] tracking-tight leading-snug break-words">
            {greetingText}
          </h1>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => voice.speak(greetingText, undefined, "welcome")}
            aria-label={tFor(lang, "listen")}
            className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#4F84BF] hover:bg-[#4273AB] text-white font-bold text-[0.82em] whitespace-nowrap cursor-pointer sl-btn-clay"
          >
            <Volume2 className="w-4 h-4 shrink-0" />
            <span>{tFor(lang, "listen")}</span>
          </button>

          <button
            type="button"
            onClick={onOwlClick}
            aria-label="Owl"
            className="w-[68px] h-[68px] sm:w-[76px] sm:h-[76px] rounded-[22px] bg-gradient-to-b from-[#F4F9FF] to-white border border-[#DCE8F2] p-1 shrink-0 sl-card-clay hover:border-[#B3D2EF] transition-colors cursor-pointer"
          >
            <SmartAsset
              name="owl.webp"
              alt="Owl"
              customArt={customArt}
              waving={owlWaving}
              speaking={voice.speaking}
              reducedMotion={settings.reducedMotion}
              className="w-full h-full"
            />
          </button>
        </div>
      </header>

      {/* Continue your adventure */}
      <ClayTiltCard
        onClick={() => onStartGame(activeGrade, activeLevel)}
        className="rounded-[22px] bg-white border border-[#E2E8F0] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 cursor-pointer hover:bg-[#F8FAFC] transition-colors"
      >
        <div className="space-y-1.5 min-w-0 flex-1">
          <p className="text-[0.8em] font-bold text-[#4F84BF]">{tFor(lang, "continueTitle")}</p>
          <h2 className="text-[1.2em] sm:text-[1.34em] font-black text-[#1E293B] leading-snug break-words">
            {getLevelTitle(activeLevel, lang)}
          </h2>
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-[#4F84BF] text-white text-[0.74em] font-extrabold whitespace-nowrap sl-chip-blue">
              {activeGrade.streamCode} · {getGradeLabel(activeGrade, lang)}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNavigate("progress");
              }}
              className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-[#F0FDF4] hover:bg-[#DCFCE7] border border-[#BBF7D0] text-[#15803D] text-[0.74em] font-extrabold whitespace-nowrap cursor-pointer transition-colors"
            >
              <Sprout className="w-3.5 h-3.5" />
              {doneInActiveGrade}/{activeGrade.levels.length} {tFor(lang, "done")}
            </button>
          </div>
        </div>
        <div className="w-full sm:w-36 aspect-[4/3] sm:shrink-0 max-w-[172px] self-center rounded-2xl overflow-hidden sl-card-clay bg-[#F2F7FC] border border-[#E2E8F0]">
          <img
            src={GRADE_THUMBNAILS[activeGrade.id] || GRADE_THUMBNAILS.kg}
            alt={activeGrade.title}
            className="w-full h-full object-cover"
            draggable={false}
          />
        </div>
      </ClayTiltCard>

      {/* Grade-scoped Student Games OR Global Category Cards */}
      {studentGrade ? (
        <section className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[1.06em] font-extrabold text-[#1E293B]">
              {getGradeLabel(studentGrade, lang)} {tFor(lang, "games")} · {getGradeTitle(studentGrade, lang)}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("lessons")}
              className="text-[0.8em] font-extrabold text-[#4F84BF] hover:text-[#3E6EA6] flex items-center gap-1 cursor-pointer"
            >
              {tFor(lang, "viewLessons")} <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 items-stretch">
            {visibleLevels.map((lv, lvIdx) => {
              const done = Boolean(progress.completedLevels[lv.id]);
              return (
                <ClayTiltCard
                  key={lv.id}
                  onClick={() => onStartGame(studentGrade, lv)}
                  className="h-full rounded-[20px] bg-white border border-[#E2E8F0] p-3 gap-2.5 cursor-pointer hover:bg-[#F8FAFC] transition-colors flex flex-col justify-between"
                >
                  <div className="w-full aspect-[16/10] max-h-[190px] rounded-[14px] overflow-hidden bg-[#F2F7FC] border border-[#E2E8F0]">
                    <img
                      src={getLevelThumbnail(studentGrade.id, lvIdx)}
                      alt={lv.title}
                      className="w-full h-full object-cover"
                      draggable={false}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <div className="min-w-0">
                      <h3 className="text-[0.94em] font-black text-[#1E293B] leading-snug">
                        {getLevelTitle(lv, lang)}
                      </h3>
                      <span className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[0.68em] font-extrabold ${
                        done ? "bg-[#5CA86E] text-white" : "bg-[#F2F7FC] border border-[#CFE2F4] text-[#3E6EA6]"
                      }`}>
                        {done ? tFor(lang, "completed") : lv.official ? "C-8.1" : tFor(lang, "supplementary")}
                      </span>
                    </div>
                    <span className="w-8 h-8 shrink-0 rounded-full bg-[#4F84BF] text-white flex items-center justify-center sl-chip-blue">
                      {done ? <Check className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </span>
                  </div>
                </ClayTiltCard>
              );
            })}
          </div>
        </section>
      ) : (
        <>
          <section className="space-y-2.5">
            <h2 className="text-[1.06em] font-extrabold text-[#1E293B]">{tFor(lang, "chooseTitle")}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-stretch">
              <ClayTiltCard
                onClick={() => onNavigate("lessons")}
                className="h-full rounded-[22px] bg-white border border-[#E2E8F0] p-3.5 gap-3 cursor-pointer hover:bg-[#F8FAFC] transition-colors flex flex-col justify-between"
              >
                <div className="w-full aspect-[16/9] rounded-[14px] overflow-hidden bg-[#F2F7FC] border border-[#E2E8F0]">
                  <SmartAsset name="card-sorting.webp" alt="Sorting games" className="w-full h-full object-cover" customArt={customArt} />
                </div>
                <div className="flex items-center justify-between gap-2 px-1">
                  <h3 className="text-[0.96em] font-black text-[#1E293B] leading-snug min-w-0">{tFor(lang, "sortingGames")}</h3>
                  <span className="w-8 h-8 shrink-0 rounded-full bg-[#4F84BF] text-white flex items-center justify-center sl-chip-blue">
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </div>
              </ClayTiltCard>

              <ClayTiltCard
                onClick={() => onStartGame(GRADE_COURSES[3], GRADE_COURSES[3].levels[0])}
                className="h-full rounded-[22px] bg-white border border-[#E2E8F0] p-3.5 gap-3 cursor-pointer hover:bg-[#F8FAFC] transition-colors flex flex-col justify-between"
              >
                <div className="w-full aspect-[16/9] rounded-[14px] overflow-hidden bg-[#FAF6F2] border border-[#E2E8F0]">
                  <SmartAsset name="card-numbers.webp" alt="Number games" className="w-full h-full object-cover" customArt={customArt} />
                </div>
                <div className="flex items-center justify-between gap-2 px-1">
                  <h3 className="text-[0.96em] font-black text-[#1E293B] leading-snug min-w-0">{tFor(lang, "numberGames")}</h3>
                  <span className="w-8 h-8 shrink-0 rounded-full bg-[#4F84BF] text-white flex items-center justify-center sl-chip-blue">
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </div>
              </ClayTiltCard>

              <ClayTiltCard
                onClick={() => onStartGame(GRADE_COURSES[4], GRADE_COURSES[4].levels[0])}
                className="h-full rounded-[22px] bg-white border border-[#E2E8F0] p-3.5 gap-3 cursor-pointer hover:bg-[#F8FAFC] transition-colors flex flex-col justify-between"
              >
                <div className="w-full aspect-[16/9] rounded-[14px] overflow-hidden bg-[#F4F8F2] border border-[#E2E8F0]">
                  <SmartAsset name="card-data.webp" alt="Data and graphs" className="w-full h-full object-cover" customArt={customArt} />
                </div>
                <div className="flex items-center justify-between gap-2 px-1">
                  <h3 className="text-[0.96em] font-black text-[#1E293B] leading-snug min-w-0">{tFor(lang, "dataGames")}</h3>
                  <span className="w-8 h-8 shrink-0 rounded-full bg-[#4F84BF] text-white flex items-center justify-center sl-chip-blue">
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </div>
              </ClayTiltCard>
            </div>
          </section>

          {/* Quick Grade Launcher Strip (KG to Grade 5 with 3D thumbnails) */}
          <section className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 items-stretch">
            {GRADE_COURSES.map((g) => {
              const done = g.levels.filter((l) => Boolean(progress.completedLevels[l.id])).length;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onStartGame(g, g.levels[0])}
                  className="h-full rounded-[18px] p-2.5 bg-white border border-[#E2E8F0] sl-card-clay text-center flex flex-col items-center justify-between gap-2 transition-colors cursor-pointer hover:bg-[#F2F7FC] hover:border-[#B3D2EF]"
                >
                  <div className="w-full aspect-square rounded-xl overflow-hidden bg-[#F2F7FC] border border-[#E2E8F0]">
                    <GradeMiniPicture gradeId={g.id} className="w-full h-full rounded-none object-cover" />
                  </div>
                  <p className="font-extrabold text-[0.82em] text-[#1E293B] leading-snug">
                    {getGradeTitle(g, lang)}
                  </p>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#4F84BF] text-white text-[0.68em] font-bold whitespace-nowrap sl-chip-blue">
                    {getGradeLabel(g, lang)} · {done}/{g.levels.length}
                  </span>
                </button>
              );
            })}
          </section>
        </>
      )}
    </div>
  );
}

function LessonsScreen({ session, settings, progress, onStartGame }) {
  const lang = settings.language;
  const studentGrade = session?.role === "student" && session?.gradeId
    ? GRADE_COURSES.find((g) => g.id === session.gradeId) || GRADE_COURSES[0]
    : null;
  const displayedGrades = studentGrade ? [studentGrade] : GRADE_COURSES;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-black text-[#1E293B]">
          {studentGrade ? `${getGradeLabel(studentGrade, lang)} · ${tFor(lang, "lessons")}` : tFor(lang, "lessons")}
        </h1>
        <span className="px-3 py-1 rounded-full bg-[#4F84BF] text-white text-[0.76em] font-extrabold whitespace-nowrap sl-chip-blue">
          {studentGrade ? `${studentGrade.streamCode} · ${getGradeLabel(studentGrade, lang)}` : "NCF-FS C-8.1 · KG–5"}
        </span>
      </div>

      <div className={`grid grid-cols-1 ${studentGrade ? "max-w-3xl" : "lg:grid-cols-2"} gap-4 items-stretch`}>
        {displayedGrades.map((g) => {
          const levels = settings.showSupplementary ? g.levels : g.levels.filter((l) => l.official);
          return (
            <div key={g.id} className="h-full rounded-[22px] bg-white border border-[#E2E8F0] p-4 space-y-3 sl-card-clay flex flex-col">
              <div className="flex items-center gap-3.5">
                <div className="w-16 h-16 rounded-2xl overflow-hidden bg-[#F2F7FC] border border-[#E2E8F0] sl-card-clay shrink-0">
                  <GradeMiniPicture gradeId={g.id} className="w-full h-full rounded-none object-cover" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[0.72em] font-extrabold uppercase tracking-wider text-[#4F84BF]">
                    {getGradeLabel(g, lang)} · {g.streamCode}
                  </span>
                  <h2 className="text-[1.12em] font-black text-[#1E293B] leading-snug break-words">
                    {getGradeTitle(g, lang)}
                  </h2>
                </div>
              </div>

              <div className="space-y-2 flex-1">
                {levels.map((lv) => {
                  const done = Boolean(progress.completedLevels[lv.id]);
                  return (
                    <button
                      key={lv.id}
                      type="button"
                      onClick={() => onStartGame(g, lv)}
                      className="w-full rounded-xl bg-white border border-[#CFE2F4] p-2.5 flex items-center justify-between gap-2.5 cursor-pointer hover:bg-[#F2F7FC] transition-colors sl-card-clay text-left"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 sl-chip-blue ${done ? "bg-[#4F84BF] text-white" : "bg-[#E2EEF9] text-[#3E6EA6]"}`}>
                          {done ? <Check className="w-4 h-4" /> : <Play className="w-3.5 h-3.5" />}
                        </div>
                        <span className="font-bold text-[0.88em] text-[#1E293B] leading-snug break-words">
                          {getLevelTitle(lv, lang)}
                        </span>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[0.68em] font-extrabold shrink-0 whitespace-nowrap sl-chip-blue ${lv.official ? "bg-[#4F84BF] text-white" : "bg-[#F2F7FC] border border-[#CFE2F4] text-[#3E6EA6]"}`}>
                        {lv.official ? "C-8.1" : tFor(lang, "supplementary")}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ProgressScreen({
  session,
  settings,
  progress,
  lastSeenStage,
  onSeenStage,
}) {
  const studentGrade =
    session?.role === "student" && session?.gradeId
      ? GRADE_COURSES.find((g) => g.id === session.gradeId) || GRADE_COURSES[0]
      : null;

  const levels = useMemo(() => {
    const grades = studentGrade ? [studentGrade] : GRADE_COURSES;
    return grades.flatMap((g) =>
      settings.showSupplementary ? g.levels : g.levels.filter((l) => l.official)
    );
  }, [studentGrade, settings.showSupplementary]);

  const totalCount = Math.max(1, levels.length);
  const doneCount = levels.filter((lv) => Boolean(progress.completedLevels[lv.id])).length;
  const plantStage = computePlantStage(doneCount, totalCount);
  const gradeKey = studentGrade?.id || "all";
  const shouldCelebrateGrowth =
    lastSeenStage !== undefined && plantStage > lastSeenStage;

  useEffect(() => {
    if (lastSeenStage === undefined || plantStage < lastSeenStage) {
      onSeenStage(gradeKey, plantStage);
    }
  }, [gradeKey, plantStage, lastSeenStage, onSeenStage]);

  return (
    <div className="flex-1 min-h-0 h-full w-full">
      <PlantGrowthToy
        stage={plantStage}
        reducedMotion={settings.reducedMotion}
        audioEnabled={settings.audioEnabled}
        language={settings.language}
        shouldCelebrateGrowth={shouldCelebrateGrowth}
        onCelebrated={(st) => onSeenStage(gradeKey, st)}
      />
    </div>
  );
}

/* Teacher Section: Add Students, Assign Grades, Set ID/Password & View Progress */
function ParentHubScreen({
  settings,
  students = [],
  studentProgressMap = {},
  syncMode = "local",
  syncError = "",
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
}) {
  const [newName, setNewName] = useState("");
  const [newGradeId, setNewGradeId] = useState("kg");
  const [newId, setNewId] = useState("");
  const [newPass, setNewPass] = useState("");
  const [showNewPass, setShowNewPass] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  const [revealedPass, setRevealedPass] = useState({});
  const [editingUid, setEditingUid] = useState(null);
  const [editDraft, setEditDraft] = useState({ displayName: "", gradeId: "kg", id: "", password: "" });
  const [editError, setEditError] = useState("");
  const [confirmDeleteUid, setConfirmDeleteUid] = useState(null);
  const [selectedProgressUid, setSelectedProgressUid] = useState(null);

  const selectedStudent = students.find((s) => s.uid === selectedProgressUid) || null;
  const selectedGrade = selectedStudent
    ? GRADE_COURSES.find((g) => g.id === selectedStudent.gradeId) || GRADE_COURSES[0]
    : null;
  const selectedProgress = selectedStudent
    ? studentProgressMap[selectedStudent.uid] || DEFAULT_PROGRESS
    : DEFAULT_PROGRESS;
  const selectedLevels = selectedGrade
    ? settings.showSupplementary
      ? selectedGrade.levels
      : selectedGrade.levels.filter((l) => l.official)
    : [];
  const selectedDoneCount = selectedLevels.filter((lv) =>
    Boolean(selectedProgress.completedLevels?.[lv.id])
  ).length;
  const selectedTotalCount = Math.max(1, selectedLevels.length);
  const selectedPct = Math.round((selectedDoneCount / selectedTotalCount) * 100);
  const selectedPlantStage = computePlantStage(selectedDoneCount, selectedTotalCount);

  const hasDuplicateId = (candidateId, ignoreUid = null) => {
    const upper = candidateId.trim().toUpperCase();
    if (upper === DEMO_ACCOUNTS.teacher.id.toUpperCase()) return true;
    return students.some(
      (s) => s.uid !== ignoreUid && s.id.trim().toUpperCase() === upper
    );
  };

  const handleCreateStudent = (e) => {
    e.preventDefault();
    const displayName = newName.trim();
    const id = newId.trim();
    const password = newPass.trim();
    if (!displayName) {
      setFormError("Please enter the student's name.");
      setFormSuccess("");
      return;
    }
    if (!id) {
      setFormError("Please enter a Student ID.");
      setFormSuccess("");
      return;
    }
    if (!password) {
      setFormError("Please enter a password.");
      setFormSuccess("");
      return;
    }
    if (hasDuplicateId(id)) {
      setFormError(`ID "${id}" is already in use. Choose a unique Student ID.`);
      setFormSuccess("");
      return;
    }

    const gradeObj = GRADE_COURSES.find((g) => g.id === newGradeId) || GRADE_COURSES[0];
    onAddStudent({
      uid: `stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: "student",
      gradeId: gradeObj.id,
      gradeLabel: gradeObj.gradeLabel,
      id,
      password,
      displayName,
      badge: makeStudentBadge(gradeObj.id),
    });
    setNewName("");
    setNewId("");
    setNewPass("");
    setShowNewPass(false);
    setFormError("");
    setFormSuccess(`Added ${displayName} (${gradeObj.gradeLabel}).`);
  };

  const startEditing = (st) => {
    setEditingUid(st.uid);
    setEditDraft({
      displayName: st.displayName,
      gradeId: st.gradeId,
      id: st.id,
      password: st.password,
    });
    setEditError("");
    setConfirmDeleteUid(null);
  };

  const saveEditing = (uid) => {
    const displayName = editDraft.displayName.trim();
    const id = editDraft.id.trim();
    const password = editDraft.password.trim();
    if (!displayName || !id || !password) {
      setEditError("Name, ID, and Password are required.");
      return;
    }
    if (hasDuplicateId(id, uid)) {
      setEditError(`ID "${id}" is already in use. Choose a unique Student ID.`);
      return;
    }
    const gradeObj = GRADE_COURSES.find((g) => g.id === editDraft.gradeId) || GRADE_COURSES[0];
    onUpdateStudent(uid, {
      displayName,
      gradeId: gradeObj.id,
      gradeLabel: gradeObj.gradeLabel,
      id,
      password,
      badge: makeStudentBadge(gradeObj.id),
    });
    setEditingUid(null);
    setEditError("");
  };

  const handleQuickGradeChange = (st, gradeId) => {
    const gradeObj = GRADE_COURSES.find((g) => g.id === gradeId) || GRADE_COURSES[0];
    onUpdateStudent(st.uid, {
      gradeId: gradeObj.id,
      gradeLabel: gradeObj.gradeLabel,
      badge: makeStudentBadge(gradeObj.id),
    });
  };

  return (
    <div className="space-y-4">
      {/* Add Student Form */}
      <section className="rounded-[24px] bg-white border border-[#E2E8F0] p-4 sm:p-5 space-y-3.5 sl-card-clay">
        <h1 className="font-black text-[1.12em] text-[#1E293B] flex items-center gap-2">
          <Plus className="w-5 h-5 text-[#4F84BF]" />
          Add Student
        </h1>
        {syncMode === "local" && syncError && (
          <p className="text-[0.74em] font-bold text-[#9A3412] bg-[#FFF7ED] border border-[#FED7AA] rounded-xl px-3 py-2">
            Cloud sync notice: {syncError}
          </p>
        )}

        <form onSubmit={handleCreateStudent} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label className="block text-[0.76em] font-extrabold text-[#365980]">
                Student Name
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                  setFormError("");
                  setFormSuccess("");
                }}
                placeholder="e.g. Anu"
                className="w-full rounded-xl bg-white border-2 border-[#CFE2F4] focus:border-[#4F84BF] px-3 py-2 text-[0.86em] font-bold text-[#1E293B] outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[0.76em] font-extrabold text-[#365980]">
                Grade
              </label>
              <select
                value={newGradeId}
                onChange={(e) => setNewGradeId(e.target.value)}
                className="w-full rounded-xl bg-white border-2 border-[#CFE2F4] focus:border-[#4F84BF] px-3 py-2 text-[0.86em] font-bold text-[#1E293B] outline-none"
              >
                {GRADE_COURSES.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.gradeLabel}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[0.76em] font-extrabold text-[#365980]">
                Student ID
              </label>
              <input
                type="text"
                value={newId}
                onChange={(e) => {
                  setNewId(e.target.value);
                  setFormError("");
                  setFormSuccess("");
                }}
                placeholder="e.g. ANU-2026"
                className="w-full rounded-xl bg-white border-2 border-[#CFE2F4] focus:border-[#4F84BF] px-3 py-2 text-[0.86em] font-bold text-[#1E293B] outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[0.76em] font-extrabold text-[#365980]">
                Password
              </label>
              <div className="relative">
                <input
                  type={showNewPass ? "text" : "password"}
                  value={newPass}
                  onChange={(e) => {
                    setNewPass(e.target.value);
                    setFormError("");
                    setFormSuccess("");
                  }}
                  placeholder="Set password"
                  className="w-full rounded-xl bg-white border-2 border-[#CFE2F4] focus:border-[#4F84BF] pl-3 pr-9 py-2 text-[0.86em] font-bold text-[#1E293B] outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPass((v) => !v)}
                  aria-label={showNewPass ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#4F84BF] hover:bg-[#F2F7FC] cursor-pointer"
                >
                  {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          {formError && (
            <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-[0.78em] font-bold text-[#B91C1C] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}
          {formSuccess && (
            <div className="rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] px-3 py-2 text-[0.78em] font-bold text-[#15803D] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{formSuccess}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#4F84BF] hover:bg-[#4273AB] text-white font-extrabold text-[0.86em] flex items-center gap-1.5 cursor-pointer sl-btn-clay"
            >
              <Plus className="w-4 h-4" />
              Add Student
            </button>
          </div>
        </form>
      </section>

      {/* Selected Student Progress Drawer/Panel */}
      {selectedStudent && selectedGrade && (
        <section className="rounded-[24px] bg-white border-2 border-[#B3D2EF] p-4 sm:p-5 space-y-4 sl-card-clay">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <h2 className="font-black text-[1.1em] text-[#1E293B] truncate">
                {selectedStudent.displayName} — Progress
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-[#4F84BF] text-white text-[0.72em] font-extrabold sl-chip-blue">
                {selectedGrade.gradeLabel}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F2F7FC] border border-[#CFE2F4] text-[#3E6EA6] text-[0.72em] font-bold">
                ID: {selectedStudent.id}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedProgressUid(null)}
              aria-label="Close student progress"
              className="p-2 rounded-xl bg-[#F2F7FC] hover:bg-[#E2EEF9] border border-[#CFE2F4] text-[#3E6EA6] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-5 h-[240px] sm:h-[270px] rounded-[20px] overflow-hidden border border-[#DCE8F2]">
              <PlantGrowthToy
                key={selectedStudent.uid}
                stage={selectedPlantStage}
                showControls={false}
                disableSpeech
                reducedMotion={settings.reducedMotion}
                audioEnabled={false}
              />
            </div>

            <div className="lg:col-span-7 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[0.84em] font-extrabold text-[#365980]">
                  <span>
                    {selectedDoneCount}/{selectedTotalCount} levels completed
                  </span>
                  <span>{selectedPct}%</span>
                </div>
                <div className="w-full h-3 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(4, selectedPct)}%`,
                      background: "linear-gradient(90deg, #22C55E 0%, #16A34A 100%)",
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {selectedLevels.map((lv) => {
                  const done = Boolean(selectedProgress.completedLevels?.[lv.id]);
                  return (
                    <div
                      key={lv.id}
                      className={`rounded-2xl border p-3 flex items-center gap-2.5 ${
                        done
                          ? "bg-[#F0FDF4] border-[#BBF7D0]"
                          : "bg-[#F8FBFF] border-[#E2E8F0]"
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                          done
                            ? "bg-[#16A34A] text-white"
                            : "bg-white border border-[#CFE2F4] text-[#94A3B8]"
                        }`}
                      >
                        {done ? <Check className="w-4 h-4" /> : <Minus className="w-3.5 h-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <p className="font-extrabold text-[0.82em] text-[#1E293B] truncate">
                          {lv.title}
                        </p>
                        <p className="text-[0.68em] font-bold text-[#64748B]">
                          {done ? "Completed" : "Not started"}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Students List */}
      <section className="rounded-[24px] bg-white border border-[#E2E8F0] p-4 sm:p-5 space-y-3 sl-card-clay">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-black text-[1.06em] text-[#1E293B] flex items-center gap-2">
            <Users className="w-5 h-5 text-[#4F84BF]" />
            Students
          </h2>
          <span className="px-2.5 py-0.5 rounded-full bg-[#F2F7FC] border border-[#CFE2F4] text-[#3E6EA6] text-[0.74em] font-extrabold">
            {students.length}
          </span>
        </div>

        {students.length === 0 ? (
          <p className="rounded-2xl bg-[#F8FBFF] border border-[#E2E8F0] p-4 text-[0.86em] font-bold text-[#64748B] text-center">
            No students yet. Add your first student above.
          </p>
        ) : (
          <div className="space-y-2.5">
            {students.map((st) => {
              const isEditing = editingUid === st.uid;
              const isRevealed = Boolean(revealedPass[st.uid]);
              const isViewingProgress = selectedProgressUid === st.uid;

              if (isEditing) {
                return (
                  <div
                    key={st.uid}
                    className="rounded-2xl bg-[#F2F7FC] border-2 border-[#4F84BF] p-3.5 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <input
                        type="text"
                        value={editDraft.displayName}
                        onChange={(e) => {
                          setEditDraft((d) => ({ ...d, displayName: e.target.value }));
                          setEditError("");
                        }}
                        placeholder="Student Name"
                        aria-label="Edit student name"
                        className="rounded-xl bg-white border border-[#CFE2F4] focus:border-[#4F84BF] px-3 py-2 text-[0.84em] font-bold text-[#1E293B] outline-none"
                      />
                      <select
                        value={editDraft.gradeId}
                        onChange={(e) => setEditDraft((d) => ({ ...d, gradeId: e.target.value }))}
                        aria-label="Edit student grade"
                        className="rounded-xl bg-white border border-[#CFE2F4] focus:border-[#4F84BF] px-3 py-2 text-[0.84em] font-bold text-[#1E293B] outline-none"
                      >
                        {GRADE_COURSES.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.gradeLabel}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={editDraft.id}
                        onChange={(e) => {
                          setEditDraft((d) => ({ ...d, id: e.target.value }));
                          setEditError("");
                        }}
                        placeholder="Student ID"
                        aria-label="Edit student ID"
                        className="rounded-xl bg-white border border-[#CFE2F4] focus:border-[#4F84BF] px-3 py-2 text-[0.84em] font-bold text-[#1E293B] outline-none"
                      />
                      <input
                        type="text"
                        value={editDraft.password}
                        onChange={(e) => {
                          setEditDraft((d) => ({ ...d, password: e.target.value }));
                          setEditError("");
                        }}
                        placeholder="Password"
                        aria-label="Edit student password"
                        className="rounded-xl bg-white border border-[#CFE2F4] focus:border-[#4F84BF] px-3 py-2 text-[0.84em] font-bold text-[#1E293B] outline-none"
                      />
                    </div>
                    {editError && (
                      <p className="text-[0.76em] font-bold text-[#B91C1C]">{editError}</p>
                    )}
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingUid(null);
                          setEditError("");
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-white border border-[#CFE2F4] text-[#3E6EA6] font-bold text-[0.8em] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEditing(st.uid)}
                        className="px-4 py-1.5 rounded-xl bg-[#4F84BF] hover:bg-[#4273AB] text-white font-extrabold text-[0.8em] flex items-center gap-1 cursor-pointer sl-btn-clay"
                      >
                        <Check className="w-4 h-4" />
                        Save
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={st.uid}
                  className={`rounded-2xl border p-3.5 sm:p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3 transition-colors ${
                    isViewingProgress
                      ? "bg-[#EBF4FC] border-[#4F84BF]"
                      : "bg-[#F8FBFF] border-[#E2E8F0]"
                  }`}
                >
                  {/* Left: Student Name + Credentials */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedProgressUid((prev) => (prev === st.uid ? null : st.uid))
                      }
                      className="font-black text-[0.98em] text-[#1E293B] hover:text-[#4F84BF] cursor-pointer text-left truncate"
                    >
                      {st.displayName}
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="h-8 inline-flex items-center px-2.5 rounded-xl bg-white border border-[#E2E8F0] text-[0.76em] font-bold text-[#334155] whitespace-nowrap">
                        ID: <strong className="ml-1">{st.id}</strong>
                      </span>

                      <span className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-xl bg-white border border-[#E2E8F0] text-[0.76em] font-bold text-[#334155] whitespace-nowrap">
                        Pass: <strong>{isRevealed ? st.password : "••••••"}</strong>
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedPass((prev) => ({ ...prev, [st.uid]: !prev[st.uid] }))
                          }
                          aria-label={isRevealed ? "Hide password" : "Show password"}
                          className="text-[#4F84BF] hover:text-[#3E6EA6] cursor-pointer flex items-center"
                        >
                          {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </span>
                    </div>
                  </div>

                  {/* Right: Neatly Aligned Uniform Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      value={st.gradeId}
                      onChange={(e) => handleQuickGradeChange(st, e.target.value)}
                      aria-label={`Grade for ${st.displayName}`}
                      className="h-9 rounded-xl bg-white border border-[#CFE2F4] focus:border-[#4F84BF] px-3 text-[0.78em] font-extrabold text-[#365980] outline-none cursor-pointer sl-btn-clay"
                    >
                      {GRADE_COURSES.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.gradeLabel}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      aria-pressed={isViewingProgress}
                      onClick={() =>
                        setSelectedProgressUid((prev) => (prev === st.uid ? null : st.uid))
                      }
                      className={`h-9 px-3.5 rounded-xl text-[0.78em] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap sl-btn-clay active:scale-95 ${
                        isViewingProgress
                          ? "bg-[#15803D] text-white ring-2 ring-[#86EFAC]"
                          : "bg-[#16A34A] hover:bg-[#15803D] text-white"
                      }`}
                    >
                      <Sprout className="w-4 h-4 shrink-0" />
                      <span>Progress</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => startEditing(st)}
                      className="h-9 px-3.5 rounded-xl bg-white hover:bg-[#F2F7FC] border border-[#CFE2F4] text-[#3E6EA6] font-extrabold text-[0.78em] inline-flex items-center justify-center whitespace-nowrap cursor-pointer sl-btn-clay active:scale-95"
                    >
                      Edit ID / Pass
                    </button>

                    {confirmDeleteUid === st.uid ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteStudent(st.uid);
                            if (selectedProgressUid === st.uid) setSelectedProgressUid(null);
                            setConfirmDeleteUid(null);
                          }}
                          className="h-9 px-3 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-extrabold text-[0.76em] cursor-pointer sl-btn-clay whitespace-nowrap active:scale-95"
                        >
                          Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteUid(null)}
                          aria-label="Cancel remove"
                          className="w-9 h-9 rounded-xl bg-white border border-[#CFE2F4] text-[#3E6EA6] inline-flex items-center justify-center cursor-pointer sl-btn-clay"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteUid(st.uid)}
                        aria-label={`Remove ${st.displayName}`}
                        className="w-9 h-9 rounded-xl bg-white hover:bg-[#FEF2F2] border border-[#E2E8F0] hover:border-[#FECACA] text-[#64748B] hover:text-[#DC2626] inline-flex items-center justify-center cursor-pointer sl-btn-clay active:scale-95 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function SettingsScreen({
  settings,
  onUpdateSettings,
  onResetProgress,
  voice,
  session,
  onLogout,
}) {
  const [confirmReset, setConfirmReset] = useState(false);

  const indianVoices = voice.voices.filter(isIndianVoice);
  const otherVoices = voice.voices.filter((v) => !isIndianVoice(v));

  return (
    <div className="w-full max-w-[760px] mx-auto space-y-4">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <h1 className="text-[1.36em] sm:text-2xl font-black text-[#1E293B] flex items-center gap-2 min-w-0">
          <Settings className="w-6 h-6 text-[#4F84BF] shrink-0" />
          <span className="truncate">{tFor(settings.language, "settings")}</span>
        </h1>
        {session && onLogout && (
          <button
            type="button"
            onClick={onLogout}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#F2F7FC] hover:bg-[#E2EEF9] border border-[#CFE2F4] text-[#3E6EA6] font-bold text-[0.84em] flex items-center justify-center gap-1.5 cursor-pointer sl-btn-clay shrink-0"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="truncate">{tFor(settings.language, "switchLogin")} ({session.id})</span>
          </button>
        )}
      </div>

      {/* Language */}
      <section className="rounded-[24px] bg-white border border-[#E2E8F0] p-4 sm:p-5 space-y-3 sl-card-clay">
        <h2 className="font-black text-[1em] flex items-center gap-2 text-[#1E293B]">
          <Globe className="w-5 h-5 text-[#4F84BF] shrink-0" />
          <span>{tFor(settings.language, "language")}</span>
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => onUpdateSettings({ language: l.code, selectedVoiceURI: "" })}
              className={`w-full px-3 py-2 rounded-xl font-bold text-[0.8em] text-center truncate cursor-pointer sl-chip-blue ${
                settings.language === l.code
                  ? "bg-[#4F84BF] text-white"
                  : "bg-[#F2F7FC] border border-[#CFE2F4] text-[#3E6EA6] hover:bg-[#E2EEF9]"
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </section>

      {/* Sound & Voice */}
      <section className="rounded-[24px] bg-white border border-[#E2E8F0] p-4 sm:p-5 space-y-4 sl-card-clay">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-black text-[1em] flex items-center gap-2 text-[#1E293B]">
            {settings.audioEnabled ? (
              <Volume2 className="w-5 h-5 text-[#4F84BF] shrink-0" />
            ) : (
              <VolumeX className="w-5 h-5 text-[#94A3B8] shrink-0" />
            )}
            <span>{tFor(settings.language, "soundAndVoice")}</span>
          </h2>
          <button
            type="button"
            onClick={() => onUpdateSettings({ audioEnabled: !settings.audioEnabled })}
            aria-label="Sound and Voice"
            className={`shrink-0 w-[52px] h-7 rounded-full p-0.5 transition-colors cursor-pointer sl-btn-clay ${
              settings.audioEnabled ? "bg-[#4F84BF]" : "bg-[#CBD5E1]"
            }`}
          >
            <span
              className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                settings.audioEnabled ? "translate-x-6" : ""
              }`}
            />
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <select
            value={settings.selectedVoiceURI || ""}
            onChange={(e) => onUpdateSettings({ selectedVoiceURI: e.target.value })}
            aria-label="Choose speaking voice"
            className="flex-1 min-w-0 rounded-2xl bg-white border border-[#CBD5E1] px-3.5 py-2.5 text-[0.86em] font-bold text-[#1E293B] outline-none focus:border-[#4F84BF]"
          >
            <option value="">{tFor(settings.language, "autoVoice")}</option>
            {indianVoices.length > 0 && (
              <optgroup label="Indian Accent Voices">
                {indianVoices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </optgroup>
            )}
            {otherVoices.length > 0 && (
              <optgroup label="Other Device Voices">
                {otherVoices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          <button
            type="button"
            onClick={() =>
              voice.speak(
                SAMPLE_SPEECH_BY_LANG[settings.language] || SAMPLE_SPEECH_BY_LANG["en-IN"],
                settings.language,
                "test-voice"
              )
            }
            className="px-4 py-2.5 rounded-2xl bg-[#4F84BF] hover:bg-[#4273AB] text-white font-bold text-[0.84em] flex items-center justify-center gap-1.5 cursor-pointer sl-btn-clay whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 shrink-0" /> {tFor(settings.language, "testVoice")}
          </button>
        </div>
        {(() => {
          const BUNDLED_NATIVE_NAMES = {
            "ta-IN": "Tamil · PallaviNeural (ta-IN)",
            "te-IN": "Telugu · ShrutiNeural (te-IN)",
            "kn-IN": "Kannada · SapnaNeural (kn-IN)",
            "ml-IN": "Malayalam · SobhanaNeural (ml-IN)",
          };
          const hasBundled = Boolean(voice.staticClips?.[`${settings.language}:test-voice`]);
          if (hasBundled && !settings.selectedVoiceURI) {
            return (
              <p className="text-[0.76em] font-bold text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl px-3 py-2">
                {tFor(settings.language, "voiceUsing")}: {BUNDLED_NATIVE_NAMES[settings.language] || settings.language}
              </p>
            );
          }
          if (voice.match?.voice) {
            return (
              <p className="text-[0.76em] font-bold text-[#64748B]">
                {tFor(settings.language, "voiceUsing")}: {voice.match.voice.name} ({voice.match.voice.lang})
              </p>
            );
          }
          if (settings.language !== "en-IN") {
            return (
              <p className="text-[0.76em] font-bold text-[#9A3412] bg-[#FFF7ED] border border-[#FED7AA] rounded-xl px-3 py-2">
                {tFor(settings.language, "noNativeVoice")}
              </p>
            );
          }
          return null;
        })()}

        <div className="space-y-2">
          <span className="text-[0.8em] font-bold text-[#64748B] block">{tFor(settings.language, "voiceSpeed")}</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {SPEED_PRESETS.map((sp) => (
              <button
                key={sp.label}
                type="button"
                onClick={() => onUpdateSettings({ voiceSpeed: sp.value })}
                className={`w-full px-2.5 py-2 rounded-xl text-[0.78em] font-bold text-center whitespace-nowrap cursor-pointer sl-chip-blue ${
                  Math.abs((settings.voiceSpeed || 0.88) - sp.value) < 0.02
                    ? "bg-[#4F84BF] text-white"
                    : "bg-[#F2F7FC] border border-[#CFE2F4] text-[#3E6EA6] hover:bg-[#E2EEF9]"
                }`}
              >
                {sp.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Display */}
      <section className="rounded-[24px] bg-white border border-[#E2E8F0] p-4 sm:p-5 space-y-3.5 sl-card-clay">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-[#F1F5F9]">
          <span className="font-black text-[0.98em] text-[#1E293B]">{tFor(settings.language, "textSize")}</span>
          <div className="grid grid-cols-3 gap-1.5 w-full sm:w-auto sm:min-w-[260px]">
            {["small", "normal", "large"].map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => onUpdateSettings({ textSize: sz })}
                className={`w-full px-3 py-1.5 rounded-xl font-bold capitalize text-[0.82em] text-center cursor-pointer sl-btn-clay ${
                  settings.textSize === sz
                    ? "bg-[#4F84BF] text-white"
                    : "bg-[#F2F7FC] border border-[#CFE2F4] text-[#3E6EA6] hover:bg-[#E2EEF9]"
                }`}
              >
                {tFor(settings.language, sz)}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Eye className="w-4 h-4 text-[#4F84BF] shrink-0" />
            <span className="font-bold text-[0.9em] text-[#1E293B]">{tFor(settings.language, "reducedMotion")}</span>
          </div>
          <button
            type="button"
            onClick={() => onUpdateSettings({ reducedMotion: !settings.reducedMotion })}
            aria-label="Reduced Motion"
            className={`shrink-0 w-[52px] h-7 rounded-full p-0.5 transition-colors cursor-pointer sl-btn-clay ${
              settings.reducedMotion ? "bg-[#4F84BF]" : "bg-[#CBD5E1]"
            }`}
          >
            <span
              className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                settings.reducedMotion ? "translate-x-6" : ""
              }`}
            />
          </button>
        </div>
      </section>

      {/* Safe Inline Progress Reset */}
      <section className="rounded-[24px] bg-white border border-[#E2E8F0] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sl-card-clay">
        <div className="min-w-0">
          <p className="font-extrabold text-[#1E293B]">{tFor(settings.language, "resetProgress")}</p>
        </div>
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="w-full sm:w-auto px-5 py-2 rounded-xl bg-[#4F84BF] hover:bg-[#4273AB] text-white font-bold text-[0.86em] cursor-pointer sl-btn-clay shrink-0"
          >
            {tFor(settings.language, "resetProgress")}
          </button>
        ) : (
          <div className="flex flex-wrap gap-2 w-full sm:w-auto shrink-0">
            <button
              type="button"
              onClick={() => {
                onResetProgress();
                setConfirmReset(false);
              }}
              className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-[#3E6EA6] hover:bg-[#355F91] text-white font-bold text-[0.86em] cursor-pointer sl-btn-clay whitespace-nowrap"
            >
              {tFor(settings.language, "confirmReset")}
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              aria-label="Cancel reset"
              className="px-3 py-2 rounded-xl bg-[#F2F7FC] border border-[#CFE2F4] text-[#3E6EA6] font-bold text-[0.86em] cursor-pointer sl-btn-clay shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

/* ============================================================================
 * 13B. DUAL ROLE LOGIN SCREEN (Student & Teacher — Autofilled Demo Accounts)
 * ========================================================================== */
function LoginScreen({ settings, onUpdateSettings, onLogin, customArt, students = STUDENT_ACCOUNTS }) {
  const [role, setRole] = useState("student");
  const [selectedGradeId, setSelectedGradeId] = useState("kg");
  const firstForGrade = (gId) => students.find((a) => a.gradeId === gId) || null;
  const initialStudent = firstForGrade("kg");
  const [userId, setUserId] = useState(initialStudent?.id || "");
  const [password, setPassword] = useState(initialStudent?.password || "");
  const [showPass, setShowPass] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const activeGradeLabel = GRADE_COURSES.find((g) => g.id === selectedGradeId)?.gradeLabel || "KG";
  const activeStudent = firstForGrade(selectedGradeId);
  const activeAccount = role === "student" ? activeStudent : DEMO_ACCOUNTS.teacher;

  const selectGradeStudent = (gradeId) => {
    setRole("student");
    setSelectedGradeId(gradeId);
    const acc = firstForGrade(gradeId);
    setUserId(acc?.id || "");
    setPassword(acc?.password || "");
    setErrorMsg("");
  };

  const switchRole = (nextRole) => {
    setRole(nextRole);
    const target = nextRole === "student" ? activeStudent : DEMO_ACCOUNTS.teacher;
    setUserId(target?.id || "");
    setPassword(target?.password || "");
    setErrorMsg("");
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanId = userId.trim().toUpperCase();
    const cleanPass = password.trim();
    if (role === "student") {
      const matchedStudent = students.find(
        (acc) => acc.id.trim().toUpperCase() === cleanId && acc.password === cleanPass
      );
      if (matchedStudent) {
        setErrorMsg("");
        onLogin(matchedStudent);
      } else {
        setErrorMsg("Invalid Student ID or Password. Please check with your teacher.");
      }
      return;
    }
    if (cleanId === DEMO_ACCOUNTS.teacher.id.toUpperCase() && cleanPass === DEMO_ACCOUNTS.teacher.password) {
      setErrorMsg("");
      onLogin(DEMO_ACCOUNTS.teacher);
    } else {
      setErrorMsg(`Please use demo ID ${DEMO_ACCOUNTS.teacher.id} and password ${DEMO_ACCOUNTS.teacher.password}.`);
    }
  };

  return (
    <div className="flex-1 min-h-0 h-full w-full overflow-y-auto overflow-x-hidden bg-[#F8FBFF] px-3.5 sm:px-6 py-4 sm:py-6 flex flex-col items-center">
      <div className="my-auto shrink-0 w-full max-w-[740px] rounded-[28px] bg-white border border-[#DCE8F2] sl-card-clay p-5 sm:p-7 flex flex-col gap-4">
        {/* Clean Header */}
        <div className="flex items-center gap-3.5">
          <div className="w-[64px] h-[64px] rounded-2xl bg-gradient-to-b from-[#F4F9FF] to-white border border-[#CFE2F4] p-1 sl-card-clay shrink-0">
            <SmartAsset
              name="owl.webp"
              alt="SparkLearn Owl"
              customArt={customArt}
              reducedMotion={settings.reducedMotion}
              className="w-full h-full"
            />
          </div>
          <div className="min-w-0">
            <p className="text-[0.68em] font-extrabold uppercase tracking-[0.12em] text-[#4F84BF]">
              {tFor(settings.language, "eyebrow")}
            </p>
            <h1 className="text-[1.42em] font-black text-[#1E293B] leading-tight">SparkLearn</h1>
          </div>
        </div>

        {/* Two Role Login Switcher Cards */}
        <div className="grid grid-cols-2 gap-2.5">
          {[
            { id: "student", title: "Student Login", sub: "Play & Grow", icon: GraduationCap },
            { id: "teacher", title: "Teacher Login", sub: "Class Hub", icon: ShieldCheck },
          ].map((item) => {
            const Icon = item.icon;
            const active = role === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchRole(item.id)}
                className={`rounded-[16px] px-3.5 py-2.5 border-2 text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                  active
                    ? "bg-[#4F84BF] border-[#4273AB] text-white sl-btn-clay"
                    : "bg-[#F2F7FC] border-[#CFE2F4] text-[#365980] hover:bg-[#E2EEF9] sl-card-clay"
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    active ? "bg-white/20 text-white" : "bg-white text-[#4F84BF]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span className="block font-black text-[0.86em] leading-tight truncate">{item.title}</span>
                  <span className={`block text-[0.68em] font-bold mt-0.5 truncate ${active ? "text-white/90" : "text-[#64748B]"}`}>
                    {item.sub}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {/* 6-Grade Student Picker (KG to Grade 5) */}
        {role === "student" && (
          <div className="space-y-1.5">
            <p className="text-[0.76em] font-extrabold text-[#365980]">Choose Your Grade (KG – Grade 5)</p>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 items-stretch">
              {GRADE_COURSES.map((g) => {
                const selected = selectedGradeId === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => selectGradeStudent(g.id)}
                    className={`h-full rounded-2xl p-1.5 border-2 text-center flex flex-col items-center justify-between gap-1 transition-colors cursor-pointer ${
                      selected
                        ? "bg-[#EBF4FC] border-[#4F84BF] ring-2 ring-[#CFE2F4] sl-btn-clay"
                        : "bg-white border-[#E2E8F0] hover:border-[#B3D2EF] sl-card-clay"
                    }`}
                  >
                    <div className="w-full max-w-[68px] aspect-square rounded-xl overflow-hidden bg-[#F2F7FC] border border-[#E2E8F0]">
                      <img
                        src={GRADE_THUMBNAILS[g.id]}
                        alt={g.gradeLabel}
                        className="w-full h-full object-cover"
                        draggable={false}
                      />
                    </div>
                    <span className="text-[0.72em] font-black text-[#1E293B] leading-tight whitespace-nowrap">
                      {g.gradeLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Demo Autofill Info Pill */}
        {activeAccount ? (
          <div className="rounded-xl bg-[#F2F7FC] border border-[#CFE2F4] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="text-[0.76em] font-bold text-[#365980] leading-snug">
              <span className="text-[#4F84BF] font-black">Demo Autofilled:</span>{" "}
              ID <strong>{activeAccount.id}</strong> · Pass <strong>{activeAccount.password}</strong>
            </div>
            <button
              type="button"
              onClick={() => switchRole(role)}
              className="px-2.5 py-0.5 rounded-lg bg-white border border-[#CFE2F4] text-[#3E6EA6] text-[0.7em] font-extrabold cursor-pointer sl-chip-blue shrink-0"
            >
              Refill Demo
            </button>
          </div>
        ) : (
          <div className="rounded-xl bg-[#FFF7ED] border border-[#FED7AA] px-3 py-2 text-[0.76em] font-bold text-[#9A3412]">
            No student assigned to {activeGradeLabel} yet. Ask your teacher to add one or enter your assigned ID &amp; password below.
          </div>
        )}

        {/* Side-by-Side Inputs Form */}
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="spark-user-id" className="block text-[0.78em] font-extrabold text-[#365980]">
                {role === "student" ? "Student ID" : "Teacher ID"}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#4F84BF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="spark-user-id"
                  type="text"
                  autoComplete="username"
                  value={userId}
                  onChange={(e) => {
                    setUserId(e.target.value);
                    setErrorMsg("");
                  }}
                  className="w-full rounded-xl bg-white border-2 border-[#CFE2F4] focus:border-[#4F84BF] pl-9 pr-3 py-2.5 text-[0.9em] font-bold text-[#1E293B] outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="spark-password" className="block text-[0.78em] font-extrabold text-[#365980]">
                Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#4F84BF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="spark-password"
                  type={showPass ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setErrorMsg("");
                  }}
                  className="w-full rounded-xl bg-white border-2 border-[#CFE2F4] focus:border-[#4F84BF] pl-9 pr-10 py-2.5 text-[0.9em] font-bold text-[#1E293B] outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#4F84BF] hover:bg-[#F2F7FC] cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-[#F2F7FC] border border-[#B3D2EF] px-3 py-2 text-[0.78em] font-bold text-[#365980] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#4F84BF] shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full py-3 px-6 rounded-2xl bg-[#4F84BF] hover:bg-[#4273AB] text-white font-black text-[0.96em] flex items-center justify-center gap-2 cursor-pointer sl-btn-clay"
          >
            <span>Enter as {role === "student" ? `${activeGradeLabel} Student` : "Teacher"}</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </form>
      </div>
    </div>
  );
}

/* ============================================================================
 * 14. MAIN APP SHELL (Static Sidebar / Mobile Bottom Nav, Inner Scrolling)
 * ========================================================================== */
function SparkLearnApp() {
  const [session, setSession] = useState(null);

  const [settings, setSettings] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY_SETTINGS) || "null");
      return saved ? { ...DEFAULT_SETTINGS, ...saved } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const [progress, setProgress] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY_PROGRESS) || "null");
      return saved ? { ...DEFAULT_PROGRESS, ...saved } : DEFAULT_PROGRESS;
    } catch {
      return DEFAULT_PROGRESS;
    }
  });

  const [students, setStudents] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY_STUDENTS) || "null");
      if (Array.isArray(saved)) {
        return saved.map((s) => ({
          ...s,
          uid: s.uid || s.gradeId || `stu-${s.id}`,
          role: "student",
        }));
      }
      return STUDENT_ACCOUNTS;
    } catch {
      return STUDENT_ACCOUNTS;
    }
  });

  const [studentProgressMap, setStudentProgressMap] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY_STUDENT_PROGRESS) || "null");
      if (saved && typeof saved === "object") return saved;
      // Seed built-in grade accounts from existing saved progress so no progress is lost
      const legacy = JSON.parse(localStorage.getItem(STORAGE_KEY_PROGRESS) || "null");
      if (legacy && typeof legacy === "object") {
        const merged = { ...DEFAULT_PROGRESS, ...legacy };
        const seeded = {};
        STUDENT_ACCOUNTS.forEach((acc) => {
          seeded[acc.uid] = merged;
        });
        return seeded;
      }
      return {};
    } catch {
      return {};
    }
  });

  const [apiKey, setApiKey] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_APIKEY) || "";
    } catch {
      return "";
    }
  });

  const [customArt, setCustomArt] = useState({});
  const [recordedClips, setRecordedClips] = useState({});
  const [staticClips, setStaticClips] = useState({});
  const [tab, setTab] = useState("home");
  const [activeGame, setActiveGame] = useState(null);
  const [owlWaving, setOwlWaving] = useState(false);
  const [seenPlantStages, setSeenPlantStages] = useState({});
  const [syncMode, setSyncMode] = useState("local");
  const [syncError, setSyncError] = useState("");
  const syncModeRef = useRef("local");
  syncModeRef.current = syncMode;
  const contentScrollRef = useRef(null);

  useEffect(() => {
    let active = true;
    let dispose = () => {};
    connectLiveSync({
      defaultStudents: STUDENT_ACCOUNTS,
      onMode: (mode) => {
        if (active) setSyncMode(mode);
      },
      onStudents: (list) => {
        if (active && Array.isArray(list)) {
          setStudents(
            list.map((s) => ({
              ...s,
              uid: s.uid || s.gradeId || `stu-${s.id}`,
              role: "student",
            }))
          );
        }
      },
      onProgress: (map) => {
        if (active && map && typeof map === "object") {
          setStudentProgressMap((prev) => ({ ...prev, ...map }));
        }
      },
      onError: (msg) => {
        if (active && msg) setSyncError(msg);
      },
    }).then((res) => {
      if (!active) res.cleanup?.();
      else dispose = res.cleanup || (() => {});
    });
    return () => {
      active = false;
      dispose();
    };
  }, []);

  useEffect(() => {
    idbGetAll().then((map) => setCustomArt(map || {}));
    audioIdbGetAll().then((map) => setRecordedClips(map || {}));
    fetch(STATIC_AUDIO_MANIFEST_URL)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.clips === "object" && data.clips !== null) {
          setStaticClips(data.clips);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
    } catch {
      /* noop */
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PROGRESS, JSON.stringify(progress));
    } catch {
      /* noop */
    }
  }, [progress]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_STUDENTS, JSON.stringify(students));
    } catch {
      /* noop */
    }
  }, [students]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_STUDENT_PROGRESS, JSON.stringify(studentProgressMap));
    } catch {
      /* noop */
    }
  }, [studentProgressMap]);

  const activeProgress = useMemo(() => {
    if (session?.role === "student" && session.uid) {
      return studentProgressMap[session.uid] || DEFAULT_PROGRESS;
    }
    return progress;
  }, [session, studentProgressMap, progress]);

  useEffect(() => {
    if (contentScrollRef.current) contentScrollRef.current.scrollTop = 0;
  }, [tab, activeGame]);

  const updateSettings = useCallback((patch) => {
    setSettings((p) => ({ ...p, ...patch }));
  }, []);

  const voice = useVoiceEngine(settings, recordedClips, staticClips);
  const sounds = useSoundEffects(settings.audioEnabled, settings.musicEnabled);

  const handleSaveClip = useCallback(async (key, clipObj) => {
    setRecordedClips((p) => ({ ...p, [key]: clipObj }));
    await audioIdbPut(key, clipObj);
  }, []);

  const handleDeleteClip = useCallback(async (key) => {
    setRecordedClips((p) => {
      const next = { ...p };
      delete next[key];
      return next;
    });
    await audioIdbDelete(key);
  }, []);

  const handleAddStudent = useCallback((student) => {
    setStudents((prev) => [...prev, student]);
    setStudentProgressMap((prev) => ({ ...prev, [student.uid]: DEFAULT_PROGRESS }));
    syncAddStudent(syncModeRef.current, student).catch((err) =>
      setSyncError(err?.message || "Failed to save student online.")
    );
  }, []);

  const handleUpdateStudent = useCallback((uid, patch) => {
    setStudents((prev) => prev.map((s) => (s.uid === uid ? { ...s, ...patch } : s)));
    syncUpdateStudent(syncModeRef.current, uid, patch).catch((err) =>
      setSyncError(err?.message || "Failed to update student online.")
    );
  }, []);

  const handleDeleteStudent = useCallback((uid) => {
    setStudents((prev) => prev.filter((s) => s.uid !== uid));
    setStudentProgressMap((prev) => {
      const next = { ...prev };
      delete next[uid];
      return next;
    });
    syncDeleteStudent(syncModeRef.current, uid).catch((err) =>
      setSyncError(err?.message || "Failed to delete student online.")
    );
  }, []);

  const handleStartGame = useCallback(
    (grade, level) => {
      setActiveGame({ grade, level });
      if (session?.role === "student" && session.uid) {
        const cur = studentProgressMap[session.uid] || DEFAULT_PROGRESS;
        const updated = { ...cur, lastPlayed: { gradeId: grade.id, levelId: level.id } };
        setStudentProgressMap((prev) => ({ ...prev, [session.uid]: updated }));
        syncSaveStudentProgress(syncModeRef.current, session.uid, updated).catch(() => {});
      } else {
        setProgress((p) => ({ ...p, lastPlayed: { gradeId: grade.id, levelId: level.id } }));
      }
    },
    [session, studentProgressMap]
  );

  const handleWinComplete = useCallback(
    (grade, level) => {
      const today = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short" });
      const applyWin = (p) => {
        const alreadyDone = Boolean(p.completedLevels?.[level.id]);
        return {
          ...p,
          totalPlants: alreadyDone ? p.totalPlants : p.totalPlants + 1,
          completedLevels: { ...p.completedLevels, [level.id]: true },
          history: [
            { levelId: level.id, gradeLabel: grade.gradeLabel, levelTitle: level.title, date: today },
            ...(p.history || []),
          ].slice(0, 40),
          lastPlayed: { gradeId: grade.id, levelId: level.id },
        };
      };
      if (session?.role === "student" && session.uid) {
        setStudentProgressMap((prev) => ({
          ...prev,
          [session.uid]: applyWin(prev[session.uid] || DEFAULT_PROGRESS),
        }));
        syncRecordLevelWin(syncModeRef.current, session.uid, grade, level, today).catch((err) =>
          setSyncError(err?.message || "Failed to sync progress online.")
        );
      } else {
        setProgress((p) => applyWin(p));
      }
    },
    [session]
  );

  const handleResetProgress = useCallback(() => {
    if (session?.role === "student" && session.uid) {
      setStudentProgressMap((prev) => ({ ...prev, [session.uid]: DEFAULT_PROGRESS }));
      syncResetStudentProgress(syncModeRef.current, session.uid).catch(() => {});
      setSeenPlantStages((prev) => {
        const next = { ...prev };
        delete next[session.gradeId || "all"];
        return next;
      });
    } else {
      const uidsToReset = [...students.map((s) => s.uid), ...Object.keys(studentProgressMap)];
      const uniqueUids = [...new Set(uidsToReset.filter(Boolean))];
      setProgress(DEFAULT_PROGRESS);
      setStudentProgressMap({});
      setSeenPlantStages({});
      uniqueUids.forEach((uid) => {
        syncResetStudentProgress(syncModeRef.current, uid).catch(() => {});
      });
    }
  }, [session, students, studentProgressMap]);

  const handleSeenPlantStage = useCallback((gradeKey, stageNum) => {
    setSeenPlantStages((prev) =>
      prev[gradeKey] === stageNum ? prev : { ...prev, [gradeKey]: stageNum }
    );
  }, []);

  const handleOwlClick = () => {
    sounds.owlChirp();
    setOwlWaving(true);
    voice.speak(
      settings.language === "ta-IN"
        ? "வணக்கம்! இன்று எந்த விளையாட்டை விளையாடலாம்?"
        : "Hello Little Explorer! What shall we learn together today?",
      undefined,
      "owl-hi"
    );
    setTimeout(() => setOwlWaving(false), 900);
  };

  const handleLogin = useCallback(
    (account) => {
      setSession(account);
      setActiveGame(null);
      sounds.snap();
      if (account.role === "teacher") {
        setTab("parent");
      } else {
        const g = GRADE_COURSES.find((c) => c.id === account.gradeId) || GRADE_COURSES[0];
        setProgress((p) => ({
          ...p,
          lastPlayed: p.lastPlayed?.gradeId === g.id ? p.lastPlayed : { gradeId: g.id, levelId: g.levels[0].id },
        }));
        setTab("home");
        voice.speak(
          settings.language === "ta-IN"
            ? "வணக்கம்! என் கற்றல் இடத்திற்கு வரவேற்கிறோம்."
            : `Welcome back, ${g.gradeLabel} Explorer! What shall we learn today?`,
          undefined,
          "login-welcome"
        );
      }
    },
    [sounds, voice, settings.language]
  );

  const handleLogout = useCallback(() => {
    voice.stop();
    setActiveGame(null);
    setSession(null);
    setSeenPlantStages({});
    setTab("home");
  }, [voice]);

  const textScaleClass =
    settings.textSize === "large"
      ? "text-[16.5px] sm:text-[18px]"
      : settings.textSize === "small"
      ? "text-[14px] sm:text-[15px]"
      : "text-[15.5px] sm:text-[16.5px]";

  const isTeacher = session?.role === "teacher";

  // Keep each role strictly scoped to its own tabs
  useEffect(() => {
    if (!session) return;
    const allowed = isTeacher
      ? ["parent", "settings"]
      : ["home", "lessons", "progress", "settings"];
    if (!allowed.includes(tab)) {
      setTab(isTeacher ? "parent" : "home");
    }
  }, [session, isTeacher, tab]);

  const navItems = isTeacher
    ? [
        { id: "parent", label: tFor(settings.language, "teacher"), icon: ShieldCheck },
        { id: "settings", label: tFor(settings.language, "settings"), icon: Settings },
      ]
    : [
        { id: "home", label: tFor(settings.language, "home"), icon: Home },
        { id: "lessons", label: tFor(settings.language, "lessons"), icon: BookOpen },
        { id: "progress", label: tFor(settings.language, "progress"), icon: Sprout },
        { id: "settings", label: tFor(settings.language, "settings"), icon: Settings },
      ];

  return (
    <div
      className={`h-screen h-[100dvh] w-full flex flex-col overflow-hidden bg-white text-[#1E293B] ${textScaleClass}`}
      style={{
        fontFamily:
          '"Playpen Sans Variable", "Playpen Sans", "Comic Neue", "Noto Sans", "Noto Sans Tamil", "Noto Sans Devanagari", "Noto Sans Telugu", "Noto Sans Malayalam", "Noto Sans Kannada", cursive, sans-serif',
      }}
    >
      <style>{`
        .sl-card-clay {
          box-shadow: 0 10px 26px -10px rgba(79, 132, 191, 0.22), 0 3px 10px -4px rgba(15, 23, 42, 0.08);
        }
        .sl-btn-clay {
          box-shadow: 0 6px 14px -6px rgba(79, 132, 191, 0.36), 0 2px 5px -2px rgba(15, 23, 42, 0.08);
        }
        .sl-chip-blue {
          box-shadow: 0 3px 8px -3px rgba(79, 132, 191, 0.25);
        }
        .pb-safe {
          padding-bottom: max(0.45rem, env(safe-area-inset-bottom));
        }

        @keyframes slFloat { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
        @keyframes slBounce { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-8px) scale(1.04)} }
        @keyframes slWave { 0%,100%{transform:rotate(0)} 25%{transform:rotate(-12deg)} 75%{transform:rotate(12deg)} }
        @keyframes slSway { 0%,100%{transform:rotate(-3deg)} 50%{transform:rotate(3deg)} }
        @keyframes slSwish { 0%,100%{transform:translateX(0) rotate(-3deg)} 50%{transform:translateX(5px) rotate(3deg)} }
        @keyframes slHop { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-10px)} }
        @keyframes slPulse { 0%,100%{box-shadow:0 0 0 0 rgba(79,132,191,0.3)} 50%{box-shadow:0 0 0 10px rgba(79,132,191,0)} }
        @keyframes slTwinkle { 0%,100%{opacity:0.35;transform:scale(0.85)} 50%{opacity:1;transform:scale(1.18)} }
        @keyframes slDriftAcross { 0%{transform:translate(0,0)} 50%{transform:translate(160px,-10px)} 100%{transform:translate(0,0)} }
        @keyframes slBasketCatch { 0%{transform:scale(1)} 35%{transform:scale(1.12,0.88)} 65%{transform:scale(0.95,1.06)} 100%{transform:scale(1)} }
        @keyframes slBasketHover { 0%,100%{transform:scale(1.04)} 50%{transform:scale(1.09)} }
        @keyframes slWobble { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-6px) rotate(-3deg)} 75%{transform:translateX(6px) rotate(3deg)} }
        @keyframes slItemDrop { 0%{opacity:0;transform:scale(0.5) translateY(-14px)} 70%{transform:scale(1.08) translateY(2px)} 100%{opacity:1;transform:scale(1) translateY(0)} }
        @keyframes slToyIdle { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-4px)} }
        @keyframes slBarGrow { 0%{transform:scaleY(0.15);opacity:0.4} 100%{transform:scaleY(1);opacity:1} }
        @keyframes slChalkDraw { 0%{stroke-dasharray:80;stroke-dashoffset:80} 100%{stroke-dasharray:80;stroke-dashoffset:0} }
        @keyframes slSprout { 0%{transform:scale(0.3) translateY(18px);opacity:0} 75%{transform:scale(1.08) translateY(-3px);opacity:1} 100%{transform:scale(1) translateY(0);opacity:1} }
        @keyframes slMatchPop { 0%{opacity:0;transform:translate(-50%,10px) scale(0.6)} 30%{opacity:1;transform:translate(-50%,-10px) scale(1.1)} 100%{opacity:0;transform:translate(-50%,-34px) scale(0.9)} }
        @keyframes slMatchBurst { 0%{transform:scale(0.5) rotate(0)} 50%{transform:scale(1.3) rotate(25deg)} 100%{transform:scale(0.9) rotate(45deg)} }
        @keyframes slStarPop { 0%{opacity:0;transform:scale(0.2) rotate(-25deg)} 65%{opacity:1;transform:scale(1.18) rotate(8deg)} 100%{opacity:1;transform:scale(1) rotate(0)} }
        @keyframes slOwlDance { 0%,100%{transform:translateY(0) rotate(0)} 25%{transform:translateY(-10px) rotate(-10deg)} 50%{transform:translateY(0) rotate(0)} 75%{transform:translateY(-10px) rotate(10deg)} }
        @keyframes slOwlBreathe { 0%,100%{transform:scale(1,1) translateY(0)} 50%{transform:scale(1.03,0.97) translateY(-2px)} }
        @keyframes slOwlHop { 0%,100%{transform:translateY(0) scale(1,1)} 35%{transform:translateY(-7px) scale(0.97,1.04)} 70%{transform:translateY(0) scale(1.03,0.96)} }
        @keyframes slOwlHeadTilt { 0%,100%{transform:rotate(0deg)} 25%{transform:rotate(-5.5deg)} 65%{transform:rotate(5deg)} }
        @keyframes slOwlBlink { 0%,88%,100%{transform:scaleY(1)} 93%{transform:scaleY(0.08)} }
        @keyframes slOwlWingIdleL { 0%,100%{transform:rotate(0deg)} 50%{transform:rotate(7deg)} }
        @keyframes slOwlWingIdleR { 0%,100%{transform:rotate(0deg)} 50%{transform:rotate(-7deg)} }
        @keyframes slOwlWingWave { 0%,100%{transform:rotate(-118deg)} 50%{transform:rotate(-86deg)} }
        @keyframes slOwlWingFlapL { 0%,100%{transform:rotate(14deg)} 50%{transform:rotate(64deg)} }
        @keyframes slOwlWingFlapR { 0%,100%{transform:rotate(-14deg)} 50%{transform:rotate(-64deg)} }
        @keyframes slOwlTalk { 0%,100%{transform:scaleY(0.45)} 50%{transform:scaleY(1.45)} }
        @keyframes slOwlFootL { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-4px)} }
        @keyframes slOwlFootR { 0%,100%{transform:translateY(-4px)} 50%{transform:translateY(0)} }
        @keyframes slOwlShadowHop { 0%,100%{transform:scaleX(1);opacity:0.9} 50%{transform:scaleX(0.76);opacity:0.55} }
        @keyframes slWaterDrop { 0%{opacity:0;transform:translateY(-14px) scale(0.6)} 35%{opacity:1;transform:translateY(0) scale(1)} 100%{opacity:0;transform:translateY(28px) scale(0.8)} }

        .sl-float { animation: slFloat 3.2s ease-in-out infinite; }
        .sl-bounce { animation: slBounce 0.8s ease-in-out infinite; }
        .sl-wave { animation: slWave 0.45s ease-in-out 2; }
        .sl-sway { transform-origin: bottom center; animation: slSway 3.4s ease-in-out infinite; }
        .sl-swish { animation: slSwish 2.8s ease-in-out infinite; }
        .sl-hop { animation: slHop 1.5s ease-in-out infinite; }
        .sl-pulse { animation: slPulse 1.6s ease-in-out infinite; }
        .sl-twinkle { animation: slTwinkle 2.4s ease-in-out infinite; }
        .sl-drift-across { animation: slDriftAcross 10s ease-in-out infinite; }
        .sl-basket-catch { animation: slBasketCatch 0.45s ease-out; }
        .sl-basket-hover { animation: slBasketHover 0.9s ease-in-out infinite; }
        .sl-wobble { animation: slWobble 0.4s ease-in-out; }
        .sl-item-drop { animation: slItemDrop 0.35s ease-out; }
        .sl-toy-idle { animation: slToyIdle 2.8s ease-in-out infinite; }
        .sl-bar-grow { transform-origin: bottom; animation: slBarGrow 0.35s ease-out; }
        .sl-chalk-draw { animation: slChalkDraw 0.32s ease-out; }
        .sl-sprout { transform-origin: bottom center; animation: slSprout 0.65s ease-out; }
        .sl-match-pop { animation: slMatchPop 0.85s ease-out forwards; }
        .sl-match-burst { animation: slMatchBurst 0.6s ease-out; }
        .sl-star-pop { animation: slStarPop 0.6s cubic-bezier(0.22,1,0.36,1) both; }
        .sl-owl-dance { animation: slOwlDance 0.95s ease-in-out 3; }
        .sl-owl-breathe { transform-origin: bottom center; animation: slOwlBreathe 3.2s ease-in-out infinite; }
        .sl-owl-hop { transform-origin: bottom center; animation: slOwlHop 0.72s ease-in-out infinite; }
        .sl-owl-head-tilt { animation: slOwlHeadTilt 5.2s ease-in-out infinite; }
        .sl-owl-blink { animation: slOwlBlink 3.6s ease-in-out infinite; }
        .sl-owl-wing-idle-l { animation: slOwlWingIdleL 3.2s ease-in-out infinite; }
        .sl-owl-wing-idle-r { animation: slOwlWingIdleR 3.2s ease-in-out infinite; }
        .sl-owl-wing-wave { animation: slOwlWingWave 0.42s ease-in-out infinite; }
        .sl-owl-wing-flap-l { animation: slOwlWingFlapL 0.36s ease-in-out infinite; }
        .sl-owl-wing-flap-r { animation: slOwlWingFlapR 0.36s ease-in-out infinite; }
        .sl-owl-talk { animation: slOwlTalk 0.22s ease-in-out infinite; }
        .sl-owl-foot-l { animation: slOwlFootL 0.42s ease-in-out infinite; }
        .sl-owl-foot-r { animation: slOwlFootR 0.42s ease-in-out infinite; }
        .sl-owl-shadow-hop { transform-origin: center; animation: slOwlShadowHop 0.48s ease-in-out infinite; }
        .sl-water-drop { animation: slWaterDrop 0.72s ease-in both; }
      `}</style>

      {!session ? (
        <LoginScreen
          settings={settings}
          onUpdateSettings={updateSettings}
          onLogin={handleLogin}
          customArt={customArt}
          students={students}
        />
      ) : activeGame ? (
        <GameEngine
          key={activeGame.level.id}
          grade={activeGame.grade}
          level={activeGame.level}
          progress={activeProgress}
          settings={settings}
          voice={voice}
          sounds={sounds}
          onWinComplete={handleWinComplete}
          onPlantGrown={handleSeenPlantStage}
          onNextLevel={(nextLv) => setActiveGame({ grade: activeGame.grade, level: nextLv })}
          onExit={() => {
            voice.stop();
            setActiveGame(null);
          }}
          customArt={customArt}
        />
      ) : (
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Static Tablet Icon-Rail & Desktop Sidebar (hidden strictly on mobile) */}
          <aside className="hidden md:flex md:flex-col md:w-[76px] lg:w-[238px] h-full shrink-0 bg-white border-r border-[#E2E8F0] shadow-[4px_0_20px_-6px_rgba(15,23,42,0.08)] p-2.5 lg:p-3.5 justify-between gap-3 overflow-y-auto z-20">
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setTab(isTeacher ? "parent" : "home")}
                className="flex items-center gap-2.5 w-full text-left cursor-pointer"
              >
                <div className="w-12 h-12 rounded-xl bg-gradient-to-b from-[#F4F9FF] to-white border border-[#E2E8F0] p-0.5 shrink-0 sl-card-clay">
                  <SmartAsset
                    name="owl.webp"
                    alt="SparkLearn"
                    speaking={voice.speaking}
                    reducedMotion={settings.reducedMotion}
                    className="w-full h-full"
                    customArt={customArt}
                  />
                </div>
                <div className="hidden lg:block min-w-0">
                  <p className="font-black text-[1em] text-[#1E293B] leading-tight">SparkLearn</p>
                  <p className="text-[0.72em] font-bold text-[#4F84BF] truncate">
                    {isTeacher
                      ? tFor(settings.language, "teacher")
                      : getGradeLabel(
                          GRADE_COURSES.find((g) => g.id === session.gradeId),
                          settings.language
                        ) || session.gradeLabel || "KG – Grade 5"}
                  </p>
                </div>
              </button>

              <nav className="space-y-1.5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      title={item.label}
                      className={`w-full flex items-center justify-center lg:justify-start gap-2.5 px-2.5 py-2.5 rounded-xl font-bold text-[0.86em] transition-colors cursor-pointer ${
                        active
                          ? "bg-[#4F84BF] text-white sl-btn-clay"
                          : "bg-white text-[#365980] hover:bg-[#F2F7FC]"
                      }`}
                    >
                      <Icon className="w-[18px] h-[18px] shrink-0" />
                      <span className="hidden lg:inline truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Sidebar Footer: Active Role & Logout */}
            <div className="space-y-2.5 shrink-0">
              <div className="hidden lg:flex items-center justify-between gap-2 rounded-xl bg-[#F2F7FC] border border-[#CFE2F4] px-3 py-2">
                <div className="min-w-0">
                  <p className="text-[0.72em] font-black text-[#1E293B] truncate capitalize">
                    {session.role === "student" && session.gradeLabel ? `${session.gradeLabel} Student` : session.role}
                  </p>
                  <p className="text-[0.68em] font-bold text-[#4F84BF] truncate">{session.id}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign Out"
                  aria-label="Sign Out"
                  className="p-1.5 rounded-lg bg-white border border-[#CFE2F4] text-[#3E6EA6] hover:bg-[#E2EEF9] cursor-pointer shrink-0"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign Out"
                aria-label="Sign Out"
                className="flex lg:hidden w-full items-center justify-center p-2.5 rounded-xl bg-[#F2F7FC] border border-[#CFE2F4] text-[#3E6EA6] hover:bg-[#E2EEF9] cursor-pointer sl-chip-blue"
              >
                <LogOut className="w-[18px] h-[18px]" />
              </button>
            </div>
          </aside>

          {/* Independently Scrolling Main Content Area */}
          <div
            ref={contentScrollRef}
            className={`flex-1 min-w-0 min-h-0 h-full overflow-x-hidden bg-white ${
              !isTeacher && tab === "progress" ? "overflow-hidden flex flex-col" : "overflow-y-auto"
            }`}
          >
            <main
              className={
                !isTeacher && tab === "progress"
                  ? "flex-1 min-h-0 h-full w-full flex flex-col"
                  : "px-3.5 sm:px-5 lg:px-6 py-3.5 sm:py-4 pb-6 max-w-[1160px] mx-auto w-full"
              }
            >
              {/* Compact Mobile Top Bar (Languages + Hub + Sign Out) */}
              <div
                className={`flex md:hidden flex-wrap items-center justify-between gap-2 ${
                  !isTeacher && tab === "progress"
                    ? "px-3.5 py-2 bg-white border-b border-[#E2E8F0] shrink-0"
                    : "mb-3"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  {["en-IN", "ta-IN"].map((code) => {
                    const l = LANGUAGES.find((x) => x.code === code);
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => updateSettings({ language: code, selectedVoiceURI: "" })}
                        className={`px-3 py-1 rounded-full text-[0.74em] font-extrabold cursor-pointer sl-chip-blue ${
                          settings.language === code
                            ? "bg-[#4F84BF] text-white"
                            : "bg-[#F2F7FC] border border-[#CFE2F4] text-[#3E6EA6]"
                        }`}
                      >
                        {l.short}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleLogout}
                    aria-label="Sign Out"
                    className="px-2.5 py-1 rounded-full bg-[#F2F7FC] border border-[#CFE2F4] text-[#3E6EA6] text-[0.74em] font-bold flex items-center gap-1 cursor-pointer sl-chip-blue"
                  >
                    <LogOut className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>
              </div>

              {!isTeacher && tab === "home" && (
                <HomeScreen
                  session={session}
                  settings={settings}
                  progress={activeProgress}
                  voice={voice}
                  owlWaving={owlWaving}
                  onOwlClick={handleOwlClick}
                  onStartGame={handleStartGame}
                  onNavigate={setTab}
                  customArt={customArt}
                />
              )}
              {!isTeacher && tab === "lessons" && (
                <LessonsScreen session={session} settings={settings} progress={activeProgress} onStartGame={handleStartGame} />
              )}
              {!isTeacher && tab === "progress" && (
                <ProgressScreen
                  session={session}
                  settings={settings}
                  progress={activeProgress}
                  lastSeenStage={seenPlantStages[session?.gradeId || "all"]}
                  onSeenStage={handleSeenPlantStage}
                />
              )}
              {isTeacher && tab === "parent" && (
                <ParentHubScreen
                  settings={settings}
                  students={students}
                  studentProgressMap={studentProgressMap}
                  syncMode={syncMode}
                  syncError={syncError}
                  onAddStudent={handleAddStudent}
                  onUpdateStudent={handleUpdateStudent}
                  onDeleteStudent={handleDeleteStudent}
                />
              )}
              {tab === "settings" && (
                <SettingsScreen
                  settings={settings}
                  onUpdateSettings={updateSettings}
                  onResetProgress={handleResetProgress}
                  voice={voice}
                  session={session}
                  onLogout={handleLogout}
                />
              )}
            </main>
          </div>
        </div>
      )}

      {/* Static Bottom Navigation Bar (Mobile ONLY — non-overlapping flex footer) */}
      {session && !activeGame && (
        <nav className="md:hidden shrink-0 z-40 bg-white border-t border-[#E2E8F0] shadow-[0_-6px_20px_-6px_rgba(15,23,42,0.1)] px-1 pt-1.5 pb-safe flex items-center justify-around gap-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex-1 min-w-0 flex flex-col items-center gap-0.5 px-1 py-1 rounded-xl cursor-pointer transition-colors ${
                  active ? "bg-[#4F84BF] text-white sl-btn-clay" : "text-[#4F84BF]"
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span className="text-[0.64em] font-bold truncate max-w-full">{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}

export default function SparkLearn() {
  return (
    <ErrorBoundary>
      <SparkLearnApp />
    </ErrorBoundary>
  );
}