import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Award, ChevronLeft, ChevronRight, Pause, Play, Layers } from 'lucide-react';

// Import the 5 fresh guaranteed empty chemical lab images (zero people)
import imgWorkbench from '../assets/images/lab_empty_workbench_v3_1786443837561.jpg';
import imgBeaker from '../assets/images/lab_empty_beaker_v3_1786443854209.jpg';
import imgGlassware from '../assets/images/lab_empty_glassware_v3_1786443868318.jpg';
import imgSpectrometer from '../assets/images/lab_empty_spectrometer_v3_1786443885260.jpg';
import imgCabinet from '../assets/images/lab_empty_cabinet_v3_1786443899165.jpg';

interface Props {
  onNavigateLogin?: () => void;
  onSelectSearchChemical?: (chem: any) => void;
}

interface LabImageItem {
  id: number;
  title: string;
  category: string;
  description: string;
  src: string;
  badge: string;
}

const LAB_IMAGES: LabImageItem[] = [
  {
    id: 1,
    title: 'Central Analytical Laboratory Workbench',
    category: 'High-Throughput Facility',
    description: 'State-of-the-art government chemical analysis facility equipped with stainless steel workstations, precision balances, and standardized testing equipment.',
    src: imgWorkbench,
    badge: 'Facility #01'
  },
  {
    id: 2,
    title: 'Magnetic Stirrer & Solution Preparation Station',
    category: 'Compound Analysis',
    description: 'Precision measurement area for volumetric titration, liquid-liquid extraction, and standardized reagent batch preparation.',
    src: imgBeaker,
    badge: 'Testing Unit'
  },
  {
    id: 3,
    title: 'Standardized Glassware & Inventory Vault',
    category: 'Equipment Storage',
    description: 'Sealed environmental storage for volumetric flasks, graduated cylinders, and calibrated chemical containers.',
    src: imgGlassware,
    badge: 'Vault B-3'
  },
  {
    id: 4,
    title: 'Automated Spectrometry & Quality Control',
    category: 'Instrumentation',
    description: 'High-precision spectrometry machine providing real-time digital composition verification and impurity analysis.',
    src: imgSpectrometer,
    badge: 'Spectral Lab'
  },
  {
    id: 5,
    title: 'Hazardous Chemical Safety Cabinet',
    category: 'Safety & Compliance',
    description: 'Reinforced ventilation cabinets with automated temperature and humidity monitoring for secure chemical containment.',
    src: imgCabinet,
    badge: 'Safety Sector'
  }
];

