import { redirect } from "next/navigation";
import {
  CollectorSpace,
  workspaceMetadata,
} from "@/components/collector-space";
import { getAuthenticatedUser } from "@/lib/supabase/server";

export const generateMetadata = () => workspaceMetadata("collection");

export default async function CollectionsPage({
  searchParams,
}: PageProps<"/collections">) {
  const { supabase, user } = await getAuthenticatedUser();
  if (supabase && user)
    return (
      <CollectorSpace
        mode="collection"
        accountId={user.id}
        card={(await searchParams).card}
      />
    );
  redirect("/collections/demo");
}
