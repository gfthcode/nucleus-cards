import HomeDashboard from "../home-dashboard";

export const metadata = { robots: { index: false } };

export default function ClassicHome() {
  return (
    <main id="home">
      <HomeDashboard />
    </main>
  );
}
