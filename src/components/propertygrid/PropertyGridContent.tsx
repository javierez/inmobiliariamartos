"use client";

import { motion } from "framer-motion";
import type { ListingCardData } from "~/server/queries/listings";
import { PropertyCard } from "~/components/listing-card";
import { staggerContainer } from "~/lib/animations";

interface PropertyGridContentProps {
  listings: ListingCardData[];
}

const cardVariants = {
  hidden: { opacity: 0, y: 20, scale: 0.95 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: "spring",
      stiffness: 300,
      damping: 20
    }
  }
};

export function PropertyGridContent({ listings }: PropertyGridContentProps) {
  return (
    <motion.div 
      className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3"
      variants={staggerContainer}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.1 }}
    >
      {listings.map((listing) => (
        <motion.div
          key={listing.listingId.toString()}
          variants={cardVariants}
          whileHover={{ 
            y: -5,
            transition: { duration: 0.3 }
          }}
        >
          <PropertyCard listing={listing} />
        </motion.div>
      ))}
    </motion.div>
  );
}