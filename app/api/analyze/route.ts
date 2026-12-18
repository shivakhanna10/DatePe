import sharp from "sharp";
import { analyzeImage } from "../../../lib/vision";
import { scorePhoto } from "../../../lib/scoring.mjs";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const file = form.get("photo");
    if (
      !(file instanceof File) ||
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 8 * 1024 * 1024 ||
      !file.size
    )
      return Response.json(
        { error: "Upload a JPG, PNG or WebP image up to 8 MB." },
        { status: 400 },
      );
    let bytes: Buffer, width: number, height: number;
    try {
      const image = sharp(Buffer.from(await file.arrayBuffer()), {
        limitInputPixels: 40_000_000,
      });
      const meta = await image.metadata();
      if (
        !["jpeg", "png", "webp"].includes(meta.format || "") ||
        !meta.width ||
        !meta.height ||
        (meta.pages || 1) > 1
      )
        throw new Error();
      const rotated = [5, 6, 7, 8].includes(meta.orientation || 1);
      width = rotated ? meta.height : meta.width;
      height = rotated ? meta.width : meta.height;
      bytes = await image
        .rotate()
        .resize({
          width: 1400,
          height: 1400,
          fit: "inside",
          withoutEnlargement: true,
        })
        .flatten({ background: "#ffffff" })
        .jpeg({ quality: 88 })
        .toBuffer();
    } catch {
      return Response.json(
        {
          error:
            "Invalid or unsupported image. Use a still photo under 40 megapixels.",
        },
        { status: 400 },
      );
    }
    const analysis = await analyzeImage(bytes);
    return Response.json(scorePhoto(analysis, width, height));
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Analysis failed. Try again.",
      },
      { status: 502 },
    );
  }
}
