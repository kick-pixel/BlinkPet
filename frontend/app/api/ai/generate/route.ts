import { NextResponse } from 'next/server';
// Note: Frontend config using NEXT_PUBLIC is for client. Server side env reading is better done directly or via a shared lib.
// For simplicity in this mono-repo structure, we will read process.env here directly or reuse the strategy.

// --- 常量定义 ---
const WIDTH = 32;
const HEIGHT = 32;
const DEFAULT_PALETTE = [
    [0, 0, 0],       // 0: Transparent
    [255, 255, 255], [220, 220, 220], [128, 128, 128], [64, 64, 64],
    [255, 0, 0], [0, 0, 255], [255, 215, 0],
    [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]
];

// --- Mock Utils ---
function createFrame() { return new Array(WIDTH * HEIGHT).fill(0); }
function generateMockDog(seed: number) {
    const frames = [createFrame(), createFrame()];
    const bodyColor = 2; const outlineColor = 4;
    const drawRect = (frameIdx: number, x: number, y: number, w: number, h: number, color: number) => {
        for (let dy = 0; dy < h; dy++) {
            for (let dx = 0; dx < w; dx++) {
                const idx = (y + dy) * WIDTH + (x + dx);
                if (idx >= 0 && idx < frames[frameIdx].length) frames[frameIdx][idx] = color;
            }
        }
    };
    [0, 1].forEach(f => {
        drawRect(f, 10, 15, 12, 9, bodyColor);
        drawRect(f, 11, 6, 10, 9, bodyColor);
        drawRect(f, 9, 6, 3, 4, 3); drawRect(f, 20, 6, 3, 4, 3);
        drawRect(f, 13, 9, 2, 2, 6); drawRect(f, 17, 9, 2, 2, 6);
        drawRect(f, 15, 11, 2, 2, 4);
        drawRect(f, 10, 24, 2, 4, 3); drawRect(f, 20, 24, 2, 4, 3);
    });
    drawRect(0, 22, 16, 4, 2, 3); drawRect(0, 24, 14, 2, 3, 3);
    drawRect(1, 22, 16, 4, 2, 3); drawRect(1, 24, 17, 2, 2, 3);

    return {
        width: WIDTH,
        height: HEIGHT,
        palette: DEFAULT_PALETTE,
        frameCount: 2,
        frames: frames
    };
}

// --- OpenAI Logic ---
async function generateWithOpenAI(prompt: string) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("Missing OPENAI_API_KEY");

    // 获取配置参数，支持环境变量覆盖默认值
    const model = process.env.OPENAI_MODEL || "gpt-4o";
    const temperature = parseFloat(process.env.AI_TEMPERATURE || "0.7");

    // System Prompt 可配置
    const defaultSystemPrompt = `
    You are a Pixel Art Generator. 
    Output strictly valid JSON only. No markdown.
    Generate a 32x32 pixel dog with a 2-frame animation string.
    Structure: {"width": 32, "height": 32, "palette": [[r,g,b]...], "frameCount": 2, "frames": [[indices...], [indices...]]}
    `;
    const systemPrompt = process.env.AI_SYSTEM_PROMPT || defaultSystemPrompt;

    console.log(`[AI] Calling OpenAI with model: ${model}, temp: ${temperature}`);

    try {
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: model,
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: `Generate a pixel art dog. Theme: ${prompt}` }
                ],
                temperature: temperature,
                response_format: { type: "json_object" }
            })
        });

        if (!res.ok) {
            const err = await res.text();
            throw new Error(`OpenAI API Error: ${err}`);
        }

        const json = await res.json();
        const content = json.choices[0].message.content;
        return JSON.parse(content);

    } catch (e) {
        console.error("OpenAI Call Failed", e);
        throw e;
    }
}

export async function POST(request: Request) {
    try {
        const body = await request.json().catch(() => ({}));
        const { prompt, useAI } = body;

        if (useAI && process.env.OPENAI_API_KEY) {
            try {
                const aiData = await generateWithOpenAI(prompt || "cute dog");
                return NextResponse.json(aiData);
            } catch (e) {
                console.warn("AI Generation failed, falling back to mock", e);
            }
        }

        const mockData = generateMockDog(Date.now());
        return NextResponse.json(mockData);

    } catch (e) {
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
