// One-time: makes previews for photos uploaded before previews existed.
// Safe to run again — it only picks up photos that still have none.
//
//   node scripts/backfill-thumbnails.mjs --dry-run   (only counts them)
//   node scripts/backfill-thumbnails.mjs
//
// Reads DATABASE_URL and R2_* from .env.local, so it changes whatever database
// and bucket that file points at. Originals are only read, never modified.
import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";
import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";

config({ path: ".env.local" });

const sql = neon(process.env.DATABASE_URL);
const r2 = new S3Client({
  region: "auto",
  endpoint: process.env.R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
});
const Bucket = process.env.R2_BUCKET_NAME;

const rows = await sql`
  select id, storage_key from entry_images
  where kind = 'image' and thumb_key is null
  order by id desc`;
console.log(`${rows.length} photos without a preview.`);
if (process.argv.includes("--dry-run")) process.exit(0);

let made = 0;
const failed = [];
for (const row of rows) {
  try {
    const original = await r2.send(new GetObjectCommand({ Bucket, Key: row.storage_key }));
    // Same size and quality as src/lib/thumbnails.ts. rotate() applies the
    // phone's orientation tag, which resizing would otherwise drop.
    const thumbnail = await sharp(await original.Body.transformToByteArray())
      .rotate()
      .resize(400, 400, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 70 })
      .toBuffer();
    const thumbKey = `${row.storage_key}-thumb`;
    await r2.send(
      new PutObjectCommand({ Bucket, Key: thumbKey, Body: thumbnail, ContentType: "image/jpeg" }),
    );
    await sql`update entry_images set thumb_key = ${thumbKey} where id = ${row.id}`;
    made++;
    if (made % 50 === 0) console.log(`${made}/${rows.length}...`);
  } catch (err) {
    failed.push(`#${row.id}: ${err.message}`);
  }
}
console.log(`Made ${made} previews, ${failed.length} failed.`);
for (const line of failed) console.log(line);
