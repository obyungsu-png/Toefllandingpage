import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import * as kv from "./kv_store.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const app = new Hono();

// Initialize Supabase client
const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

// Storage bucket name
const STORAGE_BUCKET = 'make-e46cd33a-lms-files';

// ContentManagement에서 사용하는 모든 버킷 — 시작 시 자동 생성
const REQUIRED_BUCKETS = [
  { name: 'make-e46cd33a-lms-files', public: false, sizeLimit: 52428800 },
  { name: 'writing-avatars', public: true, sizeLimit: 10485760 },
  { name: 'listening-images', public: true, sizeLimit: 10485760 },
  { name: 'listening-audio', public: true, sizeLimit: 52428800 },
  { name: 'listening-video', public: true, sizeLimit: 104857600 },
];

// Initialize storage bucket on startup
async function initializeStorage() {
  try {
    const { data: buckets } = await supabase.storage.listBuckets();
    const existingNames = new Set((buckets || []).map(b => b.name));

    for (const bucket of REQUIRED_BUCKETS) {
      if (!existingNames.has(bucket.name)) {
        await supabase.storage.createBucket(bucket.name, {
          public: bucket.public,
          fileSizeLimit: bucket.sizeLimit,
        });
        console.log(`✅ Created storage bucket: ${bucket.name} (public: ${bucket.public})`);
      } else {
        console.log(`✅ Storage bucket already exists: ${bucket.name}`);
      }
    }
  } catch (error) {
    console.error('❌ Error initializing storage:', error);
  }
}

// Initialize storage on startup
initializeStorage();

