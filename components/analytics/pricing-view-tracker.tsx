"use client";

import { useEffect, useRef } from "react";
import { analytics } from "@/lib/analytics/events";

export function PricingViewTracker({
  location,
  targetId,
}: {
  location: "landing_plans" | "dashboard_config";
  targetId?: string;
}) {
  const trackedRef = useRef(false);

  useEffect(() => {
    if (trackedRef.current) {
      return;
    }

    if (!targetId || typeof IntersectionObserver === "undefined") {
      trackedRef.current = true;
      analytics.pricingViewed(location);
      return;
    }

    const element = document.getElementById(targetId);
    if (!element) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !trackedRef.current) {
          trackedRef.current = true;
          analytics.pricingViewed(location);
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [location, targetId]);

  return null;
}
