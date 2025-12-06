"use client";

import * as React from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { getNeighborhoodsByCity } from "~/server/actions/locations";

export interface CityOption {
  city: string;
  province: string;
}

export interface LocationOption {
  neighborhoodId: bigint;
  city: string;
  province: string;
  municipality: string;
  neighborhood: string;
}

interface TwoLevelLocationSelectProps {
  cities: CityOption[];
  selectedCity?: string;
  selectedNeighborhood?: string;
  onCityChange: (city: string) => void;
  onNeighborhoodChange: (neighborhoodId: string) => void;
  cityPlaceholder?: string;
  neighborhoodPlaceholder?: string;
}

export function TwoLevelLocationSelect({
  cities,
  selectedCity,
  selectedNeighborhood,
  onCityChange,
  onNeighborhoodChange,
  cityPlaceholder = "Selecciona una ciudad...",
  neighborhoodPlaceholder = "Selecciona un barrio...",
}: TwoLevelLocationSelectProps) {
  const [neighborhoods, setNeighborhoods] = React.useState<LocationOption[]>(
    [],
  );
  const [loadingNeighborhoods, setLoadingNeighborhoods] = React.useState(false);

  const handleCityChange = async (cityValue: string) => {
    if (cityValue === "all") {
      onCityChange(""); // Empty string represents all cities
      onNeighborhoodChange("all");
      setNeighborhoods([]);
      return;
    }

    // Extract city name from the combined value
    const city = cityValue.split("|")[0] ?? "";
    onCityChange(city);
    onNeighborhoodChange("all"); // Reset neighborhood selection to "all"

    if (city) {
      setLoadingNeighborhoods(true);
      try {
        const cityNeighborhoods = await getNeighborhoodsByCity(city);
        setNeighborhoods(cityNeighborhoods);
      } catch (error) {
        console.error("Error loading neighborhoods:", error);
        setNeighborhoods([]);
      } finally {
        setLoadingNeighborhoods(false);
      }
    } else {
      setNeighborhoods([]);
    }
  };

  const formatCityDisplay = (city: CityOption) => {
    return `${city.city}, ${city.province}`;
  };

  return (
    <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
      {/* City Selector */}
      <div>
        <Select
          value={
            selectedCity === "" || !selectedCity
              ? "all"
              : `${selectedCity}|${cities.find((c) => c.city === selectedCity)?.province || ""}`
          }
          onValueChange={handleCityChange}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder={cityPlaceholder} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas las ciudades</SelectItem>
            {cities.map((city, index) => (
              <SelectItem
                key={`${city.city}-${city.province}-${index}`}
                value={`${city.city}|${city.province}`}
              >
                {formatCityDisplay(city)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Neighborhood Selector */}
      <div>
        <Select
          value={selectedNeighborhood}
          onValueChange={onNeighborhoodChange}
          disabled={!selectedCity || loadingNeighborhoods}
        >
          <SelectTrigger className="w-full">
            <SelectValue
              placeholder={
                !selectedCity
                  ? "Primero selecciona ciudad"
                  : loadingNeighborhoods
                    ? "Cargando barrios..."
                    : neighborhoodPlaceholder
              }
            />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toda la ciudad</SelectItem>
            {neighborhoods.map((neighborhood) => (
              <SelectItem
                key={neighborhood.neighborhoodId.toString()}
                value={neighborhood.neighborhoodId.toString()}
              >
                {neighborhood.neighborhood}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
