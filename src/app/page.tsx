import { CardGallery } from "@/components/home/gallery/card-gallery";
import { getGalleryCards } from "@/lib/featured-cards";
import HomeDashboard from "./home-dashboard";

const exhibition = getGalleryCards();

export default function Home() {
  return (
    <main id="home">
      {exhibition.length === 9 && <CardGallery rows={exhibition} />}
      <HomeDashboard />
    </main>
  );
}
