import type { Metadata } from "next";
import React from "react";
import {
  buildPageMetadata,
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
} from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/",
  title: DEFAULT_TITLE,
  description: DEFAULT_DESCRIPTION,
});
import { HomeHero } from "@/components/sections/HomeHero";
import { Stats } from "@/components/sections/Stats";
import { SolutionsSection } from "@/components/sections/SolutionsSection";
import { AgenticAISection } from "@/components/sections/AgenticAISection";
import { IndustriesSection } from "@/components/sections/IndustriesSection";
import { FollowTheSunSection } from "@/components/sections/FollowTheSunSection";
import { BangladeshAdvantage } from "@/components/sections/BangladeshAdvantage";
import { GovernanceSection } from "@/components/sections/GovernanceSection";
import { FinalCta } from "@/components/sections/FinalCta";

export default function HomePage() {
  return (
    <>
      <HomeHero />
      <FollowTheSunSection />
      <Stats />
      <SolutionsSection />
      <AgenticAISection />
      <IndustriesSection />

      <BangladeshAdvantage />
      <GovernanceSection />
      <FinalCta />
    </>
  );
}
