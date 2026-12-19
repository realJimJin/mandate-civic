import { env, pipeline } from "@huggingface/transformers";
import { corpus, ranked, question } from "../../../lib/answers";
import { join } from "node:path";
export const runtime = "nodejs";
env.allowRemoteModels = false;
env.localModelPath = join(process.cwd(), ".models");
const load = () =>
  pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2", {
    dtype: "q8",
    session_options: { intraOpNumThreads: 2, interOpNumThreads: 1 },
  });
let model: ReturnType<typeof load> | undefined;
const vectors = new Map<string, number[]>();
let busy = false;
export async function POST(req: Request) {
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    Number(req.headers.get("content-length")) > 2000
  )
    return new Response(null, { status: 400 });
  const parsed = question.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  if (busy) return new Response(null, { status: 429 });
  busy = true;
  try {
    const { id, q } = parsed.data;
    const run = await (model ??= load());
    const keys = corpus(id).map((r) => r.kind + " " + r.title + " " + r.terms);
    const missing = keys.filter((k) => !vectors.has(k));
    const encode = async (t: string[]) =>
      (
        await run(t, { pooling: "mean", normalize: true })
      ).tolist() as number[][];
    for (let i = 0; i < missing.length; i += 12) {
      const part = missing.slice(i, i + 12);
      const list = await encode(part);
      part.forEach((s, j) => vectors.set(s, list[j]));
    }
    const [v] = await encode([q]);
    return Response.json(
      ranked.parse(
        keys.map((k, index) => ({
          index,
          score: vectors.get(k)!.reduce((sum, x, j) => sum + x * v[j], 0),
        })),
      ),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    model = undefined;
    return new Response(null, { status: 503 });
  } finally {
    busy = false;
  }
}
