// app/store/[id]/page.tsx
import { redirect } from 'next/navigation';

export default async function StoreAliasRedirectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/tienda/${encodeURIComponent(id)}`);
}