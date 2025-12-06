"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X, Move } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { cn } from "~/lib/utils";
import type { PropertyImage } from "~/lib/data";

interface WatermarkConfig {
  enabled: boolean;
  position: string;
  sizePercentage: number;
  opacity: number;
  logoUrl: string;
}

interface ImageGalleryProps {
  images: PropertyImage[];
  title: string;
  watermarkConfig?: WatermarkConfig;
}

export function ImageGallery({ images, title, watermarkConfig }: ImageGalleryProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loaded, setLoaded] = useState<boolean[]>(
    Array(images.length).fill(false),
  );
  const [watermarkedImages, setWatermarkedImages] = useState<PropertyImage[]>([]);
  const [watermarkingStatus, setWatermarkingStatus] = useState<boolean[]>([]);
  const [isClient, setIsClient] = useState(false);
  const logoImageRef = useRef<HTMLImageElement | null>(null);

  // AI comparison modal state
  const [comparisonModal, setComparisonModal] = useState<{
    isOpen: boolean;
    aiImage: PropertyImage | null;
    originalImage: PropertyImage | null;
  } | null>(null);
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const comparisonContainerRef = useRef<HTMLDivElement | null>(null);

  // Preload and cache logo once
  const preloadLogo = (logoUrl: string): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
      if (logoImageRef.current) {
        resolve(logoImageRef.current);
        return;
      }

      const logo = new window.Image();
      logo.crossOrigin = 'anonymous';

      logo.onload = () => {
        logoImageRef.current = logo;
        resolve(logo);
      };

      logo.onerror = () => {
        const error = new Error(`Failed to load logo: ${logoUrl}`);
        reject(error);
      };

      logo.src = logoUrl;
    });
  };

  // Optimized watermark function that uses cached logo
  const applyWatermark = (imageUrl: string, cachedLogo: HTMLImageElement, position: string, sizePercentage: number, opacity: number): Promise<string> => {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new window.Image();

      img.crossOrigin = 'anonymous';

      img.onload = () => {
        canvas.width = img.width;
        canvas.height = img.height;
        ctx?.drawImage(img, 0, 0);

        // Calculate watermark size
        const watermarkWidth = (img.width * sizePercentage) / 100;
        const aspectRatio = cachedLogo.height / cachedLogo.width;
        const watermarkHeight = watermarkWidth * aspectRatio;

        // Calculate position
        let x, y;
        const margin = 20;

        switch (position) {
          case 'northeast':
            x = img.width - watermarkWidth - margin;
            y = margin;
            break;
          case 'northwest':
            x = margin;
            y = margin;
            break;
          case 'southwest':
            x = margin;
            y = img.height - watermarkHeight - margin;
            break;
          case 'center':
            x = (img.width - watermarkWidth) / 2;
            y = (img.height - watermarkHeight) / 2;
            break;
          case 'southeast':
          default:
            x = img.width - watermarkWidth - margin;
            y = img.height - watermarkHeight - margin;
            break;
        }

        // Apply watermark with configurable opacity
        if (ctx) {
          ctx.globalAlpha = opacity;
          ctx.drawImage(cachedLogo, x, y, watermarkWidth, watermarkHeight);
        }

        const watermarkedUrl = canvas.toDataURL('image/jpeg', 0.9);
        resolve(watermarkedUrl);
      };

      img.onerror = () => {
        resolve(imageUrl);
      };

      img.src = imageUrl;
    });
  };

  // Detect client-side mounting to prevent hydration errors
  useEffect(() => {
    setIsClient(true);
  }, []);

  // Process images with watermarks - optimized version
  useEffect(() => {
    if (!isClient) {
      return;
    }

    const processImages = async () => {

      if (!watermarkConfig?.enabled || !watermarkConfig.logoUrl || images.length === 0) {
        setWatermarkedImages(images);
        setWatermarkingStatus(Array(images.length).fill(false));
        return;
      }

      // Initialize watermarking status
      setWatermarkingStatus(Array(images.length).fill(true));

      try {
        // Step 1: Preload logo once
        const cachedLogo = await preloadLogo(watermarkConfig.logoUrl);

        // Step 2: Process current image first (priority)
        const processImageAtIndex = async (index: number) => {
          try {
            const image = images[index];
            if (!image) return null;

            const watermarkedUrl = await applyWatermark(
              image.url,
              cachedLogo,
              watermarkConfig.position,
              watermarkConfig.sizePercentage,
              watermarkConfig.opacity
            );

            return { ...image, url: watermarkedUrl };
          } catch (error) {
            return images[index];
          }
        };

        // Process first image immediately
        const firstImage = await processImageAtIndex(0);
        if (firstImage) {
          setWatermarkedImages([firstImage]);
          setWatermarkingStatus(prev => {
            const newStatus = [...prev];
            newStatus[0] = false;
            return newStatus;
          });
        }

        // Process remaining images
        const remainingIndices = Array.from({ length: images.length }, (_, i) => i).filter(i => i !== 0);
        const remainingPromises = remainingIndices.map(processImageAtIndex);
        const remainingProcessed = await Promise.all(remainingPromises);

        // Combine first image with remaining
        const allProcessed = [firstImage, ...remainingProcessed].filter((img): img is PropertyImage => img !== null);

        setWatermarkedImages(allProcessed);
        setWatermarkingStatus(Array(images.length).fill(false));
      } catch (error) {
        setWatermarkedImages(images);
        setWatermarkingStatus(Array(images.length).fill(false));
      }
    };

    void processImages();
  }, [images, watermarkConfig, isClient]);

  // Use watermarked images if available and client has mounted, otherwise use original images
  // This ensures server/client rendering consistency
  const imagesToDisplay = isClient && watermarkedImages.length > 0 ? watermarkedImages : images;

  // Make sure we have valid images
  const validImages = imagesToDisplay?.filter((img) => img.url && img.url !== "") || [];

  // Use a default placeholder if no valid images
  const defaultPlaceholder = "/suburban-dream.png";

  if (validImages.length === 0) {
    validImages.push({
      url: defaultPlaceholder,
      alt: title || "Property image",
    });
  }

  const handlePrevious = () => {
    setCurrentIndex((prev) => (prev === 0 ? validImages.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev === validImages.length - 1 ? 0 : prev + 1));
  };

  const handleThumbnailClick = (index: number) => {
    setCurrentIndex(index);
  };

  const handleImageLoad = (index: number) => {
    setLoaded((prev) => {
      const newLoaded = [...prev];
      newLoaded[index] = true;
      return newLoaded;
    });
  };

  // Transform image tags based on AI processing type
  const getDisplayLabel = (tag: string | undefined): string | undefined => {
    if (!tag) return undefined;

    // Don't show labels for any AI processing types
    if (tag.startsWith('ai_')) {
      return undefined;
    }

    // Return original tag for other cases
    return tag;
  };

  // Find original image by ID for AI comparison
  const findOriginalImage = (originId: string): PropertyImage | undefined => {
    return images.find(img => img.id === originId);
  };

  // AI tags that should NOT show the "Generado por IA" badge or compare button
  const excludedAiTags = ['ai_blur_faces', 'ai_remove_clutter', 'ai_enhance_lighting'];

  // Check if image should show AI comparison features
  const shouldShowAiComparison = (image: PropertyImage): boolean => {
    if (!image.originImageId) return false;
    if (image.tag && excludedAiTags.includes(image.tag)) return false;
    return true;
  };

  // Update slider position for comparison modal
  const updateSliderPosition = useCallback((clientX: number) => {
    if (!comparisonContainerRef.current) return;
    const rect = comparisonContainerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const percentage = Math.min(100, Math.max(0, (x / rect.width) * 100));
    setSliderPosition(percentage);
  }, []);

  // Open comparison modal for AI-generated image
  const openComparisonModal = (aiImage: PropertyImage) => {
    if (!aiImage.originImageId) return;
    const original = findOriginalImage(aiImage.originImageId);
    if (original) {
      setComparisonModal({
        isOpen: true,
        aiImage,
        originalImage: original,
      });
      setSliderPosition(50); // Reset slider position
    }
  };

  return (
    <div className="space-y-4">
      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg">
        {validImages.map((image, index) => {
          const isWatermarking = watermarkingStatus[index] ?? false;
          const shouldShowImage = !isWatermarking || !watermarkConfig?.enabled;

          return (
            <div
              key={index}
              className={cn(
                "absolute inset-0 transition-opacity duration-500",
                index === currentIndex
                  ? "opacity-100"
                  : "pointer-events-none opacity-0",
              )}
            >
              {shouldShowImage ? (
                <>
                  <Image
                    src={image.url || "/placeholder.svg"}
                    alt={image.alt || title}
                    fill
                    className={cn(
                      "object-cover transition-opacity duration-300",
                      !loaded[index] && "opacity-0"
                    )}
                    priority={index === 0}
                    onLoad={() => handleImageLoad(index)}
                  />
                  {!loaded[index] && (
                    <div className="absolute inset-0 animate-pulse bg-muted" />
                  )}
                </>
              ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-muted/80 to-muted backdrop-blur-sm">
                  <div className="relative">
                    <div className="h-12 w-12 animate-spin rounded-full border-[3px] border-muted-foreground/20 border-t-primary" />
                    <div className="absolute inset-0 h-12 w-12 animate-ping rounded-full border-[3px] border-primary/20" style={{ animationDuration: '2s' }} />
                  </div>
                </div>
              )}
              {/* AI-generated badge (excludes certain AI tags) */}
              {shouldShowAiComparison(image) && shouldShowImage && (
                <Badge className="absolute bottom-4 left-4 bg-rose-500 text-white">
                  Generado por IA
                </Badge>
              )}
              {/* Regular tag badge (only if not showing AI comparison) */}
              {!shouldShowAiComparison(image) && (() => {
                const displayLabel = getDisplayLabel(image.tag);
                return displayLabel && shouldShowImage && (
                  <Badge className="absolute bottom-4 left-4 bg-black/70 text-white">
                    {displayLabel}
                  </Badge>
                );
              })()}
              {/* Compare button for AI images (excludes certain AI tags) */}
              {shouldShowAiComparison(image) && shouldShowImage && findOriginalImage(image.originImageId!) && (
                <Button
                  variant="outline"
                  size="sm"
                  className="absolute bottom-4 right-4 bg-white/90 hover:bg-white"
                  onClick={() => openComparisonModal(image)}
                >
                  <Move className="mr-2 h-4 w-4" />
                  Comparar
                </Button>
              )}
            </div>
          );
        })}

        {validImages.length > 1 && (
          <>
            <Button
              variant="outline"
              size="icon"
              className="absolute left-4 top-1/2 h-10 w-10 -translate-y-1/2 rounded-full bg-white/80 hover:bg-white"
              onClick={handlePrevious}
              aria-label="Previous image"
            >
              <ChevronLeft className="h-6 w-6" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="absolute right-4 top-1/2 h-10 w-10 -translate-y-1/2 rounded-full bg-white/80 hover:bg-white"
              onClick={handleNext}
              aria-label="Next image"
            >
              <ChevronRight className="h-6 w-6" />
            </Button>
          </>
        )}
      </div>

      {validImages.length > 1 && (
        <div className="flex space-x-2 overflow-x-auto pb-2">
          {validImages.map((image, index) => (
            <button
              key={index}
              className={cn(
                "relative h-20 w-20 flex-shrink-0 overflow-hidden rounded-md border-2",
                index === currentIndex
                  ? "border-primary"
                  : "border-transparent",
              )}
              onClick={() => handleThumbnailClick(index)}
              aria-label={`View image ${index + 1}`}
            >
              <Image
                src={image.url || "/placeholder.svg"}
                alt={image.alt || `${title} - Thumbnail ${index + 1}`}
                fill
                className="object-cover"
                loading="lazy"
              />
            </button>
          ))}
        </div>
      )}

      {/* AI Comparison Modal */}
      {comparisonModal?.isOpen && comparisonModal.aiImage && comparisonModal.originalImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80">
          <div className="relative max-h-[90vh] max-w-[90vw]">
            {/* Close button */}
            <Button
              variant="ghost"
              size="icon"
              className="absolute -top-12 right-0 text-white hover:bg-white/20"
              onClick={() => setComparisonModal(null)}
            >
              <X className="h-6 w-6" />
            </Button>

            {/* Comparison container */}
            <div
              ref={comparisonContainerRef}
              className="relative aspect-[16/9] w-[90vw] max-w-6xl cursor-ew-resize overflow-hidden rounded-lg"
              onMouseMove={(e) => isDragging && updateSliderPosition(e.clientX)}
              onMouseUp={() => setIsDragging(false)}
              onMouseLeave={() => setIsDragging(false)}
              onTouchMove={(e) => isDragging && e.touches[0] && updateSliderPosition(e.touches[0].clientX)}
              onTouchEnd={() => setIsDragging(false)}
            >
              {/* AI image (background - full) */}
              <Image
                src={comparisonModal.aiImage.url}
                alt="AI Enhanced"
                fill
                className="object-cover"
              />

              {/* Original image (clipped from left) */}
              <div
                className="absolute inset-0"
                style={{ clipPath: `inset(0 ${100 - sliderPosition}% 0 0)` }}
              >
                <Image
                  src={comparisonModal.originalImage.url}
                  alt="Original"
                  fill
                  className="object-cover"
                />
              </div>

              {/* Slider handle */}
              <div
                className="absolute bottom-0 top-0 w-1 bg-white shadow-lg transition-all duration-75 ease-out"
                style={{ left: `${sliderPosition}%` }}
              >
                <div
                  className={cn(
                    "absolute top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center rounded-full border-2 border-gray-200 bg-white shadow-xl transition-all duration-200",
                    isDragging && "cursor-grabbing scale-110 border-rose-400 shadow-2xl"
                  )}
                  onMouseDown={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onTouchStart={(e) => { e.preventDefault(); setIsDragging(true); }}
                  role="slider"
                  aria-valuenow={sliderPosition}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Arrastrar para comparar"
                >
                  <Move className="h-5 w-5 text-gray-600" />
                </div>
              </div>

              {/* Labels */}
              <div className="absolute bottom-4 left-4 rounded bg-black/70 px-2 py-1 text-sm text-white">
                Original
              </div>
              <div className="absolute bottom-4 right-4 rounded bg-rose-500 px-2 py-1 text-sm text-white">
                Mejorado IA
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
