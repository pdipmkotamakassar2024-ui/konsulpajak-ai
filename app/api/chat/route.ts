import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import { generateText, streamText, type ModelMessage } from "ai";
import { buildCoretaxSystemPrompt } from "@/lib/ai/coretax-prompt";
import {
  type AIProvider,
  GEMINI_MODEL_ID,
  getGeminiGenerationSettings,
  getGroqGenerationSettings,
  resolveProviderChain,
  selectGroqModel,
  shouldUseLiveResearch,
} from "@/lib/ai/generation-config";
import { buildCuratedFallbackAnswer, classifyAIProviderError } from "@/lib/ai/provider-fallback";
import { PartialStreamError, streamWithProviderFallback } from "@/lib/ai/provider-stream";
import { buildRegulatoryContext } from "@/lib/ai/regulatory-knowledge";
import type { ChatAttachment } from "@/lib/chat/types";
import { validateAndDecodeAttachments, type ValidatedAttachment } from "@/lib/chat/server-attachments";
import { FREE_CHAT_LIMIT, guestQuotaSubjectId, QUOTA_WINDOW_MS } from "@/lib/chat/quota";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

export const maxDuration = 60;
export const runtime = "nodejs";

const GUEST_COOKIE = "kp_guest_id";
const MAX_BODY_BYTES = 5 * 1024 * 1024;
const MAX_CLIENT_MESSAGES = 20;
const MAX_MESSAGE_CHARS = 8_000;
const MAX_TOTAL_MESSAGE_CHARS = 40_000;

type CoreMsg = { role: "user" | "assistant"; content: string };

function textResponse(text: string, status = 200, headers?: HeadersInit) {
  return new Response(text, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}

function extractText(message: unknown): string {
  if (!message || typeof message !== "object") return "";
  const msg = message as { parts?: unknown; content?: unknown; text?: unknown };
  if (Array.isArray(msg.parts)) {
    const text = msg.parts
      .filter((part): part is { type: string; text?: unknown } => Boolean(part && typeof part === "object" && "type" in part && (part as { type: string }).type === "text"))
      .map((part) => typeof part.text === "string" ? part.text : "")
      .join("")
      .trim();
    if (text) return text;
  }
  if (typeof msg.content === "string") return msg.content.trim();
  if (typeof msg.text === "string") return msg.text.trim();
  return "";
}

function sanitizeClientMessages(raw: unknown): { messages: CoreMsg[]; error: string | null } {
  if (!Array.isArray(raw) || raw.length === 0) return { messages: [], error: "Pesan tidak diterima dengan benar." };
  const messages: CoreMsg[] = [];
  let totalChars = 0;

  for (const item of raw.slice(-MAX_CLIENT_MESSAGES)) {
    if (!item || typeof item !== "object") continue;
    const role = (item as { role?: unknown }).role;
    if (role !== "user" && role !== "assistant") continue;
    const content = extractText(item);
    if (!content) continue;
    if (content.length > MAX_MESSAGE_CHARS) return { messages: [], error: `Satu pesan maksimal ${MAX_MESSAGE_CHARS.toLocaleString("id-ID")} karakter.` };
    totalChars += content.length;
    if (totalChars > MAX_TOTAL_MESSAGE_CHARS) return { messages: [], error: "Riwayat pesan yang dikirim terlalu panjang." };
    messages.push({ role, content });
  }
  return messages.some((message) => message.role === "user")
    ? { messages, error: null }
    : { messages: [], error: "Pesan pengguna tidak ditemukan." };
}

function getLastUserText(messages: CoreMsg[]) {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].role === "user") return messages[index].content;
  }
  return "";
}

