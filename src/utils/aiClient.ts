/**
 * aiClient.ts — 공용 AI 호출 클라이언트 (GLM / Claude)
 * -----------------------------------------------------------------------------
 * 두 모델 모두 Vercel 서버리스 프록시 경유 — 클라이언트에 API 키 노출 없음.
 *   • GLM   → /api/glm/chat/completions   (서버 env GLM_API_KEY 사용)
 *   • Claude → /api/claude/chat/completions (서버 env CLAUDE_API_KEY 사용)
 *
 * Electron 환경에서는 상대 경로가 작동하지 않으므로
 * VITE_CLAUDE_PROXY_URL / VITE_GLM_PROXY_URL 로 절대 URL 지정.
 */

const isElectron =
  typeof window !== 'undefined' && (window as any).electronAPI?.isElectron === true;

// ── GLM 설정 ─────────────────────────────────────────────────────────────
const GLM_PROXY_ENDPOINT = isElectron
  ? (import.meta.env.VITE_GLM_PROXY_URL as string | undefined) ||
    'https://toefl-allmyexam.vercel.app/api/glm/chat/completions'
  : '/api/glm/chat/completions';
const GLM_MODEL = 'glm-4-flash';

// ── Claude 설정 ──────────────────────────────────────────────────────────
const CLAUDE_PROXY_ENDPOINT = isElectron
  ? (import.meta.env.VITE_CLAUDE_PROXY_URL as string | undefined) ||
    'https://toefl-allmyexam.vercel.app/api/claude/chat/completions'
  : '/api/claude/chat/completions';
// GLM이 실패할 때 대신 답하는 Claude 모델. 다른 모델로 바꾸려면 이 한 줄만 고치면 된다.
const CLAUDE_MODEL = 'claude-sonnet-5';
export const CLAUDE_MODEL_LABEL = 'Claude';

export const AI_ENDPOINTS = {
  GLM: GLM_PROXY_ENDPOINT,
  CLAUDE: CLAUDE_PROXY_ENDPOINT,
};
export const AI_MODELS = { GLM: GLM_MODEL, CLAUDE: CLAUDE_MODEL };

export type AiProvider = 'glm' | 'claude';

/** 한 모델에 한 번 요청 (실패하면 throw) */
async function callAiOnce(
  systemPrompt: string,
  userPrompt: string,
  provider: AiProvider,
  maxTokens: number,
  temperature: number,
): Promise<string> {
  const useClaude = provider === 'claude';
  const response = await fetch(useClaude ? CLAUDE_PROXY_ENDPOINT : GLM_PROXY_ENDPOINT, {
    method: 'POST',
    // 두 프록시 모두 서버에서 키 주입 — 클라이언트 헤더 없음.
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'OBS' },
    body: JSON.stringify({
      model: useClaude ? CLAUDE_MODEL : GLM_MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      max_tokens: maxTokens,
      temperature,
      stream: false,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`AI 분석 오류 (${response.status}): ${errText.slice(0, 200)}`);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content || '';
  if (!text.trim()) throw new Error('AI 응답이 비어 있어요.');
  return text;
}

/**
 * 공용 AI 호출 (둘 다 프록시 경유).
 * 'glm'이면 GLM이 먼저 답하고, 오류가 나거나 빈 답이면 Claude가 대신 답한다.
 * 'claude'를 직접 넘기면 Claude만 쓴다.
 */
export async function callAi(
  systemPrompt: string,
  userPrompt: string,
  provider: AiProvider = 'glm',
  maxTokens: number = 2000,
  temperature: number = 0.4,
): Promise<string> {
  if (provider === 'claude') return callAiOnce(systemPrompt, userPrompt, 'claude', maxTokens, temperature);
  try {
    return await callAiOnce(systemPrompt, userPrompt, 'glm', maxTokens, temperature);
  } catch (glmError) {
    console.warn('GLM 실패 — Claude로 다시 시도', glmError);
    return callAiOnce(systemPrompt, userPrompt, 'claude', maxTokens, temperature);
  }
}

/**
 * JSON 안전 파싱 — 코드펜스/잡음 제거 후 parse.
 */
export function safeJsonParse(text: string): any | null {
  if (!text) return null;
  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start !== -1 && end !== -1 && end > start) {
    cleaned = cleaned.slice(start, end + 1);
  }
  try {
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

/**
 * 사용자가 선택한 AI 모델 저장/불러오기 — 우측 AI 튜터 + 드래그 AI 공통.
 */
const AI_MODEL_STORAGE_KEY = 'toefl_ai_model_pref';
export function readPreferredAiModel(): AiProvider {
  try {
    // 항상 GLM이 먼저 (실패하면 callAi가 Claude로 넘긴다). 예전에 저장된 'claude' 선택은 쓰지 않는다.
    localStorage.getItem(AI_MODEL_STORAGE_KEY);
    return 'glm';
  } catch {
    return 'glm';
  }
}
export function writePreferredAiModel(model: AiProvider): void {
  try {
    localStorage.setItem(AI_MODEL_STORAGE_KEY, model);
  } catch { /* noop */ }
}
