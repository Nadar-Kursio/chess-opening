import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/admin/access';
import { feedbackScreenshot } from '@/lib/feedbackData';

/** A learner's screenshot, for the admin pages only: anyone else gets the 404 the pages give. */
export async function GET(_request: Request, { params }: RouteContext<'/api/admin/feedback/[id]/screenshot'>) {
  const { id } = await params;
  await requireAdmin(`/admin/feedback/${encodeURIComponent(id)}`);
  if (!/^\d{1,15}$/.test(id)) notFound();
  const shot = await feedbackScreenshot(Number(id));
  if (!shot) notFound();
  return new Response(new Uint8Array(shot.image), {
    headers: {
      'content-type': shot.mime,
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'",
    },
  });
}