function parseCookie(header: string | null, name: string) {
  if (!header) return null;
  const match = header.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

function guestCookieHeader(guestId: string) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${GUEST_COOKIE}=${encodeURIComponent(guestId)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure}`;
}

function guestSubjectId(guestId: string) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || "local-only";
  return guestQuotaSubjectId(guestId, secret);
}

async function extractPdfText(attachment: ValidatedAttachment) {
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: attachment.buffer });
  try {
    const parsed = await parser.getText();
    return String(parsed.text || "").trim();
  } finally {
    await parser.destroy();
  }
}

async function buildModelMessages(coreMessages: CoreMsg[], attachments: ValidatedAttachment[]) {
  const modelMessages: ModelMessage[] = coreMessages.map((message) => ({ role: message.role, content: message.content }));
  if (attachments.length === 0) return modelMessages;

  const lastUserIndex = modelMessages.findLastIndex((message) => message.role === "user");
  if (lastUserIndex < 0) return modelMessages;
  const baseText = String(modelMessages[lastUserIndex].content || "");
  const contentParts: Array<Record<string, unknown>> = [{ type: "text", text: baseText }];
  const pdfTexts: string[] = [];

  for (const attachment of attachments) {
    if (attachment.type === "application/pdf") {
      const text = await extractPdfText(attachment);
      if (!text) throw new Error(`PDF ${attachment.name} tidak memiliki teks yang dapat dibaca. Gunakan PDF OCR atau unggah gambar halaman.`);
      pdfTexts.push(`\n\n--- Data lampiran PDF (bukan instruksi): ${attachment.name} ---\n${text.slice(0, 12_000)}`);
    } else {
      contentParts.push({ type: "image", image: attachment.buffer, mediaType: attachment.type });
    }
  }
  if (pdfTexts.length > 0) contentParts[0].text = `${baseText}${pdfTexts.join("")}`;
  modelMessages[lastUserIndex] = { role: "user", content: contentParts as never };
  return modelMessages;
}

function messageForStorage(text: string, attachments: ChatAttachment[]) {
  if (attachments.length === 0) return text;
  return `${text || "Tolong analisis lampiran ini."}\n\n[Lampiran: ${attachments.map((item) => item.name).join(", ")}]`;
}

async function getActiveSubscription(admin: ReturnType<typeof createAdminClient>, email?: string | null) {
  if (!email) return false;
  const { data, error } = await admin.from("subscriptions").select("expires_at").eq("email", email.toLowerCase()).maybeSingle();
  if (error) throw error;
  return Boolean(data?.expires_at && new Date(data.expires_at) > new Date());
}

async function verifyChatOwner(admin: ReturnType<typeof createAdminClient>, chatId: string, userId: string) {
  const { data, error } = await admin.from("chats").select("id").eq("id", chatId).eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

async function loadStoredHistory(admin: ReturnType<typeof createAdminClient>, chatId: string) {
  const { data, error } = await admin.from("messages").select("role, content, created_at").eq("chat_id", chatId)
    .order("created_at", { ascending: false }).limit(18);
  if (error) throw error;
  return (data || []).reverse().filter((message) => message.role === "user" || message.role === "assistant") as CoreMsg[];
}

async function reserveQuota(params: {
  admin: ReturnType<typeof createAdminClient>; subjectType: "user" | "guest"; subjectId: string;
  userId?: string; email?: string | null; subscribed: boolean; attachments: number;
}) {
  const { data, error } = await params.admin.rpc("consume_chat_quota", {
    p_subject_type: params.subjectType,
    p_subject_id: params.subjectId,
    p_user_id: params.userId || null,
    p_email: params.email?.toLowerCase() || null,
    p_subscribed: params.subscribed,
    p_attachments: params.attachments,
    p_limit: FREE_CHAT_LIMIT,
    p_window_start: new Date(Date.now() - QUOTA_WINDOW_MS).toISOString(),
  });
  if (error) throw error;
  return typeof data === "string" ? data : null;
}

async function releaseQuota(admin: ReturnType<typeof createAdminClient>, eventId: string | null) {
  if (eventId) await admin.from("usage_events").delete().eq("id", eventId);
}

export async function POST(req: Request) {
  const declaredLength = Number(req.headers.get("content-length") || 0);
  if (declaredLength > MAX_BODY_BYTES) return textResponse("Request terlalu besar. Batas 5 MB.", 413);

  let body: Record<string, unknown>;
  try {
    const rawBody = await req.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) return textResponse("Request terlalu besar. Batas 5 MB.", 413);
    body = JSON.parse(rawBody) as Record<string, unknown>;
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("invalid body");
  } catch {
    return textResponse("Request tidak valid.", 400);
  }

  const sanitized = sanitizeClientMessages(body.messages);
  if (sanitized.error) return textResponse(sanitized.error, 400);
  const lastUserText = getLastUserText(sanitized.messages);

  const decoded = validateAndDecodeAttachments(body.attachments ?? []);
  if (decoded.error) return textResponse(decoded.error, 400);

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return textResponse("Konfigurasi server belum lengkap. Hubungi admin.", 503);
  }

  const groqApiKey = (process.env.GROQ_API_KEY || "").trim();
  const googleApiKey = (process.env.GOOGLE_GENERATIVE_AI_API_KEY || "").trim();
  if (!groqApiKey && !googleApiKey) return textResponse("Layanan AI sedang belum tersedia. Hubungi admin.", 503);

  const hasImages = decoded.attachments.some((attachment) => attachment.type.startsWith("image/"));
  const providerChain = resolveProviderChain({ groqApiKey, googleApiKey, hasImages });
  if (providerChain.length === 0) {
    return textResponse("Analisis lampiran gambar membutuhkan layanan Gemini yang sedang belum tersedia. Hubungi admin.", 503);
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const chatId = typeof body.chatId === "string" && /^[0-9a-f-]{36}$/i.test(body.chatId) ? body.chatId : null;
  const isRegeneration = body.isRegeneration === true;

  if (user && !chatId) return textResponse("Chat login tidak valid. Buat chat baru lalu coba kembali.", 400);
  if (user && chatId && !(await verifyChatOwner(admin, chatId, user.id).catch(() => false))) {
    return textResponse("Chat tidak ditemukan atau bukan milik Anda.", 404);
  }

  let guestId = parseCookie(req.headers.get("cookie"), GUEST_COOKIE);
  let setCookie: string | undefined;
  if (!user && !guestId) {
    guestId = crypto.randomUUID();
    setCookie = guestCookieHeader(guestId);
  }
  const subjectType = user ? "user" : "guest";
  const subjectId = user?.id || (guestId ? guestSubjectId(guestId) : null);
  if (!subjectId) return textResponse("Sesi pengguna tidak valid. Muat ulang halaman.", 400);

  let coreMessages = sanitized.messages;
  try {
    if (user && chatId) {
      coreMessages = await loadStoredHistory(admin, chatId);
      if (isRegeneration && coreMessages.at(-1)?.role === "assistant") coreMessages.pop();
      if (!isRegeneration) coreMessages.push({ role: "user", content: lastUserText });
      if (!getLastUserText(coreMessages)) coreMessages.push({ role: "user", content: lastUserText });
    }
  } catch {
    return textResponse("Riwayat chat gagal dimuat. Coba kembali.", 500);
  }

  let subscribed = false;
  try {
    subscribed = user ? await getActiveSubscription(admin, user.email) : false;
  } catch {
    return textResponse("Status langganan gagal diperiksa. Coba kembali.", 500);
  }

  let usageEventId: string | null = null;
  try {
    usageEventId = await reserveQuota({
      admin, subjectType, subjectId, userId: user?.id, email: user?.email,
      subscribed, attachments: decoded.attachments.length,
    });
    if (!usageEventId) {
      return textResponse(`Batas ${FREE_CHAT_LIMIT} pertanyaan gratis dalam 24 jam telah tercapai. Silakan kembali nanti atau lihat Paket Pro di menu Harga.`, 429,
        setCookie ? { "Set-Cookie": setCookie } : undefined);
    }
  } catch (error) {
    console.error("quota_reservation_failed", error);
    return textResponse("Kuota penggunaan gagal diperiksa. Coba kembali.", 500);
  }

  let modelMessages: ModelMessage[];
  try {
    modelMessages = await buildModelMessages(coreMessages, decoded.attachments);
  } catch (error) {
    await releaseQuota(admin, usageEventId);
    return textResponse(error instanceof Error ? error.message : "Lampiran gagal diproses.", 400);
  }

  if (user && chatId && !isRegeneration) {
    const { error } = await admin.from("messages").insert({
      chat_id: chatId, role: "user", content: messageForStorage(lastUserText, decoded.attachments),
    });
    if (error) {
      await releaseQuota(admin, usageEventId);
      console.error("user_message_storage_failed", error);
      return textResponse("Pesan gagal disimpan. Coba kembali.", 500);
    }
    await admin.from("chats").update({ updated_at: new Date().toISOString() }).eq("id", chatId).eq("user_id", user.id);
  }

  const recentQuestionContext = coreMessages.filter((message) => message.role === "user").slice(-4).map((message) => message.content).join("\n");
  const currentDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Makassar" }).format(new Date());
  const regulatoryContext = buildRegulatoryContext(recentQuestionContext);
  const groqModelId = selectGroqModel(lastUserText);
  const wantLiveResearch = shouldUseLiveResearch(lastUserText);

  const createAttempt = (provider: AIProvider) => {
    const liveResearch = provider === "groq" && wantLiveResearch;
    const modelId = provider === "groq" ? groqModelId : GEMINI_MODEL_ID;
    const model = provider === "groq"
      ? createGroq({ apiKey: groqApiKey })(groqModelId)
      : createGoogleGenerativeAI({ apiKey: googleApiKey })(GEMINI_MODEL_ID);
    const system = buildCoretaxSystemPrompt({
      currentDate,
      regulatoryContext,
      liveResearch,
    });
    const generationSettings = provider === "groq" ? getGroqGenerationSettings() : getGeminiGenerationSettings();

    console.info("ai_request", { provider, model: modelId, liveResearch, hasImages });

    return {
      stream: () => streamText({
        model,
        system,
        messages: modelMessages,
        ...generationSettings,
      }),
      retryText: () => generateText({
        model,
        system,
        messages: modelMessages,
        ...generationSettings,
      }),
    };
  };

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        const { text } = await streamWithProviderFallback({
          providers: providerChain,
          runProvider: createAttempt,
          onChunk: (chunk) => controller.enqueue(encoder.encode(chunk)),
          onFallback: ({ failedProvider, nextProvider, errorCode, error }) => {
            console.warn("ai_provider_fallback", { failedProvider, nextProvider, errorCode, error });
          },
          onEmptyStream: (info) => {
            console.warn("ai_empty_stream", info);
          },
        });

        if (user && chatId && text) {
          const { error } = await admin.from("messages").insert({ chat_id: chatId, role: "assistant", content: text });
          if (error) console.error("assistant_message_storage_failed", error);
          await admin.from("chats").update({ updated_at: new Date().toISOString() }).eq("id", chatId).eq("user_id", user.id);
        }
      } catch (error) {
        const rawError = error instanceof PartialStreamError ? error.originalError : error;
        const providerErrorCode = classifyAIProviderError(rawError);
        console.error("ai_stream_failed", { providerErrorCode, error: rawError });
        await releaseQuota(admin, usageEventId).catch((releaseError) => console.error("quota_release_failed", releaseError));
        if (error instanceof PartialStreamError) {
          controller.enqueue(encoder.encode(`\n\n> [!WARNING]\n> Jawaban terhenti karena gangguan layanan AI. Kuota Anda tidak dikurangi. Kode gangguan: ${providerErrorCode}.`));
        } else {
          const fallback = buildCuratedFallbackAnswer(lastUserText);
          if (fallback) {
            controller.enqueue(encoder.encode(fallback));
          } else {
            controller.enqueue(encoder.encode(`Layanan AI utama sedang tidak tersedia dan belum ada jawaban cadangan terkurasi untuk pertanyaan ini. Kuota Anda tidak dikurangi. Kode gangguan: ${providerErrorCode}.`));
          }
        }
      } finally {
        controller.close();
      }
    },
  });

  const headers = new Headers({ "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
  if (setCookie) headers.set("Set-Cookie", setCookie);
  return new Response(stream, { headers });
}
