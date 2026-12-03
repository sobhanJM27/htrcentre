import HeatLossCalculator from "@/components/calculations/HeatLossCalculator";
import SeoTags from "@/utils/seo";

export default function Calculations() {
  return (
    <>
      <SeoTags
        title="Calculations"
        description="Estimate home heat loss and annual heating energy from room measurements with the HTRC calculator."
      />
      <main className="min-h-[65vh] bg-[#f7fbf9] px-4 pt-5 pb-12 text-card-foreground sm:px-8 sm:pt-8 dark:bg-[#0d1815]">
        <HeatLossCalculator />
      </main>
    </>
  );
}
