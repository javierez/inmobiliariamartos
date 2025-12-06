"use server";

import { db } from "~/server/db";
import { locations, listings, properties } from "~/server/db/schema";
import { sql, min, max, eq } from "drizzle-orm";

export async function getActiveLocations(accountId: bigint) {
  try {
    // Get distinct neighborhood IDs from properties through listings for this account
    const activeNeighborhoodIds = await db
      .selectDistinct({ neighborhoodId: properties.neighborhoodId })
      .from(listings)
      .innerJoin(properties, eq(listings.propertyId, properties.propertyId))
      .where(
        sql`${properties.neighborhoodId} IS NOT NULL AND ${listings.accountId} = ${accountId} AND ${listings.publishToWebsite} = true`,
      );

    if (activeNeighborhoodIds.length === 0) {
      return [];
    }

    // Get location details for active neighborhoods
    const locationData = await db
      .select({
        neighborhoodId: locations.neighborhoodId,
        city: locations.city,
        province: locations.province,
        municipality: locations.municipality,
        neighborhood: locations.neighborhood,
      })
      .from(locations)
      .where(
        sql`${locations.neighborhoodId} IN (${activeNeighborhoodIds
          .map((item) => item.neighborhoodId)
          .join(", ")}) AND ${locations.isActive} = true`,
      )
      .orderBy(locations.province, locations.city, locations.neighborhood);

    return locationData;
  } catch (error) {
    console.error("Error fetching active locations:", error);
    return [];
  }
}

export async function getAllLocations() {
  try {
    const locationData = await db
      .select({
        neighborhoodId: locations.neighborhoodId,
        city: locations.city,
        province: locations.province,
        municipality: locations.municipality,
        neighborhood: locations.neighborhood,
      })
      .from(locations)
      .where(sql`${locations.isActive} = true`)
      .orderBy(locations.province, locations.city, locations.neighborhood);

    return locationData;
  } catch (error) {
    console.error("Error fetching all locations:", error);
    return [];
  }
}

export async function getCities() {
  try {
    const cities = await db
      .selectDistinct({
        city: locations.city,
        province: locations.province,
      })
      .from(locations)
      .where(sql`${locations.isActive} = true`)
      .orderBy(locations.province, locations.city);

    return cities;
  } catch (error) {
    console.error("Error fetching cities:", error);
    return [];
  }
}

export async function getNeighborhoodsByCity(city: string) {
  try {
    const neighborhoods = await db
      .select({
        neighborhoodId: locations.neighborhoodId,
        city: locations.city,
        province: locations.province,
        municipality: locations.municipality,
        neighborhood: locations.neighborhood,
      })
      .from(locations)
      .where(sql`${locations.city} = ${city} AND ${locations.isActive} = true`)
      .orderBy(locations.neighborhood);

    return neighborhoods;
  } catch (error) {
    console.error("Error fetching neighborhoods:", error);
    return [];
  }
}

export async function getPropertyTypes(accountId: bigint) {
  try {
    const propertyTypes = await db
      .selectDistinct({ propertyType: properties.propertyType })
      .from(properties)
      .where(
        sql`${properties.accountId} = ${accountId} AND ${properties.isActive} = true`,
      )
      .orderBy(properties.propertyType);

    return propertyTypes.map((p) => p.propertyType).filter(Boolean);
  } catch (error) {
    console.error("Error fetching property types:", error);
    return [];
  }
}

export async function getPriceRange(accountId: bigint) {
  try {
    const priceRange = await db
      .select({
        minPrice: min(listings.price),
        maxPrice: max(listings.price),
      })
      .from(listings)
      .where(
        sql`${listings.accountId} = ${accountId} AND ${listings.isActive} = true AND ${listings.publishToWebsite} = true`,
      );

    return priceRange[0] || { minPrice: 0, maxPrice: 2000000 };
  } catch (error) {
    console.error("Error fetching price range:", error);
    return { minPrice: 0, maxPrice: 2000000 };
  }
}
