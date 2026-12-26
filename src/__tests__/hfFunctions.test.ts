export {};

type Handler = (
  event: { httpMethod: string; body: string | null },
  context: Record<string, unknown>,
) => Promise<{ statusCode: number; body: string }>;

type HfChat = {
  ROUTER_URL: string;
  extractJsonObject: (text: string) => Record<string, unknown>;
};

// eslint-disable-next-line @typescript-eslint/no-require-imports
const hfChat = require("../../netlify/functions/_lib/hfChat.js") as HfChat;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const generateGameData =
  require("../../netlify/functions/generateGameData.js") as {
    handler: Handler;
  };
const generateCompleteGame =
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require("../../netlify/functions/generateCompleteGame.js") as {
    handler: Handler;
  };

const mockEvent = (body: unknown) => ({
  httpMethod: "POST",
  body: JSON.stringify(body),
});

function mockFetch(content: string, ok = true, status = 200) {
  return jest.fn(async () => ({
    ok,
    status,
    json: async () => ({ choices: [{ message: { content } }] }),
    text: async () => content,
  }));
}

describe("extractJsonObject", () => {
  it("parses plain JSON", () => {
    expect(hfChat.extractJsonObject('{"title":"X"}')).toEqual({ title: "X" });
  });

  it("parses fenced JSON with prose and nested braces in strings", () => {
    const text =
      'Here you go:\n```json\n{"title":"A {fun} game","steps":["one","two"]}\n```\nHope that helps!';
    expect(hfChat.extractJsonObject(text)).toEqual({
      title: "A {fun} game",
      steps: ["one", "two"],
    });
  });

  it("throws when no JSON object present", () => {
    expect(() => hfChat.extractJsonObject("no json here")).toThrow();
  });
});

describe("HF generation functions (mocked fetch)", () => {
  const originalFetch = globalThis.fetch;
  const originalToken = process.env.HF_ACCESS_TOKEN;

  beforeEach(() => {
    process.env.HF_ACCESS_TOKEN = "test-token";
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalToken === undefined) delete process.env.HF_ACCESS_TOKEN;
    else process.env.HF_ACCESS_TOKEN = originalToken;
    jest.restoreAllMocks();
  });

  it("generateGameData calls router chat completions and returns parsed data", async () => {
    const fetchMock = mockFetch('```json\n{"title":"Completed"}\n```');
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const res = await generateGameData.handler(
      mockEvent({ partialGameData: { title: "Draft" }, systemPrompt: "sys" }),
      {},
    );

    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body)).toEqual({ data: { title: "Completed" } });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      { headers: Record<string, string>; body: string },
    ];
    expect(url).toBe("https://router.huggingface.co/v1/chat/completions");
    expect(init.headers.Authorization).toBe("Bearer test-token");
    const payload = JSON.parse(init.body);
    expect(payload.messages[0]).toEqual({ role: "system", content: "sys" });
    expect(payload.model).toContain(":cheapest");
  });

  it("generateCompleteGame returns parsed data from prose-wrapped JSON", async () => {
    globalThis.fetch = mockFetch(
      'Sure! {"title":"New Game"} done',
    ) as unknown as typeof fetch;

    const res = await generateCompleteGame.handler(
      mockEvent({ userPrompt: "a retro game", systemPrompt: "sys" }),
      {},
    );
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body)).toEqual({ data: { title: "New Game" } });
  });

  it("upstream router error surfaces as 500, not a crash", async () => {
    globalThis.fetch = mockFetch(
      "model unavailable",
      false,
      503,
    ) as unknown as typeof fetch;
    const res = await generateCompleteGame.handler(
      mockEvent({ userPrompt: "x", systemPrompt: "sys" }),
      {},
    );
    expect(res.statusCode).toBe(500);
  });

  it("missing token returns configured-500 without calling fetch", async () => {
    delete process.env.HF_ACCESS_TOKEN;
    const fetchMock = mockFetch("{}");
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const res = await generateGameData.handler(
      mockEvent({ partialGameData: {}, systemPrompt: "sys" }),
      {},
    );
    expect(res.statusCode).toBe(500);
    expect(JSON.parse(res.body).error).toContain("not configured");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("missing parameters return 400 and OPTIONS returns 200", async () => {
    const bad = await generateGameData.handler(mockEvent({}), {});
    expect(bad.statusCode).toBe(400);
    const preflight = await generateGameData.handler(
      { httpMethod: "OPTIONS", body: null },
      {},
    );
    expect(preflight.statusCode).toBe(200);
  });
});
