import { EmptyState } from "../components/common";

export default function PlaceholderPage({ title, description }) {
  return (
    <section className="max-w-4xl mx-auto">
      <EmptyState
        title={title}
        description={
          description || "This module is scheduled in the upcoming milestone."
        }
      />
    </section>
  );
}
