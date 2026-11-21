import HeatLossCalculator from "@/components/calculations/HeatLossCalculator";
import Image from "@/components/ui/Image";
import { bgTextColor1, mainStyle, textTitle1 } from "@/constants/styles";
import { cn } from "@/lib/utils";
import SeoTags from "@/utils/seo";

export default function Calculations() {
  return (
    <>
      <SeoTags
        title="Calculations"
        description="Estimate home heat loss and annual heating energy from room measurements with the HTRC calculator."
      />
      <main className={cn(mainStyle, "gap-8 px-4 pb-16 sm:px-8")}>
        <header className="grid w-full max-w-6xl items-center gap-6 overflow-hidden rounded-2xl border border-primary/30 bg-linear-to-br from-primary/15 via-background to-background px-5 py-7 sm:px-8 md:grid-cols-[minmax(0,1fr)_minmax(0,0.65fr)] md:px-12">
          <div className="grid justify-items-start gap-4">
            <h1 className={cn(textTitle1, bgTextColor1)}>Calculations</h1>
            <h2 className="text-xl font-semibold sm:text-2xl">
              Home heat loss
            </h2>
            <p className="max-w-lg leading-relaxed">
              Estimate how much heat your home loses through its surfaces and
              air leaks, and how much heating energy that adds up to over a
              year.
            </p>
          </div>
          <Image
            src="/home-thermal.png"
            alt=""
            className="hidden w-full max-w-sm justify-self-end drop-shadow-xl md:flex"
          />
        </header>
        <HeatLossCalculator />
      </main>
    </>
  );
}
