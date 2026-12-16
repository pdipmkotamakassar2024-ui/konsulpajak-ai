import { requireEditorialSession } from "@/lib/auth/editorial-server";

export const runtime = "nodejs";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function matchesImageMagicBytes(bytes: Uint8Array, mime: string): boolean {
  if (bytes.length < 12) return false;
  if (mime === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mime === "image/png") {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    );
  }
  if (mime === "image/webp") {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}

export async function POST(req: Request) {
  const auth = await requireEditorialSession(["admin", "redaktur"]);
  if (auth.response) return auth.response;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return Response.json({ error: "File gambar tidak ditemukan." }, { status: 400 });
    }

    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return Response.json(
        { error: "Format gambar harus JPG, PNG, atau WebP." },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
      return Response.json(
        { error: "Ukuran gambar maksimal 5 MB." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (!matchesImageMagicBytes(buffer, file.type)) {
      return Response.json(
        { error: "Isi berkas gambar tidak cocok dengan tipe file." },
        { status: 400 }
      );
    }

    const now = new Date();
    const folder = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
    const objectPath = `${folder}/${crypto.randomUUID()}.${ext}`;

    const { error: uploadError } = await auth.admin.storage
      .from("article-images")
      .upload(objectPath, buffer, {
        contentType: file.type,
        cacheControl: "31536000",
        upsert: false,
      });

    if (uploadError) {
      console.error("article_image_upload_failed", uploadError);
      return Response.json(
        { error: "Gagal mengunggah gambar ke Supabase Storage. Pastikan migrasi bucket sudah dijalankan." },
        { status: 500 }
      );
    }

    const { data: publicUrlData } = auth.admin.storage
      .from("article-images")
      .getPublicUrl(objectPath);

    return Response.json(
      { success: true, url: publicUrlData.publicUrl, path: objectPath },
      { status: 201 }
    );
  } catch (err) {
    console.error("article_upload_exception", err);
    return Response.json({ error: "Upload gambar gagal diproses." }, { status: 500 });
  }
}
