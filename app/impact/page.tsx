import { ProgressClient } from '@/components/progress-client';
import { getDemoSnapshot } from '@/lib/demo-store';
import { requirePageIdentity } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function ImpactPage() {
  const identity = await requirePageIdentity();
  const data = getDemoSnapshot('seeded-demo', identity.id);
  return <ProgressClient data={{ ...data, user: { ...data.user, id: identity.id, username: identity.username } }} />;
}
