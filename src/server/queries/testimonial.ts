import { db } from "../db";
import { websiteProperties, testimonials } from "~/server/db/schema";
import { eq, and } from "drizzle-orm";
import { cache } from "react";
import { env } from "~/env";
import type { TestimonialProps } from "../../lib/data";

const ACCOUNT_ID = 1125899906842628n;

export const getTestimonialProps = cache(
  async (): Promise<TestimonialProps | null> => {
    "use server";
    try {
      const [config] = await db
        .select({ testimonialProps: websiteProperties.testimonialProps })
        .from(websiteProperties)
        .where(eq(websiteProperties.accountId, ACCOUNT_ID))
        .limit(1);


      if (!config?.testimonialProps) return null;
      return JSON.parse(config.testimonialProps) as TestimonialProps;
    } catch (error) {
      console.error("Error fetching testimonial props:", error);
      return null;
    }
  },
);

export const getTestimonials = cache(async () => {
  "use server";
  try {
    const testimonialsData = await db
      .select({
        testimonialId: testimonials.testimonialId,
        name: testimonials.name,
        role: testimonials.role,
        content: testimonials.content,
        avatar: testimonials.avatar,
        rating: testimonials.rating,
      })
      .from(testimonials)
      .where(
        and(
          eq(testimonials.accountId, ACCOUNT_ID),
          eq(testimonials.isActive, true),
        ),
      )
      .orderBy(testimonials.sortOrder, testimonials.createdAt);

    return testimonialsData;
  } catch (error) {
    console.error("Error fetching testimonials:", error);
    return [];
  }
});
