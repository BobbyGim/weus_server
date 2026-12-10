import { Logger } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';

type Schema = Record<string, unknown>;

interface Operation {
  parameters?: unknown[];
  requestBody?: unknown;
  security?: unknown[];
  responses?: Record<
    string,
    {
      description?: string;
      content?: Record<string, { schema: Schema; examples?: Schema }>;
    }
  >;
}

const API_ERROR = { $ref: '#/components/schemas/ApiError' };

/** 로그인이 필요한 API에 자동으로 붙는 401 */
const UNAUTHORIZED =
  'unauthorized: 토큰이 없거나 만료됨 → Supabase 세션을 갱신해 다시 보낸다';

/** 경로·쿼리·바디가 있는 API에 자동으로 붙는 400 */
const BAD_REQUEST =
  'validation_failed / bad_request: 요청 값 형식이 틀림 (message에 사유)';

/**
 * 컨트롤러는 data만 돌려주고 ResponseEnvelopeInterceptor가 감싼다. 문서도 같게 만든다.
 * - 2xx 응답 스키마를 { success, timestamp, data }로 감싼다
 * - 에러 응답(@throws로 적은 것 + 자동 401·400)에 { success: false, timestamp, error } 스키마를 붙이고,
 *   설명에 적힌 code마다 messages의 실제 문구로 예시를 만든다
 */
export function wrapInEnvelope(
  doc: OpenAPIObject,
  messages: Record<string, string>,
): OpenAPIObject {
  doc.components ??= {};
  doc.components.schemas ??= {};
  doc.components.schemas.ApiError = {
    type: 'object',
    required: ['success', 'timestamp', 'error'],
    properties: {
      success: { type: 'boolean', example: false },
      timestamp: { type: 'string', format: 'date-time' },
      error: {
        type: 'object',
        required: ['code', 'message'],
        properties: {
          code: {
            type: 'string',
            description: '에러 종류 (snake_case). 앱은 이 값으로 분기한다',
          },
          message: {
            type: 'string',
            description: '사용자에게 그대로 보여줄 수 있는 한국어 문구',
          },
        },
      },
    },
  };

  for (const path of Object.values(doc.paths)) {
    for (const op of Object.values(path) as Operation[]) {
      if (!op?.responses) continue;
      const responses = op.responses;

      for (const [status, res] of Object.entries(responses)) {
        if (!status.startsWith('2')) continue;
        const data = res.content?.['application/json']?.schema ?? {
          nullable: true,
          example: null,
          description: '돌려줄 값 없음',
        };
        res.content = { 'application/json': { schema: envelope(data) } };
      }

      if (op.security?.length) addError(responses, '401', UNAUTHORIZED);
      if (op.parameters?.length || op.requestBody) {
        addError(responses, '400', BAD_REQUEST);
      }

      for (const [status, res] of Object.entries(responses)) {
        if (/^[45]/.test(status)) {
          res.content = {
            'application/json': {
              schema: API_ERROR,
              examples: errorExamples(res.description ?? '', messages),
            },
          };
        }
      }
    }
  }
  return doc;
}

/** 같은 상태 코드가 이미 있으면 설명을 이어 붙인다 */
function addError(
  responses: NonNullable<Operation['responses']>,
  status: string,
  description: string,
) {
  const existing = responses[status]?.description;
  responses[status] = {
    description: existing ? `${existing}\n\n${description}` : description,
  };
}

/** "a: 사유 / b: 사유" 또는 "a / b: 사유"처럼 적은 설명에서 code만 뽑는다 */
export function codesIn(description: string): string[] {
  const codes = description
    .split(/\n\n| \/ /)
    .map((part) => /^\s*([a-z][a-z_]*)(?::|$)/.exec(part)?.[1])
    .filter((code): code is string => !!code);
  return [...new Set(codes)];
}

function errorExamples(description: string, messages: Record<string, string>) {
  return Object.fromEntries(
    codesIn(description).map((code) => {
      const message = messages[code];
      if (!message) missingMessage.warn(`Swagger: ${code}의 문구가 없음`);
      return [
        code,
        {
          summary: code,
          value: {
            success: false,
            timestamp: '2026-12-05T03:07:35.938Z',
            error: { code, message: message ?? '' },
          },
        },
      ];
    }),
  );
}

const missingMessage = new Logger('Swagger');

const envelope = (data: Schema): Schema => ({
  type: 'object',
  required: ['success', 'timestamp', 'data'],
  properties: {
    success: { type: 'boolean', example: true },
    timestamp: {
      type: 'string',
      format: 'date-time',
      description: '서버가 응답한 시각',
    },
    data,
  },
});
