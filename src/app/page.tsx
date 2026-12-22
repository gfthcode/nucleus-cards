import { CardGallery } from "@/components/home/gallery/card-gallery";
import { getGalleryCards } from "@/lib/featured-cards";
import HomeDashboard from "./home-dashboard";

const exhibition = getGalleryCards();

export default async function Home({ searchParams }: PageProps<"/">) {
  const { exhibit } = await searchParams;
  const position =
    typeof exhibit === "string" && /^\d+$/.test(exhibit) ? Number(exhibit) : 1;
  const start =
    position >= 1 && position <= exhibition.length ? position - 1 : 0;
  return (
    <main id="home">
      {exhibition.length > 0 && (
        <CardGallery key={start} rows={exhibition} start={start} />
      )}
      <HomeDashboard museum />
    </main>
  );
}