export const HomePage: React.FC<Props> = () => {
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);

  // Auto-play timer for background image animation
  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setActiveImageIndex((prev) => (prev + 1) % LAB_IMAGES.length);
    }, 4500);
    return () => clearInterval(interval);
  }, [isPlaying]);

  const activeImage = LAB_IMAGES[activeImageIndex];

  const handleNext = () => {
    setActiveImageIndex((prev) => (prev + 1) % LAB_IMAGES.length);
  };

  const handlePrev = () => {
    setActiveImageIndex((prev) => (prev - 1 + LAB_IMAGES.length) % LAB_IMAGES.length);
  };

  return (
    <div className="w-full min-h-[calc(100vh-4rem)] bg-[#F1F8E9] relative flex flex-col justify-between overflow-hidden">
      {/* Side-to-Side Edge-to-Edge Full Screen Hero with Animated Chemical Lab Background Image */}
      <section className="relative w-full min-h-[calc(100vh-14rem)] flex-1 flex flex-col justify-between p-6 sm:p-12 text-white bg-slate-950 overflow-hidden">
        {/* Animated Background Image Carousel */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeImage.id}
            initial={{ opacity: 0, scale: 1.08 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            className="absolute inset-0 w-full h-full"
          >
            <img
              src={activeImage.src}
              alt={activeImage.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            {/* Ambient Overlay for crystal clear front text */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#1B3012]/95 via-[#1B3012]/75 to-[#1B3012]/60"></div>
          </motion.div>
        </AnimatePresence>

        {/* Top Bar: Compliance Badge & Animation Controls */}
        <div className="relative z-10 flex flex-wrap justify-between items-center gap-3 max-w-7xl mx-auto w-full">
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#1B3012]/80 backdrop-blur-md text-[#F1F8E9] border border-[#aed581]/60 text-xs font-bold shadow-md"
          >
            <Award className="w-4 h-4 text-[#aed581]" />
            Official Government Chemical Compliance Standard
          </motion.div>

          <div className="flex items-center gap-3 bg-[#1B3012]/80 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-[#aed581]/60 text-white text-xs font-bold shadow-md">
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className="hover:text-[#aed581] transition-colors p-0.5"
              title={isPlaying ? 'Pause Background Animation' : 'Play Background Animation'}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <span className="text-[#DCEDC8]">
              Sector {activeImageIndex + 1} / {LAB_IMAGES.length}
            </span>
          </div>
        </div>

        {/* Center Front Title: "Chemical Inventory Management System" */}
        <div className="relative z-10 my-auto py-12 text-center space-y-6 max-w-4xl mx-auto px-4">
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-tight text-white drop-shadow-md"
          >
            Chemical Inventory <br />
            <span className="text-[#DCEDC8]">Management System</span>
          </motion.h1>

          <motion.p 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="text-sm sm:text-lg text-[#DCEDC8] font-medium leading-relaxed max-w-3xl mx-auto drop-shadow"
          >
            Centralized government portal for real-time chemical tracking, standardized stock intake and dispatch, automated expiration monitoring, and role-based laboratory requisitions.
          </motion.p>
        </div>

        {/* Bottom Bar: Active Lab Sector Info & Slide Controls */}
        <div className="relative z-10 pt-4 border-t border-white/20 flex flex-col sm:flex-row justify-between items-end sm:items-center gap-4 max-w-7xl mx-auto w-full">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeImage.id}
              initial={{ opacity: 0, x: -15 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 15 }}
              transition={{ duration: 0.3 }}
              className="flex items-center gap-3 text-left"
            >
              <div className="p-2 bg-[#DCEDC8] text-[#1B3012] rounded-xl font-extrabold text-xs shrink-0 shadow">
                {activeImage.badge}
              </div>
              <div>
                <div className="text-xs font-bold text-[#DCEDC8] flex items-center gap-1">
                  <Layers className="w-3 h-3 text-[#aed581]" /> {activeImage.category}
                </div>
                <h3 className="text-sm font-bold text-white leading-tight">
                  {activeImage.title}
                </h3>
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Slide Navigation Controls */}
          <div className="flex items-center gap-3 self-center sm:self-auto">
            <div className="flex items-center gap-1.5 mr-2">
              {LAB_IMAGES.map((img, idx) => (
                <button
                  key={img.id}
                  onClick={() => setActiveImageIndex(idx)}
                  className={`h-2.5 rounded-full transition-all ${
                    idx === activeImageIndex
                      ? 'w-10 bg-[#DCEDC8]'
                      : 'w-2.5 bg-white/40 hover:bg-white/70'
                  }`}
                  title={img.title}
                ></button>
              ))}
            </div>

            <button
              onClick={handlePrev}
              className="p-2.5 rounded-full bg-white/20 hover:bg-white/30 text-white backdrop-blur-md transition-colors border border-white/30"
              title="Previous laboratory image background"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={handleNext}
              className="p-2.5 rounded-full bg-white/20 hover:bg-white/30 text-white backdrop-blur-md transition-colors border border-white/30"
              title="Next laboratory image background"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </section>

      {/* Footer Side of Home Page: 1st Image (Ministry of Agriculture) & 2nd Image (Ethiopian Institute of Agricultural Research) */}
      <footer className="w-full bg-[#DCEDC8] border-t border-[#aed581] py-8 px-4 text-[#1B3012]">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-around gap-8 text-center">
          {/* First Image & Title: Ministry of Agriculture */}
          <div className="flex flex-col items-center space-y-2.5 group">
            <div className="w-20 h-20 p-2 rounded-2xl bg-white shadow-md border border-[#aed581] flex items-center justify-center group-hover:scale-105 transition-transform">
              <img src="/moa-logo.svg" alt="Ministry of Agriculture" className="w-full h-full object-contain" />
            </div>
            <h4 className="text-xs sm:text-sm font-extrabold tracking-wide uppercase text-[#1B3012]">
              Ministry of Agriculture
            </h4>
          </div>

          <div className="hidden sm:block h-16 w-px bg-[#aed581]"></div>

          {/* Second Image & Title: Ethiopian Institute of Agricultural Research */}
          <div className="flex flex-col items-center space-y-2.5 group">
            <div className="w-20 h-20 p-2 rounded-2xl bg-white shadow-md border border-[#aed581] flex items-center justify-center group-hover:scale-105 transition-transform">
              <img src="/eiar-logo.svg" alt="Ethiopian Institute of Agricultural Research" className="w-full h-full object-contain" />
            </div>
            <h4 className="text-xs sm:text-sm font-extrabold tracking-wide uppercase text-[#1B3012]">
              Ethiopian Institute of Agricultural Research
            </h4>
          </div>
        </div>
      </footer>
    </div>
  );
};
