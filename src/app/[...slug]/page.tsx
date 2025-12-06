import type { Metadata } from "next";
import { DropdownMenuItem } from "~/components/ui/dropdown-menu";
import { DropdownMenuContent } from "~/components/ui/dropdown-menu";
import { DropdownMenuTrigger } from "~/components/ui/dropdown-menu";
import { DropdownMenu } from "~/components/ui/dropdown-menu";
import Link from "next/link";
import { searchListings, type SearchFilters } from "~/server/queries/listings";
import { PropertyCard } from "~/components/listing-card";
import { getCities, getPriceRange } from "~/server/actions/locations";
import { env } from "~/env";
import { PropertyCardSkeleton } from "~/components/property-card-skeleton";
import { Button } from "~/components/ui/button";
import { ArrowLeft, SlidersHorizontal } from "lucide-react";
import { parseSearchSlug, type PropertyType } from "~/lib/search-utils";
import Footer from "~/components/footer";
import { SearchBar } from "~/components/search-bar";
import { Suspense } from "react";

// Generate dynamic metadata based on search parameters
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}): Promise<Metadata> {
  const unwrappedParams = await params;
  const slugString = unwrappedParams.slug.join("/");
  const parsedParams = parseSearchSlug(slugString);
  const {
    location = "",
    propertyType = "any",
    status = "for-sale",
  } = parsedParams;

  // Build title and description based on search parameters
  let title = "Propiedades";
  let description = "Explora nuestras propiedades disponibles.";

  if (status === "for-rent") {
    title = "Propiedades en Alquiler";
    description =
      "Encuentra propiedades en alquiler en las mejores ubicaciones.";
  } else if (status === "for-sale") {
    title = "Propiedades en Venta";
    description =
      "Descubre propiedades en venta que se adaptan a tus necesidades.";
  }

  if (propertyType !== "any") {
    const propertyTypeLabels: Record<Exclude<PropertyType, "any">, string> = {
      piso: status === "for-rent" ? "Pisos en Alquiler" : "Pisos en Venta",
      casa: status === "for-rent" ? "Casas en Alquiler" : "Casas en Venta",
      local: status === "for-rent" ? "Locales en Alquiler" : "Locales en Venta",
      solar: "Solares en Venta",
      garaje:
        status === "for-rent" ? "Garajes en Alquiler" : "Garajes en Venta",
    };

    if (propertyType in propertyTypeLabels) {
      title = propertyTypeLabels[propertyType];
    }
  }

  if (location && location !== "todas-ubicaciones") {
    const locationName = decodeURIComponent(location.replace(/-/g, " "));
    const capitalizedLocationName =
      locationName.charAt(0).toUpperCase() + locationName.slice(1);
    title += ` en ${capitalizedLocationName}`;
    description += ` en ${capitalizedLocationName}.`;
  }

  return {
    metadataBase: new URL("https://acropolis-realestate.com"),
    title: `${title} | Acropolis Bienes Raíces`,
    description,
    openGraph: {
      title: `${title} | Acropolis Bienes Raíces`,
      description,
      url: `/${slugString}`,
      type: "website",
    },
    alternates: {
      canonical: `/${slugString}`,
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

interface SearchPageProps {
  params: Promise<{
    slug: string[];
  }>;
  searchParams: Promise<{
    sort?: string;
  }>;
}

export default async function SearchPage({
  params,
  searchParams,
}: SearchPageProps) {
  // Join the slug array into a single string
  const unwrappedParams = await params;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const unwrappedSearchParams = await searchParams;
  const slugString = unwrappedParams.slug.join("/");

  // Parse the slug to get search parameters
  const parsedParams = parseSearchSlug(slugString);

  // Destructure search parameters
  const {
    location = "",
    propertyType = "any",
    bedrooms = "any",
    bathrooms = "any",
    status = "for-sale",
    minPrice,
    maxPrice,
  } = parsedParams;

  // Build search filters
  const searchFilters: SearchFilters = {
    location: location || undefined,
    propertyType: propertyType === "any" ? undefined : propertyType,
    status: status as "for-sale" | "for-rent",
    bedrooms: bedrooms === "any" ? undefined : parseInt(bedrooms),
    bathrooms: bathrooms === "any" ? undefined : parseInt(bathrooms),
    minPrice,
    maxPrice,
  };

  // Get data for search bar
  const accountId = BigInt(env.NEXT_PUBLIC_ACCOUNT_ID);
  const [cities, priceRange, listings] = await Promise.all([
    getCities(),
    getPriceRange(accountId),
    searchListings(searchFilters, 50), // Increased limit for better results
  ]);

  // Hardcoded property types
  const propertyTypes = ["piso", "casa", "local", "solar", "garaje"];

  // Ensure priceRange has valid numbers
  const validPriceRange = {
    minPrice: typeof priceRange.minPrice === "number" ? priceRange.minPrice : 0,
    maxPrice:
      typeof priceRange.maxPrice === "number" ? priceRange.maxPrice : 2000000,
  };

  // Build title of the search
  let searchTitle = "Propiedades";

  if (status === "for-rent") {
    searchTitle = "Propiedades en Alquiler";
  } else if (status === "for-sale") {
    searchTitle = "Propiedades en Venta";
  }

  if (propertyType !== "any") {
    const propertyTypeLabels: Record<Exclude<PropertyType, "any">, string> = {
      piso: status === "for-rent" ? "Pisos en Alquiler" : "Pisos en Venta",
      casa: status === "for-rent" ? "Casas en Alquiler" : "Casas en Venta",
      local: status === "for-rent" ? "Locales en Alquiler" : "Locales en Venta",
      solar: "Solares en Venta",
      garaje:
        status === "for-rent" ? "Garajes en Alquiler" : "Garajes en Venta",
    };

    if (propertyType in propertyTypeLabels) {
      searchTitle = propertyTypeLabels[propertyType];
    }
  }

  if (location && location !== "todas-ubicaciones") {
    const locationName = decodeURIComponent(location.replace(/-/g, " "));
    const capitalizedLocationName =
      locationName.charAt(0).toUpperCase() + locationName.slice(1);
    searchTitle += ` en ${capitalizedLocationName}`;
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        {/* Breadcrumb */}
        <nav className="py-4" aria-label="Breadcrumb">
          <ol className="flex items-center text-sm">
            <li>
              <Link
                href="/"
                className="text-muted-foreground hover:text-primary"
              >
                Inicio
              </Link>
            </li>
            <li className="mx-2">/</li>
            <li className="font-medium" aria-current="page">
              {searchTitle}
            </li>
          </ol>
        </nav>

        <div className="mb-8 mt-8">
          <SearchBar
            initialParams={parsedParams}
            cities={cities}
            propertyTypes={propertyTypes}
            priceRange={validPriceRange}
          />
        </div>

        <div className="mb-8 flex items-center justify-between">
          <Button variant="outline" size="sm" asChild>
            <Link href="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Volver
            </Link>
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <SlidersHorizontal className="mr-2 h-4 w-4" />
                Ordenar
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem asChild>
                <Link href={`/${slugString}?sort=default`} className="w-full">
                  Destacados primero
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/${slugString}?sort=newest`} className="w-full">
                  Más recientes
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/${slugString}?sort=price-asc`} className="w-full">
                  Precio: menor a mayor
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link
                  href={`/${slugString}?sort=price-desc`}
                  className="w-full"
                >
                  Precio: mayor a menor
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/${slugString}?sort=size-asc`} className="w-full">
                  Tamaño: menor a mayor
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/${slugString}?sort=size-desc`} className="w-full">
                  Tamaño: mayor a menor
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="mb-8">
          <h1 className="text-3xl font-bold">{searchTitle}</h1>
          <p className="text-muted-foreground">
            {listings.length} propiedades encontradas
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          <Suspense
            fallback={Array.from({ length: 6 }).map((_, i) => (
              <PropertyCardSkeleton key={i} />
            ))}
          >
            {listings.map((listing) => (
              <PropertyCard
                key={listing.listingId.toString()}
                listing={listing}
              />
            ))}
          </Suspense>
        </div>
      </div>
      <Footer />
    </main>
  );
}