// Initialize sample TPO and Test data
async function initializeSampleData() {
  try {
    // Check if sample data already exists
    const existingTPO1 = await kv.get('tpo:1');
    const existingTest1 = await kv.get('test:1');
    
    if (!existingTPO1) {
      // Create sample TPO 1
      const sampleTPO1 = {
        id: 'tpo-1',
        testNumber: 1,
        testType: 'TPO',
        year: 2024,
        month: 3,
        isOfficial: true,
        dateMemo: 'Sample TPO for demonstration',
        sections: [
          {
            id: 'reading-1',
            sectionType: 'Reading',
            instructions: 'Read the passage and answer the questions.',
            totalTime: 3600,
            questions: [
              {
                id: 'r1-q1',
                questionNumber: 1,
                questionText: 'What is the main idea of the passage?',
                questionType: 'Multiple Choice',
                options: ['Option A', 'Option B', 'Option C', 'Option D'],
                correctAnswer: 'Option A',
                explanation: 'This is the correct answer because...',
                difficulty: '보통'
              }
            ]
          },
          {
            id: 'listening-1',
            sectionType: 'Listening',
            instructions: 'Listen to the audio and answer the questions.',
            totalTime: 2400,
            questions: [
              {
                id: 'l1-q1',
                questionNumber: 1,
                questionText: 'What did the speaker mainly discuss?',
                questionType: 'Multiple Choice',
                options: ['Topic A', 'Topic B', 'Topic C', 'Topic D'],
                correctAnswer: 'Topic A',
                difficulty: '보통'
              }
            ]
          }
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      await kv.set('tpo:1', sampleTPO1);
      console.log('✅ Created sample TPO 1');
    }
    
    // Create sample TPO 2
    const existingTPO2 = await kv.get('tpo:2');
    if (!existingTPO2) {
      const sampleTPO2 = {
        id: 'tpo-2',
        testNumber: 2,
        testType: 'TPO',
        year: 2024,
        month: 4,
        isOfficial: true,
        dateMemo: 'Sample TPO 2 for demonstration',
        sections: [
          {
            id: 'reading-2',
            sectionType: 'Reading',
            instructions: 'Read the passage and answer the questions.',
            totalTime: 3600,
            questions: [
              {
                id: 'r2-q1',
                questionNumber: 1,
                questionText: 'Which of the following best describes the passage?',
                questionType: 'Multiple Choice',
                options: ['Description A', 'Description B', 'Description C', 'Description D'],
                correctAnswer: 'Description B',
                explanation: 'The passage indicates that...',
                difficulty: '보통'
              }
            ]
          },
          {
            id: 'speaking-2',
            sectionType: 'Speaking',
            instructions: 'Speak your response.',
            totalTime: 1200,
            questions: [
              {
                id: 's2-q1',
                questionNumber: 1,
                questionText: 'Do you prefer studying alone or in a group?',
                questionType: 'Independent Task',
                duration: 45,
                difficulty: '보통'
              }
            ]
          }
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      await kv.set('tpo:2', sampleTPO2);
      console.log('✅ Created sample TPO 2');
    }
    
    if (!existingTest1) {
      // Create sample Test 1
      const sampleTest1 = {
        id: 'test-1',
        testNumber: 1,
        testType: 'Test',
        year: 2024,
        month: 6,
        isOfficial: true,
        dateMemo: 'Sample Real Test for demonstration',
        sections: [
          {
            id: 'reading-t1',
            sectionType: 'Reading',
            instructions: 'Read the passage and answer the questions.',
            totalTime: 3600,
            questions: [
              {
                id: 'rt1-q1',
                questionNumber: 1,
                questionText: 'According to the passage, what is the primary purpose?',
                questionType: 'Multiple Choice',
                options: ['Purpose A', 'Purpose B', 'Purpose C', 'Purpose D'],
                correctAnswer: 'Purpose A',
                explanation: 'The passage clearly states...',
                difficulty: '보통'
              }
            ]
          },
          {
            id: 'writing-t1',
            sectionType: 'Writing',
            instructions: 'Write your essay response.',
            totalTime: 1800,
            questions: [
              {
                id: 'wt1-q1',
                questionNumber: 1,
                questionText: 'Do you agree or disagree with the following statement?',
                questionType: 'Essay',
                difficulty: '보통'
              }
            ]
          }
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      await kv.set('test:1', sampleTest1);
      console.log('✅ Created sample Test 1');
    }
  } catch (error) {
    console.error('❌ Error initializing sample data:', error);
  }
}

// Initialize sample data on startup
initializeSampleData();

// Retry helper for transient network errors
async function withRetry<T>(fn: () => Promise<T>, retries = 3, delayMs = 500): Promise<T> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const isTransient = err instanceof TypeError && 
        (String(err).includes('connection reset') || 
         String(err).includes('connection error') ||
         String(err).includes('SendRequest'));
      if (!isTransient || attempt === retries) throw err;
      console.log(`⚠️ Transient error on attempt ${attempt}/${retries}, retrying in ${delayMs}ms...`);
      await new Promise(r => setTimeout(r, delayMs * attempt));
    }
  }
  throw new Error('withRetry: unreachable');
}

// Helper function to normalize text (remove line breaks, trim whitespace, normalize case)
function normalizeText(text: string): string {
  if (!text) return "";
  return text
    .replace(/[\r\n\t]+/g, " ") // Replace line breaks and tabs with space
    .replace(/\s+/g, " ") // Replace multiple spaces with single space
    .trim(); // Remove leading/trailing whitespace
}

// Helper function to normalize word object
function normalizeWord(word: any) {
  return {
    english: normalizeText(word.english || ""),
    korean: normalizeText(word.korean || ""),
    synonyms: word.synonyms ? normalizeText(word.synonyms) : "",
    definition: word.definition ? normalizeText(word.definition) : "",
    chinese: word.chinese ? normalizeText(word.chinese) : undefined,
    example: word.example ? normalizeText(word.example) : undefined
  };
}

// Helper function to compare words with normalized matching
function wordsMatch(word1: any, word2: any): boolean {
  const normalized1 = normalizeWord(word1);
  const normalized2 = normalizeWord(word2);
  
  return normalized1.english.toLowerCase() === normalized2.english.toLowerCase() &&
         normalized1.korean.toLowerCase() === normalized2.korean.toLowerCase();
}

// Helper function to determine words per day based on tab type
const getWordsPerDay = (tabType: string): number => {
  // No limit for custom and etymology tabs (use a very large number)
  if (tabType === 'custom' || tabType === 'etymology') {
    return 999999; // Effectively unlimited - no restriction on words per day
  }
  if (tabType === 'toefl-hard') {
    return 50; // vol.2 uses 50 words per day (30 units × 50 words)
  }
  if (tabType === 'junior') {
    return 40; // vol.5 junior: 40 words per day (30 days × 40 words)
  }
  return 40; // toefl-easy default (only used for legacy index-based fallback)
};

// Helper function to check if a tab uses dayNumber-based storage (unlimited words per day)
// 모든 어휘 탭이 dayNumber 기반 저장을 사용하도록 통일
const isDayNumberTab = (tabType: string): boolean => {
  return tabType === 'custom' || tabType === 'etymology' || tabType === 'toefl-easy' || tabType === 'toefl-hard' || tabType === 'junior';
};

// Auto-migrate words from index-based to dayNumber-based storage (generic)
// toefl-easy: 40 words/day legacy, toefl-hard: 50 words/day
const migrateWordsToDayNumber = async (words: any[], tabType: string): Promise<any[]> => {
  if (words.length === 0) return words;

  // Check if migration is needed (words without dayNumber)
  const needsMigration = words.some(w => !w.dayNumber);
  if (!needsMigration) return words;

  const LEGACY_WORDS_PER_DAY = tabType === 'toefl-hard' ? 50 : 40;
  console.log(`[MIGRATION] Migrating ${words.length} ${tabType} words to dayNumber-based storage`);

  const migratedWords = words.map((word, index) => {
    if (word.dayNumber) return word; // Already has dayNumber
    const dayNum = Math.floor(index / LEGACY_WORDS_PER_DAY) + 1;
    return { ...word, dayNumber: dayNum };
  });

  // Save migrated words
  await kv.set(`vocabulary_words_${tabType}`, migratedWords);
  console.log(`[MIGRATION] Migration complete. Words distributed across ${Math.ceil(words.length / LEGACY_WORDS_PER_DAY)} days`);

  return migratedWords;
};

// Backward-compatible alias for toefl-easy migration
const migrateToeflEasyWords = async (words: any[]): Promise<any[]> => {
  return migrateWordsToDayNumber(words, 'toefl-easy');
};

// Enable logger
app.use('*', logger(console.log));

// Enable CORS for all routes and methods
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization", "x-admin-key"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// Health check endpoint
app.get("/make-server-e46cd33a/health", (c) => {
  return c.json({ status: "ok" });
});

// ============ Storage Bucket Init & Image Upload ============
// 버킷 수동 초기화 엔드포인트 — 호출 시 모든 필수 버킷 생성
app.post("/make-server-e46cd33a/init-buckets", async (c) => {
  try {
    await initializeStorage();
    const { data: buckets } = await supabase.storage.listBuckets();
    return c.json({
      success: true,
      buckets: (buckets || []).map(b => ({ name: b.name, public: b.public })),
    });
  } catch (error) {
    return c.json({ success: false, error: String(error) }, 500);
  }
});

// 이미지 업로드 엔드포인트 — base64 이미지를 받아 storage에 업로드 후 public URL 반환
app.post("/make-server-e46cd33a/upload-image", async (c) => {
  try {
    const body = await c.req.json();
    const { fileData, fileName, bucket, contentType } = body;

    if (!fileData || !fileName) {
      return c.json({ success: false, error: "fileData와 fileName이 필요합니다" }, 400);
    }

    const targetBucket = bucket || 'writing-avatars';

    // 버킷 존재 확인/생성
    const { data: buckets } = await supabase.storage.listBuckets();
    const exists = (buckets || []).some((b: any) => b.name === targetBucket);
    if (!exists) {
      await supabase.storage.createBucket(targetBucket, { public: true });
      console.log(`[STORAGE] Bucket '${targetBucket}' created`);
    }

    // base64 → binary
    const base64Raw = fileData.includes(",") ? fileData.split(",")[1] : fileData;
    const binaryStr = atob(base64Raw);
    const uint8 = Uint8Array.from(binaryStr, (ch) => ch.charCodeAt(0));
    const mime = contentType || (fileData.startsWith("data:image/png") ? "image/png" : "image/jpeg");

    const safeName = fileName.replace(/[^\w.\-]/g, "_");
    const filePath = `${Date.now()}-${safeName}`;

    const { error: uploadError } = await supabase.storage
      .from(targetBucket)
      .upload(filePath, uint8, { contentType: mime, upsert: false });

    if (uploadError) {
      return c.json({ success: false, error: uploadError.message }, 500);
    }

    const { data: urlData } = supabase.storage.from(targetBucket).getPublicUrl(filePath);
    if (!urlData?.publicUrl) {
      return c.json({ success: false, error: "Public URL 생성 실패" }, 500);
    }

    return c.json({ success: true, imageUrl: urlData.publicUrl, path: filePath });
  } catch (error) {
    console.error("upload-image error:", error);
    return c.json({ success: false, error: String(error) }, 500);
  }
});

// ===========================================
// VOCABULARY MANAGEMENT ENDPOINTS
// ===========================================

// Get all words for a specific tab type
app.get("/make-server-e46cd33a/vocabulary/:tabType", async (c) => {
  try {
    const tabType = c.req.param("tabType");
    console.log(`[GET VOCABULARY] Fetching words for tab: ${tabType}`);
    
    const key = `vocabulary_words_${tabType}`;
    let words;
    
    try {
      words = await withRetry(() => kv.get(key));
    } catch (kvError) {
      console.error(`[GET VOCABULARY] KV Store error:`, kvError);
      words = null;
    }
    
    // Auto-migrate toefl-easy and toefl-hard if needed (dayNumber 기반으로 통일)
    if ((tabType === 'toefl-easy' || tabType === 'toefl-hard') && words && words.length > 0) {
      words = await migrateWordsToDayNumber(words, tabType);
    }
    
    console.log(`[GET VOCABULARY] Tab: ${tabType}, Total words: ${words ? words.length : 0}`);
    return c.json({ words: words || [] });
  } catch (error) {
    console.error("Error fetching vocabulary words:", error);
    return c.json({ error: "Failed to fetch vocabulary words", details: error instanceof Error ? error.message : String(error) }, 500);
  }
});

// Get words for a specific tab type and day
app.get("/make-server-e46cd33a/vocabulary/:tabType/:day", async (c) => {
  try {
    const tabType = c.req.param("tabType");
    const day = parseInt(c.req.param("day"));
    const key = `vocabulary_words_${tabType}`;
    let allWords = await withRetry(() => kv.get(key)) || [];
    
    // Auto-migrate toefl-easy and toefl-hard if needed (dayNumber 기반으로 통일)
    if (tabType === 'toefl-easy' || tabType === 'toefl-hard') {
      allWords = await migrateWordsToDayNumber(allWords, tabType);
    }
    
    if (isDayNumberTab(tabType)) {
      // For dayNumber-based tabs, filter by dayNumber field
      const dayWords = allWords.filter((w: any) => w.dayNumber === day);
      return c.json({ words: dayWords });
    } else {
      // For index-based tabs (toefl-hard), use slice
      const startIndex = (day - 1) * getWordsPerDay(tabType);
      const endIndex = startIndex + getWordsPerDay(tabType);
      const dayWords = allWords.slice(startIndex, endIndex);
      return c.json({ words: dayWords });
    }
  } catch (error) {
    console.error("Error fetching vocabulary words for day:", error);
    return c.json({ error: "Failed to fetch vocabulary words", details: error.message }, 500);
  }
});

// Add a word to a specific tab type and day
app.post("/make-server-e46cd33a/vocabulary/:tabType", async (c) => {
  try {
    const tabType = c.req.param("tabType");
    const { word, day } = await c.req.json();
    const key = `vocabulary_words_${tabType}`;
    
    const allWords = await kv.get(key) || [];
    
    // For dayNumber-based tabs (custom, etymology, toefl-easy), add dayNumber to the word
    if (isDayNumberTab(tabType)) {
      const wordWithDay = { ...word, dayNumber: day };
      allWords.push(wordWithDay);
      console.log(`[ADD WORD] Added word to ${tabType}, DAY ${day}: ${word.english}`);
    } else {
      // For index-based tabs (toefl-hard), use index-based insertion
      const insertIndex = (day - 1) * getWordsPerDay(tabType);
      allWords.splice(insertIndex, 0, word);
      
      // Keep only wordsPerDay words per day - remove the last word if needed
      const dayStart = (day - 1) * getWordsPerDay(tabType);
      const dayEnd = dayStart + getWordsPerDay(tabType);
      if (allWords.slice(dayStart, dayEnd + 1).length > getWordsPerDay(tabType)) {
        allWords.splice(dayEnd, 1);
      }
    }
    
    await kv.set(key, allWords);
    return c.json({ success: true, words: allWords });
  } catch (error) {
    console.error("Error adding vocabulary word:", error);
    return c.json({ error: "Failed to add vocabulary word", details: error.message }, 500);
  }
});

// Update a word in a specific tab type and day
app.put("/make-server-e46cd33a/vocabulary/:tabType", async (c) => {
  try {
    const tabType = c.req.param("tabType");
    const { oldWord, newWord, day } = await c.req.json();
    const key = `vocabulary_words_${tabType}`;
    
    const allWords = await kv.get(key) || [];
    
    // Search in ALL words, not just the specific day
    const wordIndex = allWords.findIndex(w => 
      wordsMatch(w, oldWord)
    );
    
    if (wordIndex !== -1) {
      // For dayNumber-based tabs, preserve or add dayNumber
      if (isDayNumberTab(tabType)) {
        allWords[wordIndex] = { ...newWord, dayNumber: day };
      } else {
        allWords[wordIndex] = newWord;
      }
      await kv.set(key, allWords);
      return c.json({ success: true, words: allWords });
    } else {
      return c.json({ error: "Word not found" }, 404);
    }
  } catch (error) {
    console.error("Error updating vocabulary word:", error);
    return c.json({ error: "Failed to update vocabulary word", details: error.message }, 500);
  }
});

// Delete a word from a specific tab type and day
app.delete("/make-server-e46cd33a/vocabulary/:tabType", async (c) => {
  try {
    const tabType = c.req.param("tabType");
    const { word, day } = await c.req.json();
    const key = `vocabulary_words_${tabType}`;
    
    console.log(`[DELETE] Deleting word from ${tabType}:`, word);
    
    const allWords = await kv.get(key) || [];
    console.log(`[DELETE] Total words in ${tabType}: ${allWords.length}`);
    
    // Search in ALL words, not just the specific day
    // This is because the client shuffles words for display
    const wordIndex = allWords.findIndex(w => 
      wordsMatch(w, word)
    );
    
    if (wordIndex !== -1) {
      console.log(`[DELETE] Found word at global index ${wordIndex}, removing...`);
      allWords.splice(wordIndex, 1);
      await kv.set(key, allWords);
      console.log(`[DELETE] Word deleted successfully. Remaining words: ${allWords.length}`);
      return c.json({ success: true, words: allWords });
    } else {
      console.error(`[DELETE] Word not found in entire collection. Looking for:`, word);
      console.error(`[DELETE] Total words available:`, allWords.length);
      console.error(`[DELETE] First 5 words:`, allWords.slice(0, 5).map(w => ({ english: w.english, korean: w.korean })));
      return c.json({ 
        error: "Word not found", 
        details: `단어를 찾을 수 없습니다. English: ${word.english}, Korean: ${word.korean}`,
        totalWords: allWords.length,
        searchedWord: word
      }, 404);
    }
  } catch (error) {
    console.error("Error deleting vocabulary word:", error);
    return c.json({ error: "Failed to delete vocabulary word", details: error.message }, 500);
  }
});

// Get all days for a specific tab type
app.get("/make-server-e46cd33a/vocabulary-days/:tabType", async (c) => {
  try {
    const tabType = c.req.param("tabType");
    const key = `vocabulary_days_${tabType}`;
    const days = await withRetry(() => kv.get(key));
    
    // If no days exist, initialize with default 50 days
    if (!days || days.length === 0) {
      const defaultDays = Array.from({ length: 50 }, (_, i) => ({
        id: i + 1,
        name: `DAY ${i + 1}`
      }));
      await kv.set(key, defaultDays);
      return c.json({ days: defaultDays });
    }
    
    return c.json({ days });
  } catch (error) {
    console.error("Error fetching vocabulary days:", error);
    return c.json({ error: "Failed to fetch vocabulary days", details: error.message }, 500);
  }
});

// Add a day to a specific tab type
app.post("/make-server-e46cd33a/vocabulary-days/:tabType", async (c) => {
  try {
    const tabType = c.req.param("tabType");
    const { dayName } = await c.req.json();
    const key = `vocabulary_days_${tabType}`;

    const days = await kv.get(key) || [];
    const existingIds = new Set(days.map((d: any) => d.id));

    // id 를 이름에 포함된 숫자로부터 우선 도출 — 그래야 나중에 다중 DAY
    // 업로드에서 사용자가 텍스트에 쓰는 "DAY N" 마커(→ word.dayNumber = N)
    // 와 이 DAY 엔트리의 id 가 일치해서 새로 만든 DAY 에 단어가 제대로
    // 붙는다. 이름에서 숫자를 추출할 수 없거나 이미 사용 중이면
    // 기존처럼 max(id)+1 로 폴백.
    const nameMatch = String(dayName || '').match(/\d+/);
    let newId: number;
    if (nameMatch) {
      const nameNum = parseInt(nameMatch[0], 10);
      if (nameNum > 0 && !existingIds.has(nameNum)) {
        newId = nameNum;
      } else {
        newId = days.length > 0 ? Math.max(...days.map((d: any) => d.id)) + 1 : 1;
      }
    } else {
      newId = days.length > 0 ? Math.max(...days.map((d: any) => d.id)) + 1 : 1;
    }

    const newDay = { id: newId, name: dayName };

    days.push(newDay);
    await kv.set(key, days);

    return c.json({ success: true, days });
  } catch (error) {
    console.error("Error adding vocabulary day:", error);
    return c.json({ error: "Failed to add vocabulary day", details: error.message }, 500);
  }
});

// Update a day in a specific tab type
app.put("/make-server-e46cd33a/vocabulary-days/:tabType", async (c) => {
  try {
    const tabType = c.req.param("tabType");
    const { dayId, newName } = await c.req.json();
    const key = `vocabulary_days_${tabType}`;
    
    const days = await kv.get(key) || [];
    const updatedDays = days.map(day => 
      day.id === dayId ? { ...day, name: newName } : day
    );
    
    await kv.set(key, updatedDays);
    return c.json({ success: true, days: updatedDays });
  } catch (error) {
    console.error("Error updating vocabulary day:", error);
    return c.json({ error: "Failed to update vocabulary day", details: error.message }, 500);
  }
});

// Delete a day from a specific tab type
app.delete("/make-server-e46cd33a/vocabulary-days/:tabType", async (c) => {
  try {
    const tabType = c.req.param("tabType");
    const { dayId } = await c.req.json();
    const daysKey = `vocabulary_days_${tabType}`;
    const wordsKey = `vocabulary_words_${tabType}`;
    
    const days = await kv.get(daysKey) || [];
    let words = await kv.get(wordsKey) || [];
    
    const dayIndex = days.findIndex(d => d.id === dayId);
    if (dayIndex === -1) {
      return c.json({ error: "Day not found" }, 404);
    }
    
    if (isDayNumberTab(tabType)) {
      // For dayNumber-based tabs, remove words with matching dayNumber
      words = words.filter((w: any) => w.dayNumber !== dayId);
    } else {
      // For index-based tabs, remove words by index range
      const startIndex = dayIndex * getWordsPerDay(tabType);
      words.splice(startIndex, getWordsPerDay(tabType));
    }
    
    // Remove the day
    const updatedDays = days.filter(d => d.id !== dayId);
    
    await kv.set(daysKey, updatedDays);
    await kv.set(wordsKey, words);
    
    return c.json({ success: true, days: updatedDays, words });
  } catch (error) {
    console.error("Error deleting vocabulary day:", error);
    return c.json({ error: "Failed to delete vocabulary day", details: error.message }, 500);
  }
});

// Full reset: 특정 탭의 모든 단어를 지우고 DAY 목록을 DAY 1..N (기본 50) 로
// 완전히 초기화. 완전히 비어있는 상태에서 처음부터 다시 채워넣고 싶을 때 사용.
// 되돌릴 수 없으므로 UI 에서 확인 후 호출할 것.
app.post("/make-server-e46cd33a/vocabulary-reset/:tabType", async (c) => {
  try {
    const tabType = c.req.param("tabType");
    const body = (await c.req.json().catch(() => ({}))) as { upTo?: number };
    const target = Math.max(1, Math.min(200, Number(body.upTo) || 50));

    const wordsKey = `vocabulary_words_${tabType}`;
    const daysKey = `vocabulary_days_${tabType}`;

    const defaultDays = Array.from({ length: target }, (_, i) => ({
      id: i + 1,
      name: `DAY ${i + 1}`,
    }));

    await kv.set(wordsKey, []);
    await kv.set(daysKey, defaultDays);

    return c.json({ success: true, words: [], days: defaultDays });
  } catch (error) {
    console.error("Error resetting vocabulary:", error);
    return c.json({ error: "Failed to reset vocabulary", details: error.message }, 500);
  }
});

// Restore DAY 1 ~ DAY N (default 50). Ensures each id 1..N exists with
// name "DAY <id>". Existing days (including any with the same id but a
// custom name) are preserved as-is. Extra days beyond N are also kept.
// Used to recover from accidental deletions in the DAY 선택 grid.
app.post("/make-server-e46cd33a/vocabulary-days/:tabType/restore", async (c) => {
  try {
    const tabType = c.req.param("tabType");
    const { upTo } = (await c.req.json().catch(() => ({}))) as { upTo?: number };
    const target = Math.max(1, Math.min(200, Number(upTo) || 50));
    const key = `vocabulary_days_${tabType}`;

    const days = (await kv.get(key)) || [];
    const existingIds = new Set(days.map((d: any) => d.id));

    let added = 0;
    for (let i = 1; i <= target; i++) {
      if (!existingIds.has(i)) {
        days.push({ id: i, name: `DAY ${i}` });
        added++;
      }
    }

    if (added > 0) {
      await kv.set(key, days);
    }

    return c.json({ success: true, days, added });
  } catch (error) {
    console.error("Error restoring vocabulary days:", error);
    return c.json({ error: "Failed to restore vocabulary days", details: error.message }, 500);
  }
});

// Delete all words in a specific day (without deleting the day itself)
app.delete("/make-server-e46cd33a/vocabulary-clear-day/:tabType", async (c) => {
  try {
    const tabType = c.req.param("tabType");
    const { day } = await c.req.json();
    const wordsKey = `vocabulary_words_${tabType}`;
    
    let words = await kv.get(wordsKey) || [];
    
    console.log(`[CLEAR DAY] Clearing words for day ${day} in ${tabType}`);
    console.log(`[CLEAR DAY] Total words before: ${words.length}`);
    
    if (isDayNumberTab(tabType)) {
      // For dayNumber-based tabs, filter out words with matching dayNumber
      words = words.filter((w: any) => w.dayNumber !== day);
    } else {
      // For index-based tabs, remove words by index range
      const startIndex = (day - 1) * getWordsPerDay(tabType);
      words.splice(startIndex, getWordsPerDay(tabType));
    }
    
    console.log(`[CLEAR DAY] Total words after: ${words.length}`);
    
    await kv.set(wordsKey, words);
    
    return c.json({ success: true, words });
  } catch (error) {
    console.error("Error clearing day words:", error);
    return c.json({ error: "Failed to clear day words", details: error.message }, 500);
  }
});

// Initialize vocabulary data for a tab type (if not exists)
app.post("/make-server-e46cd33a/vocabulary-init/:tabType", async (c) => {
  try {
    const tabType = c.req.param("tabType");
    const { words } = await c.req.json();
    const wordsKey = `vocabulary_words_${tabType}`;
    const daysKey = `vocabulary_days_${tabType}`;
    
    // Check if data already exists
    const existingWords = await kv.get(wordsKey);
    if (existingWords && existingWords.length > 0) {
      return c.json({ success: true, message: "Data already exists" });
    }
    
    // Initialize words and days
    await kv.set(wordsKey, words || []);
    
    const defaultDays = Array.from({ length: 50 }, (_, i) => ({
      id: i + 1,
      name: `DAY ${i + 1}`
    }));
    await kv.set(daysKey, defaultDays);
    
    return c.json({ success: true, message: "Vocabulary data initialized" });
  } catch (error) {
    console.error("Error initializing vocabulary data:", error);
    return c.json({ error: "Failed to initialize vocabulary data", details: error.message }, 500);
  }
});

// Get user's vocabulary learning progress (for future user tracking)
app.get("/make-server-e46cd33a/vocabulary-progress/:userId/:tabType", async (c) => {
  try {
    const userId = c.req.param("userId");
    const tabType = c.req.param("tabType");
    const key = `vocabulary_progress_${userId}_${tabType}`;
    
    const progress = await kv.get(key) || {
      completedDays: [],
      masteredWords: [],
      reviewWords: [],
      lastStudied: null
    };
    
    return c.json({ progress });
  } catch (error) {
    console.error("Error fetching vocabulary progress:", error);
    return c.json({ error: "Failed to fetch vocabulary progress", details: error.message }, 500);
  }
});

// Update user's vocabulary learning progress
app.post("/make-server-e46cd33a/vocabulary-progress/:userId/:tabType", async (c) => {
  try {
    const userId = c.req.param("userId");
    const tabType = c.req.param("tabType");
    const progressData = await c.req.json();
    const key = `vocabulary_progress_${userId}_${tabType}`;

    await kv.set(key, {
      ...progressData,
      lastStudied: new Date().toISOString()
    });

    return c.json({ success: true });
  } catch (error) {
    console.error("Error updating vocabulary progress:", error);
    return c.json({ error: "Failed to update vocabulary progress", details: error.message }, 500);
  }
});

// ── Vocabulary Typing Game — 게이미피케이션 통계 (XP/레벨/스트릭/일일 미션) ──
// key: game_stats_<ownerName>
// value: { xp, level, streakCurrent, streakBest, lastPlayedDate, bestScore, bestCombo,
//          totalGames, totalWordsLearned, dailyMissionsDate, dailyMissions[] }
app.get("/make-server-e46cd33a/game-stats/:ownerName", async (c) => {
  try {
    const ownerName = c.req.param("ownerName");
    const key = `game_stats_${ownerName}`;
    const stats = await kv.get(key) || null;
    return c.json({ stats });
  } catch (error) {
    console.error("Error fetching game stats:", error);
    return c.json({ error: "Failed to fetch game stats", details: error.message }, 500);
  }
});

app.post("/make-server-e46cd33a/game-stats/:ownerName", async (c) => {
  try {
    const ownerName = c.req.param("ownerName");
    const stats = await c.req.json();
    const key = `game_stats_${ownerName}`;
    await kv.set(key, { ...stats, updatedAt: new Date().toISOString() });
    return c.json({ success: true });
  } catch (error) {
    console.error("Error updating game stats:", error);
    return c.json({ error: "Failed to update game stats", details: error.message }, 500);
  }
});

// ── Vocabulary 약점 단어 (놓친/오답 단어) — Typing Game 약점 복습 모드에서 우선 출제 ──
// key: weak_words_<ownerName>
// value: { english, korean, source?, missedAt, count }[]  (최대 200개, 오래된 것 순 제거)
app.get("/make-server-e46cd33a/weak-words/:ownerName", async (c) => {
  try {
    const ownerName = c.req.param("ownerName");
    const key = `weak_words_${ownerName}`;
    const words = await kv.get(key) || [];
    return c.json({ words });
  } catch (error) {
    console.error("Error fetching weak words:", error);
    return c.json({ error: "Failed to fetch weak words", details: error.message }, 500);
  }
});

app.post("/make-server-e46cd33a/weak-words/:ownerName", async (c) => {
  try {
    const ownerName = c.req.param("ownerName");
    const { words } = await c.req.json();
    if (!Array.isArray(words)) return c.json({ error: 'words 배열 필요' }, 400);
    const key = `weak_words_${ownerName}`;
    // 최대 200개 유지 (오래된 것부터 절단)
    const trimmed = words.slice(-200);
    await kv.set(key, trimmed);
    return c.json({ success: true, count: trimmed.length });
  } catch (error) {
    console.error("Error updating weak words:", error);
    return c.json({ error: "Failed to update weak words", details: error.message }, 500);
  }
});

// ── 학생 탈퇴/삭제 시 kv_store 에 저장된 모든 학생 소유 데이터 일괄 제거 ──
// body: { ownerName?: string, userId?: string } — 둘 중 하나 이상 필수.
//   * ownerName 기반 키:  game_stats_<ownerName>
//   * userId 기반 키:     vocabulary_progress_<userId>_*
// SATVocaTest 결과·라이센스는 별도 Supabase 테이블에 있어 이 엔드포인트 범위 밖.
app.delete("/make-server-e46cd33a/user-data", async (c) => {
  try {
    const body = await c.req.json();
    const ownerName = (body?.ownerName || '').trim();
    const userId = (body?.userId || '').trim();
    if (!ownerName && !userId) {
      return c.json({ error: 'ownerName 또는 userId 중 하나 이상 필요' }, 400);
    }
    const deleted: string[] = [];

    // 1) ownerName 기반 게임 통계 + 약점 단어 목록
    if (ownerName) {
      for (const key of [`game_stats_${ownerName}`, `weak_words_${ownerName}`]) {
        try { await kv.del(key); deleted.push(key); } catch (err) {
          console.warn(`[user-data:delete] ${key} 삭제 실패`, err);
        }
      }
    }

    // 2) userId 기반 vocabulary_progress (5개 tabType × userId)
    if (userId) {
      const progressPrefix = `vocabulary_progress_${userId}_`;
      try {
        // getByPrefix 는 value 만 반환하지만 like 쿼리로 직접 삭제
        const supa = (globalThis as any).SUPABASE_CLIENT_FOR_DELETE || null;
        // 안전하게: 서비스 롤 client 로 like 삭제
        const { createClient } = await import("jsr:@supabase/supabase-js@2.49.8");
        const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
        const { error, count } = await sb
          .from('kv_store_e46cd33a')
          .delete({ count: 'exact' })
          .like('key', `${progressPrefix}%`);
        if (error) throw error;
        deleted.push(`${progressPrefix}* (${count ?? 0} rows)`);
      } catch (err) {
        console.warn(`[user-data:delete] vocabulary_progress prefix 삭제 실패`, err);
      }
    }

    return c.json({ success: true, deleted });
  } catch (error) {
    console.error("Error deleting user data:", error);
    return c.json({ error: "Failed to delete user data", details: (error as any).message }, 500);
  }
});

// Bulk upload words to a specific tab type
app.post("/make-server-e46cd33a/vocabulary-bulk/:tabType", async (c) => {
  try {
    const tabType = c.req.param("tabType");
    const { words, targetDay, replaceExisting } = await c.req.json();
    const key = `vocabulary_words_${tabType}`;
    
    let allWords = await kv.get(key) || [];
    
    // For dayNumber-based tabs (custom, etymology, toefl-easy), add dayNumber to each word and just append
    if (isDayNumberTab(tabType)) {
      if (replaceExisting) {
        // Remove existing words for this day
        allWords = allWords.filter((w: any) => w.dayNumber !== targetDay);
      }
      
      // Add dayNumber to new words and append them
      const wordsWithDay = words.map(w => ({ ...w, dayNumber: targetDay }));
      allWords.push(...wordsWithDay);
      
      console.log(`[BULK UPLOAD] ${tabType}: Added ${wordsWithDay.length} words to DAY ${targetDay}`);
    } else {
      // For index-based tabs (toefl-hard), use index-based insertion
      if (replaceExisting) {
        // Replace all words for the target day
        const dayStart = (targetDay - 1) * getWordsPerDay(tabType);
        const dayEnd = dayStart + getWordsPerDay(tabType);
        
        // Remove existing words for this day
        allWords.splice(dayStart, Math.min(getWordsPerDay(tabType), allWords.length - dayStart));
        
        // Insert new words (limited to wordsPerDay)
        const wordsToInsert = words.slice(0, getWordsPerDay(tabType));
        allWords.splice(dayStart, 0, ...wordsToInsert);
      } else {
        // Append words to the target day
        const dayStart = (targetDay - 1) * getWordsPerDay(tabType);
        allWords.splice(dayStart, 0, ...words);
        
        // Keep only wordsPerDay words per day
        const dayEnd = dayStart + getWordsPerDay(tabType);
        if (allWords.slice(dayStart, dayEnd + words.length).length > getWordsPerDay(tabType)) {
          const excessCount = allWords.slice(dayStart, dayEnd + words.length).length - getWordsPerDay(tabType);
          allWords.splice(dayEnd, excessCount);
        }
      }
    }
    
    await kv.set(key, allWords);
    return c.json({ success: true, words: allWords, uploadedCount: words.length });
  } catch (error) {
    console.error("Error bulk uploading vocabulary words:", error);
    return c.json({ error: "Failed to bulk upload vocabulary words", details: error.message }, 500);
  }
});

// Bulk upload words across multiple days
app.post("/make-server-e46cd33a/vocabulary-bulk-multi/:tabType", async (c) => {
  try {
    const tabType = c.req.param("tabType");
    const { wordsByDay, replaceExisting } = (await c.req.json()) as { wordsByDay: Record<string, any[]>; replaceExisting?: boolean }; // Format: { 1: [words], 2: [words], ... }
    const key = `vocabulary_words_${tabType}`;
    
    let allWords = await kv.get(key) || [];
    let totalUploaded = 0;
    
    if (isDayNumberTab(tabType)) {
      // For dayNumber-based tabs (custom, etymology, toefl-easy), add dayNumber field to each word
      for (const [dayStr, dayWords] of Object.entries(wordsByDay)) {
        const day = parseInt(dayStr);
        
        if (replaceExisting) {
          // Remove existing words for this day
          allWords = allWords.filter((w: any) => w.dayNumber !== day);
        }
        
        // If dayWords is empty, skip (already removed above)
        if (Array.isArray(dayWords) && dayWords.length === 0) {
          console.log(`[BULK-MULTI] ${tabType} DAY ${day} skipped (all words removed)`);
          continue;
        }
        
        // Add dayNumber to each word and append
        const wordsWithDay = dayWords.map(w => ({ ...w, dayNumber: day }));
        allWords.push(...wordsWithDay);
        totalUploaded += wordsWithDay.length;
        console.log(`[BULK-MULTI] ${tabType} DAY ${day}: uploaded ${wordsWithDay.length} words`);
      }
    } else {
      // For index-based tabs (toefl-hard), use index-based insertion
      for (const [dayStr, dayWords] of Object.entries(wordsByDay)) {
        const day = parseInt(dayStr);
        const dayStart = (day - 1) * getWordsPerDay(tabType);
        
        // Remove existing words for this day
        const wordsToRemove = Math.min(getWordsPerDay(tabType), allWords.length - dayStart);
        if (wordsToRemove > 0) {
          allWords.splice(dayStart, wordsToRemove);
        }
        
        // If dayWords is empty, skip this day (remove all words but don't add any)
        if (Array.isArray(dayWords) && dayWords.length === 0) {
          console.log(`[BULK-MULTI] DAY ${day} skipped (all words removed)`);
          continue;
        }
        
        // Insert new words (limited to wordsPerDay)
        const wordsToInsert = dayWords.slice(0, getWordsPerDay(tabType));
        allWords.splice(dayStart, 0, ...wordsToInsert);
        totalUploaded += wordsToInsert.length;
        console.log(`[BULK-MULTI] DAY ${day}: uploaded ${wordsToInsert.length} words`);
      }
    }
    
    await kv.set(key, allWords);
    return c.json({ success: true, words: allWords, totalUploaded });
  } catch (error) {
    console.error("Error multi-day bulk uploading vocabulary words:", error);
    return c.json({ error: "Failed to multi-day bulk upload vocabulary words", details: error.message }, 500);
  }
});

// Normalize all existing words in a tab type (cleanup utility)
app.post("/make-server-e46cd33a/vocabulary-normalize/:tabType", async (c) => {
  try {
    const tabType = c.req.param("tabType");
    const key = `vocabulary_words_${tabType}`;
    
    const allWords = await kv.get(key) || [];
    console.log(`[NORMALIZE] Normalizing ${allWords.length} words in ${tabType}`);
    
    // Normalize all words
    const normalizedWords = allWords.map((word: any) => ({
      english: normalizeText(word.english || ""),
      korean: normalizeText(word.korean || ""),
      synonyms: word.synonyms ? normalizeText(word.synonyms) : "",
      definition: word.definition ? normalizeText(word.definition) : "",
      example: word.example ? normalizeText(word.example) : undefined
    }));
    
    await kv.set(key, normalizedWords);
    console.log(`[NORMALIZE] Successfully normalized ${normalizedWords.length} words`);
    
    return c.json({ 
      success: true, 
      message: `Normalized ${normalizedWords.length} words in ${tabType}`,
      words: normalizedWords 
    });
  } catch (error) {
    console.error("Error normalizing vocabulary words:", error);
    return c.json({ error: "Failed to normalize vocabulary words", details: error.message }, 500);
  }
});

// Rearrange words from 60×30 to 40×45 format (for toefl-hard migration)
app.post("/make-server-e46cd33a/vocabulary-rearrange/:tabType", async (c) => {
  try {
    const tabType = c.req.param("tabType");
    const wordsKey = `vocabulary_words_${tabType}`;
    const daysKey = `vocabulary_days_${tabType}`;
    
    const allWords = await kv.get(wordsKey) || [];
    console.log(`[REARRANGE] Starting rearrangement for ${tabType}`);
    console.log(`[REARRANGE] Current word count: ${allWords.length}`);
    
    // No need to rearrange if not enough words
    if (allWords.length === 0) {
      return c.json({ 
        success: false, 
        message: "No words to rearrange" 
      });
    }
    
    // For toefl-hard: rearrange from 60×30 (1800) to 40×45 (1800)
    if (tabType === 'toefl-hard') {
      // Words are already in flat array, just need to update days
      const newDayCount = Math.ceil(allWords.length / 40);
      console.log(`[REARRANGE] Creating ${newDayCount} days for ${allWords.length} words`);
      
      const newDays = Array.from({ length: newDayCount }, (_, i) => ({
        id: i + 1,
        name: `DAY ${i + 1}`
      }));
      
      await kv.set(daysKey, newDays);
      console.log(`[REARRANGE] Successfully updated to ${newDays.length} days`);
      
      return c.json({ 
        success: true, 
        message: `Rearranged ${allWords.length} words into ${newDays.length} days (40 words per day)`,
        totalWords: allWords.length,
        totalDays: newDays.length,
        wordsPerDay: 40
      });
    } else {
      return c.json({ 
        success: false, 
        message: `Rearrangement not needed for ${tabType}` 
      });
    }
  } catch (error) {
    console.error("Error rearranging vocabulary words:", error);
    return c.json({ error: "Failed to rearrange vocabulary words", details: error.message }, 500);
  }
});

// ==============================================
// Advertisement Management Routes
// ==============================================

// Get all advertisements
app.get('/make-server-e46cd33a/advertisements', async (c) => {
  try {
    const ads = await kv.getByPrefix('advertisement:');
    const sortedAds = ads.sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    return c.json(sortedAds);
  } catch (error) {
    console.error('Error loading advertisements:', error);
    return c.json({ error: 'Failed to load advertisements' }, 500);
  }
});

// Create or update advertisement
app.post('/make-server-e46cd33a/advertisements', async (c) => {
  try {
    const ad = await c.req.json();
    await kv.set(`advertisement:${ad.id}`, ad);
    console.log('✅ Advertisement saved:', ad.id);
    return c.json({ success: true, ad });
  } catch (error) {
    console.error('Error saving advertisement:', error);
    return c.json({ error: 'Failed to save advertisement' }, 500);
  }
});

// Update advertisement
app.put('/make-server-e46cd33a/advertisements', async (c) => {
  try {
    const ad = await c.req.json();
    await kv.set(`advertisement:${ad.id}`, ad);
    console.log('✅ Advertisement updated:', ad.id);
    return c.json({ success: true, ad });
  } catch (error) {
    console.error('Error updating advertisement:', error);
    return c.json({ error: 'Failed to update advertisement' }, 500);
  }
});

// Delete advertisement
app.delete('/make-server-e46cd33a/advertisements/:id', async (c) => {
  try {
    const id = c.req.param('id');
    await kv.del(`advertisement:${id}`);
    console.log('✅ Advertisement deleted:', id);
    return c.json({ success: true });
  } catch (error) {
    console.error('Error deleting advertisement:', error);
    return c.json({ error: 'Failed to delete advertisement' }, 500);
  }
});

// Get active advertisements (for display)
app.get('/make-server-e46cd33a/advertisements/active', async (c) => {
  try {
    const ads = await kv.getByPrefix('advertisement:');
    const activeAds = ads
      .filter(ad => ad.isActive)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return c.json(activeAds);
  } catch (error) {
    console.error('Error loading active advertisements:', error);
    return c.json({ error: 'Failed to load active advertisements' }, 500);
  }
});

// ==============================================
// Shared JSON document routes
// ==============================================

const registerJsonDocumentRoutes = (path: string, storageKey: string) => {
  app.get(path, async (c) => {
    try {
      const value = await kv.get(storageKey);
      return c.json(value ?? []);
    } catch (error) {
      console.error(`Error loading ${storageKey}:`, error);
      return c.json({ error: `Failed to load ${storageKey}` }, 500);
    }
  });

  app.post(path, async (c) => {
    try {
      const payload = await c.req.json();
      await kv.set(storageKey, payload);
      return c.json({ success: true, data: payload });
    } catch (error) {
      console.error(`Error saving ${storageKey}:`, error);
      return c.json({ error: `Failed to save ${storageKey}` }, 500);
    }
  });
};

const registerAppendableCollectionRoutes = (path: string, storageKey: string) => {
  app.get(path, async (c) => {
    try {
      const value = await kv.get(storageKey);
      return c.json(Array.isArray(value) ? value : []);
    } catch (error) {
      console.error(`Error loading ${storageKey}:`, error);
      return c.json({ error: `Failed to load ${storageKey}` }, 500);
    }
  });

  app.post(path, async (c) => {
    try {
      const payload = await c.req.json();
      if (Array.isArray(payload)) {
        await kv.set(storageKey, payload);
        return c.json({ success: true, data: payload });
      }

      const existing = await kv.get(storageKey);
      const nextValue = Array.isArray(existing) ? [payload, ...existing] : [payload];
      await kv.set(storageKey, nextValue);
      return c.json({ success: true, data: nextValue });
    } catch (error) {
      console.error(`Error saving ${storageKey}:`, error);
      return c.json({ error: `Failed to save ${storageKey}` }, 500);
    }
  });
};

registerJsonDocumentRoutes('/make-server-e46cd33a/lms-contents', 'lms-contents');
registerJsonDocumentRoutes('/make-server-e46cd33a/reports', 'reports');
registerJsonDocumentRoutes('/make-server-e46cd33a/students', 'students');
registerJsonDocumentRoutes('/make-server-e46cd33a/question-types-config', 'question-types-config');
registerJsonDocumentRoutes('/make-server-e46cd33a/training-config', 'training-config');
registerAppendableCollectionRoutes('/make-server-e46cd33a/test-results', 'test-results');
registerAppendableCollectionRoutes('/make-server-e46cd33a/training-results', 'training-results');
registerAppendableCollectionRoutes('/make-server-e46cd33a/question-types-results', 'question-types-results');

// ==============================================
// TPO/Test Data Management Routes
// ==============================================

// Get all TPO tests metadata (list)
app.get('/make-server-e46cd33a/tpo-tests', async (c) => {
  try {
    const raw = await kv.getByPrefix('tpo:');
    // Defensive filter: some legacy/rogue key under the 'tpo:' prefix may
    // have accidentally stored an entire array (or other non-test shape)
    // instead of a single test object. Returning that as-is bloats the
    // response (nested arrays inside the array) and slows down every
    // client that loads TPO tests. Only keep entries that actually look
    // like a single TPOTest object.
    const tests = raw.filter((t: any) => t && !Array.isArray(t) && typeof t === 'object' && typeof t.testNumber !== 'undefined');
    return c.json(tests);
  } catch (error) {
    console.error('Error loading TPO tests:', error);
    return c.json({ error: 'Failed to load TPO tests' }, 500);
  }
});

// Get specific TPO test by number
app.get('/make-server-e46cd33a/tpo-tests/:number', async (c) => {
  try {
    const number = c.req.param('number');
    const test = await kv.get(`tpo:${number}`);
    if (!test) {
      return c.json({ error: 'Test not found' }, 404);
    }
    return c.json(test);
  } catch (error) {
    console.error('Error loading TPO test:', error);
    return c.json({ error: 'Failed to load TPO test' }, 500);
  }
});

// Save TPO test
app.post('/make-server-e46cd33a/tpo-tests', async (c) => {
  try {
    const test = await c.req.json();
    // Guard: this endpoint saves exactly ONE test under 'tpo:{testNumber}'.
    // If an array (or anything without a valid testNumber) ever gets sent
    // here by mistake, saving it would corrupt every future
    // kv.getByPrefix('tpo:') read with a giant nested blob. Reject instead.
    if (Array.isArray(test) || typeof test !== 'object' || test === null || typeof test.testNumber === 'undefined') {
      return c.json({ error: 'Invalid TPO test payload: expected a single test object with a testNumber' }, 400);
    }
    await kv.set(`tpo:${test.testNumber}`, test);
    return c.json({ success: true, test });
  } catch (error) {
    console.error('Error saving TPO test:', error);
    return c.json({ error: 'Failed to save TPO test' }, 500);
  }
});

// Get all Real tests metadata (list)
app.get('/make-server-e46cd33a/test-tests', async (c) => {
  try {
    const raw = await kv.getByPrefix('test:');
    const tests = raw.filter((t: any) => t && !Array.isArray(t) && typeof t === 'object' && typeof t.testNumber !== 'undefined');
    return c.json(tests);
  } catch (error) {
    console.error('Error loading Real tests:', error);
    return c.json({ error: 'Failed to load Real tests' }, 500);
  }
});

// Get specific Real test by number
app.get('/make-server-e46cd33a/test-tests/:number', async (c) => {
  try {
    const number = c.req.param('number');
    const test = await kv.get(`test:${number}`);
    if (!test) {
      return c.json({ error: 'Test not found' }, 404);
    }
    return c.json(test);
  } catch (error) {
    console.error('Error loading Real test:', error);
    return c.json({ error: 'Failed to load Real test' }, 500);
  }
});

// Save Real test
app.post('/make-server-e46cd33a/test-tests', async (c) => {
  try {
    const test = await c.req.json();
    if (Array.isArray(test) || typeof test !== 'object' || test === null || typeof test.testNumber === 'undefined') {
      return c.json({ error: 'Invalid Real test payload: expected a single test object with a testNumber' }, 400);
    }
    await kv.set(`test:${test.testNumber}`, test);
    return c.json({ success: true, test });
  } catch (error) {
    console.error('Error saving Real test:', error);
    return c.json({ error: 'Failed to save Real test' }, 500);
  }
});

// Get all Training tests metadata (list)
app.get('/make-server-e46cd33a/training-tests', async (c) => {
  try {
    const raw = await kv.getByPrefix('training:');
    const tests = raw.filter((t: any) => t && !Array.isArray(t) && typeof t === 'object' && typeof t.testNumber !== 'undefined');
    return c.json(tests);
  } catch (error) {
    console.error('Error loading Training tests:', error);
    return c.json({ error: 'Failed to load Training tests' }, 500);
  }
});

// Get specific Training test by number
app.get('/make-server-e46cd33a/training-tests/:number', async (c) => {
  try {
    const number = c.req.param('number');
    const test = await kv.get(`training:${number}`);
    if (!test) {
      return c.json({ error: 'Test not found' }, 404);
    }
    return c.json(test);
  } catch (error) {
    console.error('Error loading Training test:', error);
    return c.json({ error: 'Failed to load Training test' }, 500);
  }
});

// Save Training test
app.post('/make-server-e46cd33a/training-tests', async (c) => {
  try {
    const test = await c.req.json();
    if (Array.isArray(test) || typeof test !== 'object' || test === null || typeof test.testNumber === 'undefined') {
      return c.json({ error: 'Invalid Training test payload: expected a single test object with a testNumber' }, 400);
    }
    await kv.set(`training:${test.testNumber}`, test);
    return c.json({ success: true, test });
  } catch (error) {
    console.error('Error saving Training test:', error);
    return c.json({ error: 'Failed to save Training test' }, 500);
  }
});

// Delete TPO test
app.delete('/make-server-e46cd33a/tpo-tests/:number', async (c) => {
  try {
    const number = c.req.param('number');
    await kv.del(`tpo:${number}`);
    return c.json({ success: true });
  } catch (error) {
    console.error('Error deleting TPO test:', error);
    return c.json({ error: 'Failed to delete TPO test' }, 500);
  }
});

// Delete Real test
app.delete('/make-server-e46cd33a/real-tests/:number', async (c) => {
  try {
    const number = c.req.param('number');
    await kv.del(`test:${number}`);
    return c.json({ success: true });
  } catch (error) {
    console.error('Error deleting Real test:', error);
    return c.json({ error: 'Failed to delete Real test' }, 500);
  }
});

// Delete Test test
app.delete('/make-server-e46cd33a/test-tests/:number', async (c) => {
  try {
    const number = c.req.param('number');
    await kv.del(`test:${number}`);
    return c.json({ success: true });
  } catch (error) {
    console.error('Error deleting Test test:', error);
    return c.json({ error: 'Failed to delete Test test' }, 500);
  }
});

// Delete Training test
app.delete('/make-server-e46cd33a/training-tests/:number', async (c) => {
  try {
    const number = c.req.param('number');
    await kv.del(`training:${number}`);
    return c.json({ success: true });
  } catch (error) {
    console.error('Error deleting Training test:', error);
    return c.json({ error: 'Failed to delete Training test' }, 500);
  }
});

// ── Supabase Auth 세션 발급 헬퍼 ──
// 이메일 인증번호 검증에 성공한 뒤 호출한다.
// 1) Auth 유저가 없으면 생성(이메일 확인 완료 상태) 2) 매직링크 토큰 해시를 발급해 반환.
// 프론트엔드는 이 token_hash 를 supabase.auth.verifyOtp 로 교환해 진짜 세션을 만든다.
async function issueAuthSession(email: string): Promise<{ tokenHash: string } | { error: string }> {
  const emailLower = String(email).toLowerCase();
  try {
    // 유저 생성 시도 (이미 있으면 무시)
    const { error: createErr } = await supabase.auth.admin.createUser({
      email: emailLower,
      email_confirm: true,
    });
    if (createErr && !/already|registered|exists/i.test(createErr.message)) {
      console.error('createUser error:', createErr.message);
    }

    // 매직링크 생성 → token_hash 확보
    const { data, error } = await supabase.auth.admin.generateLink({
      type: 'magiclink',
      email: emailLower,
    });
    if (error || !data?.properties?.hashed_token) {
      console.error('generateLink error:', error?.message);
      return { error: '세션 발급에 실패했어요.' };
    }
    return { tokenHash: data.properties.hashed_token };
  } catch (err) {
    console.error('issueAuthSession error:', err);
    return { error: '세션 발급 중 오류가 발생했어요.' };
  }
}

// ── 관리자: 아이디 계정 비밀번호 재설정 ──
// 아이디 계정은 합성 이메일(@members.allmyexam.com)이라 메일로 재설정 링크를 보낼 수 없다.
// 관리자가 CMS 에서 새 비밀번호를 직접 지정한다.
// 보호: 요청 헤더 x-admin-key 가 서버 비밀값 ADMIN_RESET_KEY 와 일치해야 함
//       (supabase secrets set ADMIN_RESET_KEY=... — 클라이언트 번들에는 없음)
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function findAuthUserIdByEmail(emailLower: string): Promise<string | null> {
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const users = data?.users || [];
    const hit = users.find((u: any) => String(u.email || '').toLowerCase() === emailLower);
    if (hit) return hit.id;
    if (users.length < 1000) return null;
  }
  return null;
}

app.post('/make-server-e46cd33a/admin/users/reset-password', async (c) => {
  try {
    const adminKey = Deno.env.get('ADMIN_RESET_KEY') || '';
    if (!adminKey) {
      return c.json({ error: '서버에 ADMIN_RESET_KEY 가 설정되지 않았어요.' }, 503);
    }
    const provided = c.req.header('x-admin-key') || '';
    if (!safeEqual(provided, adminKey)) {
      return c.json({ error: '관리자 키가 올바르지 않아요.' }, 401);
    }

    const { username, newPassword } = await c.req.json();
    const uname = String(username || '').trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(uname)) {
      return c.json({ error: '아이디 형식이 올바르지 않아요. (영문/숫자/밑줄 3~20자)' }, 400);
    }
    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      return c.json({ error: '새 비밀번호는 6자 이상이어야 해요.' }, 400);
    }

    const emailLower = `${uname}@members.allmyexam.com`;
    const userId = await findAuthUserIdByEmail(emailLower);
    if (!userId) {
      return c.json({ error: `'${uname}' 아이디로 가입된 계정이 없어요. (Google/이메일로 가입했을 수 있어요)` }, 404);
    }

    const { error: updateErr } = await supabase.auth.admin.updateUserById(userId, {
      password: newPassword,
      email_confirm: true,
    });
    if (updateErr) {
      console.error('reset-password updateUserById error:', updateErr.message);
      return c.json({ error: '비밀번호 변경에 실패했어요: ' + updateErr.message }, 500);
    }

    // 레거시 KV 사용자 레코드에 남아 있던 평문 비밀번호 제거 (로그인은 Supabase Auth 만 사용)
    for (const key of [`user:username:${uname}`, `user:email:${emailLower}`]) {
      const rec = await kv.get(key);
      if (rec && typeof rec === 'object' && 'password' in rec) {
        const { password: _drop, ...rest } = rec as Record<string, unknown>;
        await kv.set(key, { ...rest, updatedAt: new Date().toISOString() });
      }
    }

    console.log('🔑 Admin password reset:', uname);
    return c.json({ success: true, username: uname });
  } catch (err) {
    console.error('reset-password error:', err);
    return c.json({ error: '비밀번호 재설정 중 오류가 발생했어요.' }, 500);
  }
});

