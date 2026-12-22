import type { VercelRequest, VercelResponse } from '@vercel/node';

const CLAUDE_API_URL = 'https://apiclaude.cc/v1/chat/completions';
// 보안: API 키는 Vercel 환경변수에서만 가져옵니다.
// 클라이언트 코드에 하드코딩된 키를 제거하여 키 탈취 방지.
const CLAUDE_API_KEY = process.env.CLAUDE_API_KEY;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(200, CORS_HEADERS);
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    res.writeHead(405, CORS_HEADERS);
    res.end('Method Not Allowed');
    return;
  }

  // 보안: CLAUDE_API_KEY 환경변수가 설정되어 있지 않으면 요청 거부
  if (!CLAUDE_API_KEY) {
    res.writeHead(500, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      error: 'CLAUDE_API_KEY 환경변수가 설정되지 않았습니다. Vercel 프로젝트 설정에서 환경변수를 추가해주세요.'
    }));
    return;
  }

  try {
    // temperature 는 보내지 않는다 — claude-opus-5-6 이 받지 않아 400 오류가 난다
    const { model, messages, max_tokens, stream } = req.body;

    const response = await fetch(CLAUDE_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'OBS',
        Authorization: `Bearer ${CLAUDE_API_KEY}`,
      },
      body: JSON.stringify({
        model: model || 'claude-opus-5-6',
        messages,
        max_tokens: max_tokens || 1200,
        stream: stream || false,
      }),
    });

    // 스트리밍 응답 — 청크 단위 실시간 파이핑
    if (stream) {
      res.writeHead(200, {
        ...CORS_HEADERS,
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      });

      // HTTP status 에러는 SSE 내에 error 이벤트로 전송
      if (!response.ok) {
        const errText = await response.text();
        res.write(`data: {"error":{"message":"${errText.slice(0, 200)}","type":"api_error","code":"${response.status}"}}\n\n`);
        res.write('data: [DONE]\n\n');
        res.end();
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        res.end();
        return;
      }

      // 실시간 청크 파이핑 — 전체 대기 없이 즉시 전송
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) res.write(value);
      }
      res.end();
      return;
    }

    // 비스트리밍 응답
    const data = await response.json();

    if (!response.ok) {
      res.writeHead(response.status, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
      return;
    }

    res.writeHead(200, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  } catch (error: any) {
    console.error('Claude proxy error:', error);
    res.writeHead(500, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: error.message || 'Internal Server Error' }));
  }
}
