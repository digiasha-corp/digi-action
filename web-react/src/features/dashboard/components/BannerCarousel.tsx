import { ChevronLeft, ChevronRight, Megaphone } from 'lucide-react'
import { useEffect, useState } from 'react'
import { DEFAULT_BANNER_SLIDES } from '@/features/dashboard/services/dashboardService'
import type { BannerSlide } from '@/features/dashboard/types'

interface BannerCarouselProps {
  slides: BannerSlide[]
}

export function BannerCarousel({ slides }: BannerCarouselProps) {
  const activeSlides = slides.length > 0 ? slides : DEFAULT_BANNER_SLIDES
  const [currentIndex, setCurrentIndex] = useState(0)

  const safeIndex = currentIndex >= activeSlides.length ? 0 : currentIndex

  useEffect(() => {
    if (activeSlides.length <= 1) return
    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % activeSlides.length)
    }, 4500)
    return () => window.clearInterval(timer)
  }, [activeSlides.length])

  function handlePrev() {
    setCurrentIndex((prev) => (prev - 1 + activeSlides.length) % activeSlides.length)
  }

  function handleNext() {
    setCurrentIndex((prev) => (prev + 1) % activeSlides.length)
  }

  return (
    <div className="relative">
      <div className="flex justify-between items-center mb-1.5 px-0.5">
        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center space-x-1.5">
          <Megaphone className="h-3.5 w-3.5 text-teal-600" />
          <span>Informasi &amp; Pengumuman</span>
        </span>
        <span className="text-[10px] text-slate-400 font-medium">
          {safeIndex + 1} / {activeSlides.length}
        </span>
      </div>

      <div className="relative overflow-hidden rounded-3xl bg-slate-900 shadow-md aspect-[21/9] md:aspect-[32/9] lg:aspect-[4/1] border border-slate-200/80 group">
        <div
          className="w-full h-full flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${safeIndex * 100}%)` }}
        >
          {activeSlides.map((slide) => (
            <div key={slide.banner_id} className="w-full h-full shrink-0 relative select-none">
              <img
                src={slide.image_url}
                alt={slide.title}
                onError={(e) => {
                  e.currentTarget.src = DEFAULT_BANNER_SLIDES[0].image_url
                }}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/45 to-transparent flex flex-col justify-end p-3.5 sm:p-4 text-white">
                <span
                  className={`px-2 py-0.5 ${slide.tag_bg} font-bold rounded text-[9px] w-fit mb-1 shadow-sm uppercase tracking-wider`}
                >
                  {slide.tag}
                </span>
                <h4 className="font-bold text-xs sm:text-sm line-clamp-1 text-white">
                  {slide.title}
                </h4>
                <p className="text-[10px] sm:text-xs text-slate-300 line-clamp-1 mt-0.5">
                  {slide.description}
                </p>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={handlePrev}
          aria-label="Slide sebelumnya"
          className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-slate-950/60 hover:bg-slate-950 text-white flex items-center justify-center backdrop-blur-xs transition opacity-75 group-hover:opacity-100 cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleNext}
          aria-label="Slide berikutnya"
          className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-slate-950/60 hover:bg-slate-950 text-white flex items-center justify-center backdrop-blur-xs transition opacity-75 group-hover:opacity-100 cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex space-x-1.5 z-20">
          {activeSlides.map((slide, idx) => (
            <button
              key={slide.banner_id}
              type="button"
              onClick={() => setCurrentIndex(idx)}
              aria-label={`Slide ${idx + 1}`}
              className={`${
                idx === safeIndex
                  ? 'w-5 h-1.5 bg-teal-400'
                  : 'w-2 h-1.5 bg-white/50 hover:bg-white'
              } rounded-full transition-all duration-300 cursor-pointer`}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