// User registration endpoint (email-based)
app.post('/make-server-e46cd33a/users/register', async (c) => {
  try {
    const { email, username, password, verifyCode } = await c.req.json();

    // 이메일이 없으면 username으로부터 합성 이메일 생성 (아이디+비밀번호 가입 지원)
    let emailLower: string;
    if (email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return c.json({ error: 'Invalid email format' }, 400);
      }
      emailLower = email.toLowerCase();
    } else if (username) {
      emailLower = `${username.trim().toLowerCase()}@members.allmyexam.com`;
    } else {
      return c.json({ error: 'Email or username is required' }, 400);
    }

    // ── Email + 인증번호 등록 (신규 방식) ──
    if (verifyCode) {
      const stored = await kv.get(`email_code:${emailLower}`);
      if (!stored) {
        return c.json({ error: '인증번호를 먼저 요청해주세요.' }, 400);
      }
      if (Date.now() > stored.expiresAt) {
        return c.json({ error: '인증번호가 만료되었어요. 다시 요청해주세요.' }, 400);
      }
      if (String(stored.code) !== String(verifyCode).trim()) {
        return c.json({ error: '인증번호가 올바르지 않아요.' }, 401);
      }
      await kv.del(`email_code:${emailLower}`);

      let user = await kv.get(`user:email:${emailLower}`);
      if (!user) {
        const derivedUsername = emailLower.split('@')[0];
        user = {
          id: `user_${Date.now()}`,
          email: emailLower,
          username: derivedUsername,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        await kv.set(`user:email:${emailLower}`, user);
        await kv.set(`user:id:${user.id}`, user);
        console.log('✅ User registered via email code:', emailLower);
      }

      // 진짜 Supabase Auth 세션 발급 (활성화/권한 시스템 연동)
      const session = await issueAuthSession(emailLower);
      return c.json({
        success: true,
        user: { id: user.id, email: user.email, username: user.username },
        tokenHash: 'tokenHash' in session ? session.tokenHash : null,
        email: emailLower,
      });
    }

    // ── Legacy: 아이디/비밀번호 등록 ──
    if (!username || !password) {
      return c.json({ error: 'All fields are required' }, 400);
    }

    // Check if user already exists
    const existingUser = await kv.get(`user:email:${emailLower}`);
    if (existingUser) {
      return c.json({ error: 'Email already registered' }, 400);
    }

    const existingUsername = await kv.get(`user:username:${username}`);
    if (existingUsername) {
      return c.json({ error: 'Username already taken' }, 400);
    }

    // Create user object
    const user = {
      id: `user_${Date.now()}`,
      email: emailLower,
      username,
      // 비밀번호는 KV 에 저장하지 않는다 — Supabase Auth(해시 저장)만 사용
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Save user
    await kv.set(`user:email:${emailLower}`, user);
    await kv.set(`user:username:${username}`, user);
    await kv.set(`user:id:${user.id}`, user);

    // Supabase Auth 유저 생성 (password + email_confirm) — 가입 후 자동 로그인 지원
    // 이미 유저가 있으면(과거 이메일 세션 등으로 password 없이 생성됐을 수 있음)
    // password 를 업데이트해 로그인이 되도록 보정한다.
    try {
      const { error: createErr } = await supabase.auth.admin.createUser({
        email: emailLower,
        password,
        email_confirm: true,
      });
      if (createErr) {
        if (/already|registered|exists/i.test(createErr.message)) {
          // 이미 존재 → 유저 id 조회 후 password 세팅
          const { data: linkData } = await supabase.auth.admin.generateLink({
            type: 'magiclink',
            email: emailLower,
          });
          const existingId = linkData?.user?.id;
          if (existingId) {
            const { error: updateErr } = await supabase.auth.admin.updateUserById(existingId, {
              password,
              email_confirm: true,
            });
            if (updateErr) {
              console.error('updateUserById error (legacy):', updateErr.message);
            } else {
              console.log('🔑 Existing Auth user password set:', emailLower);
            }
          } else {
            console.error('Could not resolve existing Auth user id for', emailLower);
          }
        } else {
          console.error('createUser error (legacy):', createErr.message);
        }
      }
    } catch (err) {
      console.error('Supabase Auth user creation failed (legacy):', err);
    }

    console.log('✅ User registered:', username);
    return c.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        username: user.username
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    return c.json({ error: 'Registration failed' }, 500);
  }
});

// Send email verification code via Resend
app.post('/make-server-e46cd33a/auth/send-email-code', async (c) => {
  try {
    const { email } = await c.req.json();

    if (!email) {
      return c.json({ error: 'Email is required' }, 400);
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return c.json({ error: 'Invalid email format' }, 400);
    }

    // Backend generates the code (single source of truth)
    const code = Math.floor(100000 + Math.random() * 900000).toString();

    // Get Resend API key from environment
    const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
    if (!RESEND_API_KEY) {
      console.error('RESEND_API_KEY is not configured');
      return c.json({ error: 'Email service not configured' }, 500);
    }

    const FROM_EMAIL = Deno.env.get('RESEND_FROM_EMAIL') || 'onboarding@resend.dev';
    const FROM_NAME = Deno.env.get('RESEND_FROM_NAME') || 'TOEFL ALLMYEXAM';

    // Store the code in KV (5 minutes TTL)
    await kv.set(`email_code:${email.toLowerCase()}`, {
      code,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    // Send via Resend API
    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `${FROM_NAME} <${FROM_EMAIL}>`,
        to: [email],
        subject: '[TOEFL] 이메일 인증 코드',
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px 24px; color: #1a1a1a;">
            <div style="text-align: center; margin-bottom: 32px;">
              <h1 style="font-size: 24px; font-weight: 700; color: #005f61; margin: 0;">TOEFL ALLMYEXAM</h1>
            </div>
            <div style="background: #f5f7fa; border-radius: 16px; padding: 32px; text-align: center;">
              <p style="font-size: 16px; color: #4a5568; margin: 0 0 16px 0;">이메일 인증 코드</p>
              <div style="font-size: 36px; font-weight: 700; letter-spacing: 8px; color: #005f61; padding: 16px 0;">${code}</div>
              <p style="font-size: 13px; color: #718096; margin: 16px 0 0 0;">이 코드는 5분 후 만료됩니다.</p>
            </div>
            <div style="margin-top: 32px; padding-top: 24px; border-top: 1px solid #e2e8f0;">
              <p style="font-size: 12px; color: #a0aec0; text-align: center; line-height: 1.6; margin: 0;">
                본인이 요청하지 않은 경우 이 메일을 무시해주세요.<br/>
                이 메일은 발신 전용입니다.
              </p>
            </div>
          </div>
        `,
      }),
    });

    if (!resendResponse.ok) {
      const errorText = await resendResponse.text();
      console.error('Resend API error:', errorText);
      return c.json({ error: 'Failed to send email', detail: errorText }, 500);
    }

    const data = await resendResponse.json();
    console.log('✅ Email sent to', email, '— Resend ID:', data.id);
    // Return code to frontend so it can verify locally
    return c.json({ success: true, messageId: data.id, code });
  } catch (error) {
    console.error('Send email code error:', error);
    return c.json({ error: 'Failed to send email code' }, 500);
  }
});

// Verify email code (optional — frontend can also check, but server-side is more secure)
app.post('/make-server-e46cd33a/auth/verify-email-code', async (c) => {
  try {
    const { email, code } = await c.req.json();
    if (!email || !code) {
      return c.json({ error: 'Email and code required' }, 400);
    }
    const stored = await kv.get(`email_code:${email.toLowerCase()}`);
    if (!stored) {
      return c.json({ error: 'No code found. Please request a new one.' }, 400);
    }
    if (Date.now() > stored.expiresAt) {
      return c.json({ error: 'Code expired. Please request a new one.' }, 400);
    }
    if (stored.code !== code) {
      return c.json({ error: 'Invalid code' }, 400);
    }
    // Clear the code after successful verification
    await kv.del(`email_code:${email.toLowerCase()}`);
    return c.json({ success: true, verified: true });
  } catch (error) {
    console.error('Verify email code error:', error);
    return c.json({ error: 'Verification failed' }, 500);
  }
});

// User login endpoint
app.post('/make-server-e46cd33a/users/login', async (c) => {
  try {
    const body = await c.req.json();
    const { username, email, phoneNumber, password, verifyCode, loginMethod } = body;

    // ── Email + 인증번호 로그인 (신규 방식) ──
    // 프론트엔드가 { email, verifyCode, loginMethod: 'email' } 를 보낸다.
    if (loginMethod === 'email' && email && verifyCode) {
      const emailLower = String(email).toLowerCase();

      // 인증번호 검증
      const stored = await kv.get(`email_code:${emailLower}`);
      if (!stored) {
        return c.json({ error: '인증번호를 먼저 요청해주세요.' }, 400);
      }
      if (Date.now() > stored.expiresAt) {
        return c.json({ error: '인증번호가 만료되었어요. 다시 요청해주세요.' }, 400);
      }
      if (String(stored.code) !== String(verifyCode).trim()) {
        return c.json({ error: '인증번호가 올바르지 않아요.' }, 401);
      }

      // 인증 성공 → 코드 삭제 (1회용)
      await kv.del(`email_code:${emailLower}`);

      // 기존 유저 조회, 없으면 자동 생성
      let user = await kv.get(`user:email:${emailLower}`);
      if (!user) {
        const derivedUsername = emailLower.split('@')[0];
        user = {
          id: `user_${Date.now()}`,
          email: emailLower,
          username: derivedUsername,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        await kv.set(`user:email:${emailLower}`, user);
        await kv.set(`user:id:${user.id}`, user);
        console.log('✅ User auto-registered via email code:', emailLower);
      }

      console.log('✅ User logged in (email code):', user.username);

      // 진짜 Supabase Auth 세션 발급 (활성화/권한 시스템 연동)
      const session = await issueAuthSession(emailLower);
      return c.json({
        success: true,
        user: { id: user.id, email: user.email, username: user.username },
        tokenHash: 'tokenHash' in session ? session.tokenHash : null,
        email: emailLower,
      });
    }

    // ── Legacy: 아이디/비밀번호 로그인 (기존 계정 호환) ──
    if (!password || (!username && !email && !phoneNumber)) {
      return c.json({ error: 'Invalid credentials' }, 400);
    }

    // Find user by chosen login method
    let user;
    if (loginMethod === 'email' && email) {
      user = await kv.get(`user:email:${String(email).toLowerCase()}`);
    } else if (loginMethod === 'username' && username) {
      user = await kv.get(`user:username:${username}`);
    } else if (loginMethod === 'phone' && phoneNumber) {
      // Legacy phone login still supported for old accounts
      user = await kv.get(`user:phone:${phoneNumber}`);
    }

    if (!user) {
      return c.json({ error: 'User not found' }, 404);
    }

    // Verify password
    if (user.password !== password) {
      return c.json({ error: 'Incorrect password' }, 401);
    }

    console.log('✅ User logged in:', user.username);
    return c.json({
      success: true,
      user: {
        id: user.id,
        phoneNumber: user.phoneNumber,
        username: user.username
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    return c.json({ error: 'Login failed' }, 500);
  }
});

Deno.serve(app.fetch);// deployed: 2026-07-15T12:00:00Z
