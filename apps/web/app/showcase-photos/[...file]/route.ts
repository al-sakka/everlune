import { serveSitePhoto } from '@/lib/server/site-photos';

/** Site photos at /showcase-photos/…, served from Cloudflare KV (lib/server/site-photos.ts). */
export async function GET(_request: Request, { params }: { params: Promise<{ file: string[] }> }) {
  return serveSitePhoto(['showcase-photos', ...(await params).file]);
}
