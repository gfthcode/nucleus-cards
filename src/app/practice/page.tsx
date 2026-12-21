import {
  CollectorSpace,
  workspaceMetadata,
} from "@/components/collector-space";
export const generateMetadata = () => workspaceMetadata("practice");
export default async function PracticePage({
  searchParams,
}: PageProps<"/practice">) {
  return <CollectorSpace mode="practice" card={(await searchParams).card} />;
}
