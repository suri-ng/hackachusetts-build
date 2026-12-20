import { CleanupClient } from '@/components/cleanup-client';
import { getDemoSnapshot } from '@/lib/demo-store';
import { requirePageIdentity } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function CampaignHomePage() {
  const identity = await requirePageIdentity();
  const data = getDemoSnapshot('seeded-demo', identity.id);
  return <CleanupClient data={{ ...data, user: { ...data.user, id: identity.id, username: identity.username } }} />;
}
