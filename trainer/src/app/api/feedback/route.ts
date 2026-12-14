import { getOpening, hasOpening } from '@/lib/content';
import { lineBySlug } from '@/lib/course';
import { FORM_MAX_BYTES, FeedbackForm, buildContext, checkScreenshot, formFields, waitWords } from '@/lib/feedback';
import { saveFeedback, type Screenshot } from '@/lib/feedbackData';
import { getSession } from '@/lib/session';

const names = {
  course: (id: string) => (hasOpening(id) ? getOpening(id).name : null),
  chapter: (course: string, slug: string) => lineBySlug(getOpening(course), slug)?.name ?? null,
};

const refuse = (error: string, status: number) => Response.json({ error }, { status });

/** The body, or null once it runs past `max` bytes: a declared length is checked first, and a
    streamed body is cut off as it passes the cap rather than read whole. */
async function readCapped(request: Request, max: number) {
  if (Number(request.headers.get('content-length') ?? 0) > max) return null;
  if (!request.body) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = request.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

/** A route, not a Server Action: a screenshot is past an action's body limit, and the dialog needs
    real status codes to tell a learner what went wrong. */
export async function POST(request: Request) {
  const user = (await getSession())?.user;
  if (!user) return refuse('Sign in first.', 401);

  const body = await readCapped(request, FORM_MAX_BYTES);
  if (!body) return refuse('That screenshot is too large to send.', 413);
  let form: FormData;
  try {
    form = await new Response(body, { headers: { 'content-type': request.headers.get('content-type') ?? '' } }).formData();
  } catch {
    return refuse('That was not a feedback form.', 400);
  }
  const parsed = FeedbackForm.safeParse(formFields(form));
  if (!parsed.success) {
    const onMessage = parsed.error.issues.find((i) => i.path[0] === 'message');
    return refuse(onMessage?.message ?? 'Something in the form was not right. Reload the page and try again.', 400);
  }

  let shot: Screenshot | null = null;
  const file = form.get('screenshot');
  if (file instanceof File && file.size) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const checked = checkScreenshot(file.type, bytes);
    if ('error' in checked) return refuse(checked.error, checked.status);
    shot = { mime: checked.mime, bytes };
  }

  const { kind, message } = parsed.data;
  const context = buildContext(parsed.data, { userAgent: request.headers.get('user-agent'), commit: process.env.CHESSLAB_COMMIT }, names);
  const saved = await saveFeedback(user.id, { kind, message, context }, shot);
  if ('freeAt' in saved) return refuse(`That is a lot of feedback for one day. You can send more ${waitWords(saved.freeAt, new Date())}.`, 429);
  return Response.json({ id: saved.id, screenshot: shot ? saved.keptScreenshot : null });
}
