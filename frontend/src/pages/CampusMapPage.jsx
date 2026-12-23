import CampusLiveMap from "../components/CampusLiveMap";

export default function CampusMapPage() {
  return (
    <main className="min-h-screen bg-[var(--bg-primary)] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <CampusLiveMap />
      </div>
    </main>
  );
}
