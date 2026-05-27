/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Grid, 
  Terminal, 
  Disc, 
  Zap, 
  Layers, 
  Eye, 
  Flame, 
  Activity,
  Upload, 
  Play, 
  Pause, 
  Volume2, 
  VolumeX, 
  Download, 
  Video, 
  Image as ImageIcon, 
  Sliders, 
  Check, 
  HelpCircle,
  X,
  FileVideo,
  Monitor,
  VideoOff,
  SlidersHorizontal,
  ChevronDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { WebGLPipeline } from './utils/webgl-pipeline';
import { drawDemoPattern } from './utils/procedural';
import { 
  ShaderStates, 
  INITIAL_SHADER_STATES, 
  DitherPattern, 
  CharSet, 
  Palette 
} from './types';

export default function App() {
  // Master Shader Settings
  const [shaderStates, setShaderStates] = useState<ShaderStates>(INITIAL_SHADER_STATES);

  // Active inputs
  const [activeInput, setActiveInput] = useState<'procedural' | 'image' | 'video'>('procedural');
  const [dragActive, setDragActive] = useState(false);
  const [globalDragActive, setGlobalDragActive] = useState(false);
  const [fileMeta, setFileMeta] = useState<{ name: string; size: string; type: string } | null>({
    name: "CYBERTECH_MOCK_STREAM.SYS",
    size: "N/A (PROCEDURAL GENERATOR)",
    type: "PROCDURAL"
  });

  // Source media loaded states
  const [imageLoaded, setImageLoaded] = useState(false);
  const [videoLoaded, setVideoLoaded] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(true);
  const [videoMuted, setVideoMuted] = useState(true);

  // Exporter Controls
  const [exportFormat, setExportFormat] = useState<'webm' | 'mp4'>('webm');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  // Diagnostics
  const [fps, setFps] = useState<number>(60.0);
  const [msPerFrame, setMsPerFrame] = useState<number>(1.2);
  const [sourceResolution, setSourceResolution] = useState<{ w: number; h: number }>({ w: 1920, h: 1080 });

  // Accordion Expand states (track which effect accordion is currently open in the sidebar)
  const [expandedAccordions, setExpandedAccordions] = useState<Record<string, boolean>>({
    bitmap: false,
    ascii: false,
    halftone: false,
    glitch: false,
    rgbShift: false,
    chromatic: false,
    edge: false,
    heat: false,
  });

  // DOM Refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragCounterRef = useRef<number>(0);

  // Local state caches (held in refs to avoid rebuilding the high-frequency animation loop)
  const statesRef = useRef<ShaderStates>(shaderStates);
  const activeInputRef = useRef<'procedural' | 'image' | 'video'>(activeInput);
  const videoPlayingRef = useRef<boolean>(videoPlaying);
  const pipelineRef = useRef<WebGLPipeline | null>(null);
  const recordingRef = useRef<boolean>(false);

  // Video recording arrays
  const chunksRef = useRef<Blob[]>([]);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Keep rendering loop parameters synchronized with fast state changes
  useEffect(() => { statesRef.current = shaderStates; }, [shaderStates]);
  useEffect(() => { activeInputRef.current = activeInput; }, [activeInput]);
  useEffect(() => { videoPlayingRef.current = videoPlaying; }, [videoPlaying]);
  useEffect(() => { recordingRef.current = isRecording; }, [isRecording]);

  // Sidebar accordion expansion helper
  const toggleAccordion = (key: string) => {
    setExpandedAccordions(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  // Synchronize expanded state with shader toggles
  // When an effect is toggled ON, smoothly expand its accordion automatically
  const handleToggleEffect = (key: keyof ShaderStates) => {
    setShaderStates(prev => {
      const updated = {
        ...prev,
        [key]: {
          ...prev[key],
          enabled: !prev[key].enabled
        }
      };
      
      // Auto expand on enable
      if (updated[key].enabled) {
        setExpandedAccordions(acc => ({ ...acc, [key]: true }));
      } else {
        setExpandedAccordions(acc => ({ ...acc, [key]: false }));
      }
      return updated;
    });
  };

  // Value slider modifiers
  const handleUpdateParam = <K extends keyof ShaderStates, P extends keyof ShaderStates[K]['params']>(
    effect: K,
    paramName: P,
    value: ShaderStates[K]['params'][P]
  ) => {
    setShaderStates(prev => ({
      ...prev,
      [effect]: {
        ...prev[effect],
        params: {
          ...prev[effect].params,
          [paramName]: value
        }
      }
    }));
  };

  // Convert bytes size to human format
  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = 2;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  };

  // File loading wrapper
  const loadFile = (file: File) => {
    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');

    if (!isImage && !isVideo) {
      alert('Unsupported file type. Please upload a JPEG, PNG, MP4, or WebM file.');
      return;
    }

    setFileMeta({
      name: file.name.toUpperCase(),
      size: formatBytes(file.size),
      type: file.type.toUpperCase()
    });

    const objectUrl = URL.createObjectURL(file);

    if (isImage) {
      setActiveInput('image');
      setImageLoaded(false);
      setVideoLoaded(false);
      
      if (imageRef.current) {
        imageRef.current.src = objectUrl;
      }
    } else {
      setActiveInput('video');
      setVideoLoaded(false);
      setImageLoaded(false);
      setVideoPlaying(true);
      
      if (videoRef.current) {
        videoRef.current.src = objectUrl;
        videoRef.current.load();
      }
    }
  };

  // Drag and Drop implementation handlers
  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      loadFile(e.dataTransfer.files[0]);
    }
  }, []);

  // Native input selector handler
  const handleFileSelectChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      loadFile(e.target.files[0]);
    }
  };

  // Trigger browser file selector
  const triggerFileSelect = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  // Reset/Revert workspace back to dynamic simulation demo pattern
  const handleRestoreDemo = () => {
    setActiveInput('procedural');
    setFileMeta({
      name: "CYBERTECH_MOCK_STREAM.SYS",
      size: "N/A (PROCEDURAL GENERATOR)",
      type: "PROCEDURAL"
    });
    setSourceResolution({ w: 1920, h: 1080 });
  };

  // Safe reference for loadFile so window events do not use a stale closure
  const loadFileRef = useRef(loadFile);
  useEffect(() => {
    loadFileRef.current = loadFile;
  }, [loadFile]);

  // Master Global Drag & Drop listener across the whole window
  useEffect(() => {
    const handleDragEnterGlobal = (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      dragCounterRef.current++;
      
      // Make sure it contains items to filter out standard layout drags
      if (e.dataTransfer && e.dataTransfer.items && e.dataTransfer.items.length > 0) {
        setGlobalDragActive(true);
      }
    };

    const handleDragLeaveGlobal = (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      dragCounterRef.current--;
      
      if (dragCounterRef.current <= 0) {
        dragCounterRef.current = 0;
        setGlobalDragActive(false);
      }
    };

    const handleDragOverGlobal = (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };

    const handleDropGlobal = (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setGlobalDragActive(false);
      dragCounterRef.current = 0;

      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        loadFileRef.current(e.dataTransfer.files[0]);
      }
    };

    window.addEventListener('dragenter', handleDragEnterGlobal);
    window.addEventListener('dragleave', handleDragLeaveGlobal);
    window.addEventListener('dragover', handleDragOverGlobal);
    window.addEventListener('drop', handleDropGlobal);

    return () => {
      window.removeEventListener('dragenter', handleDragEnterGlobal);
      window.removeEventListener('dragleave', handleDragLeaveGlobal);
      window.removeEventListener('dragover', handleDragOverGlobal);
      window.removeEventListener('drop', handleDropGlobal);
    };
  }, []);

  // True-Size Snapshot Photo Download (.jpg)
  const handleExportImage = () => {
    const pipeline = pipelineRef.current;
    if (!pipeline) return;

    let sourceEl: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | null = null;
    let res = { w: 1920, h: 1080 };

    if (activeInput === 'image' && imageLoaded && imageRef.current) {
      sourceEl = imageRef.current;
      res = { w: imageRef.current.naturalWidth, h: imageRef.current.naturalHeight };
    } else if (activeInput === 'video' && videoLoaded && videoRef.current) {
      sourceEl = videoRef.current;
      res = { w: videoRef.current.videoWidth, h: videoRef.current.videoHeight };
    } else {
      // Use hidden canvas drawing demo
      const demoCanvas = document.createElement('canvas');
      demoCanvas.width = 1920;
      demoCanvas.height = 1080;
      const demoCtx = demoCanvas.getContext('2d')!;
      drawDemoPattern(demoCanvas, demoCtx, performance.now() / 1000);
      sourceEl = demoCanvas;
    }

    if (!sourceEl) return;

    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const dataUrl = pipeline.renderTrueSize(
      sourceEl,
      statesRef.current,
      res.w,
      res.h,
      performance.now() / 1000
    );

    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `shaderlab_snap_${stamp}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Video recording control pipeline
  const handleToggleRecord = () => {
    if (isRecording) {
      // Stop session
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    } else {
      // Begin session
      if (!canvasRef.current) return;
      chunksRef.current = [];
      setIsRecording(true);
      setRecordingSeconds(0);

      // Stream capturing at up to 60fps
      const canvasStream = canvasRef.current.captureStream(60);

      // Determine matching formats supported natively
      let activeMime = 'video/webm;codecs=vp9';
      let ext = 'webm';
      
      if (exportFormat === 'mp4') {
        if (MediaRecorder.isTypeSupported('video/mp4')) {
          activeMime = 'video/mp4';
          ext = 'mp4';
        } else if (MediaRecorder.isTypeSupported('video/webm;codecs=h264')) {
          activeMime = 'video/webm;codecs=h264';
          ext = 'mp4'; // browser can download it as mp4 mapped
        } else {
          activeMime = 'video/webm';
          ext = 'webm';
        }
      } else {
        if (!MediaRecorder.isTypeSupported('video/webm;codecs=vp9')) {
          activeMime = 'video/webm';
        }
      }

      try {
        const options = { mimeType: activeMime, videoBitsPerSecond: 8000000 }; // 8 Mbps
        const recorder = new MediaRecorder(canvasStream, options);
        
        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            chunksRef.current.push(event.data);
          }
        };

        recorder.onstop = () => {
          clearInterval(recordingTimerRef.current!);
          
          const blob = new Blob(chunksRef.current, { type: activeMime });
          const url = URL.createObjectURL(blob);
          const stamp = new Date().toISOString().replace(/[:.]/g, '-');
          
          const link = document.createElement('a');
          link.href = url;
          link.download = `shaderlab_rec_${stamp}.${ext}`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          
          setIsRecording(false);
          setRecordingSeconds(0);
        };

        mediaRecorderRef.current = recorder;
        recorder.start(100); // chunk slices every 100ms

        // Start duration clocks
        recordingTimerRef.current = setInterval(() => {
          setRecordingSeconds(prev => prev + 1);
        }, 1000);

      } catch (err) {
        console.error("Recording initialization failed: ", err);
        alert("Failed to initialize recording format in this browser. Trying WebM fallback.");
        setIsRecording(false);
      }
    }
  };

  // Main Canvas Rendering ticks setup loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Create pipeline
    const pipeline = new WebGLPipeline();
    pipeline.init(canvas);
    pipelineRef.current = pipeline;

    // Offscreen 2D canvas for procedural synthwave pattern
    const procCanvas = document.createElement('canvas');
    procCanvas.width = 1920;
    procCanvas.height = 1080;
    const procCtx = procCanvas.getContext('2d')!;

    let animationId: number;
    let frameTimes: number[] = [];
    let lastRenderTimestamp = performance.now();

    const renderTick = () => {
      const now = performance.now();
      const delta = now - lastRenderTimestamp;
      lastRenderTimestamp = now;

      // Track micro MS/Frame performance benchmarks
      setMsPerFrame(parseFloat(delta.toFixed(1)));

      // 60FPS overlay smoothing calculators
      frameTimes.push(now);
      while (frameTimes.length > 0 && frameTimes[0] <= now - 1000) {
        frameTimes.shift();
      }
      if (frameTimes.length > 1) {
        const computedFps = (frameTimes.length * 1000) / (now - frameTimes[0]);
        setFps(parseFloat(computedFps.toFixed(1)));
      }

      const timeSeconds = now / 1000;

      // Fit preview coordinates inside responsive grid container boundary
      if (containerRef.current) {
        const parentW = containerRef.current.clientWidth;
        const parentH = containerRef.current.clientHeight;

        // Establish relative source dimensions mapping
        let nativeW = 1920;
        let nativeH = 1080;

        if (activeInputRef.current === 'image' && imageRef.current?.complete && imageRef.current.naturalWidth > 0) {
          nativeW = imageRef.current.naturalWidth;
          nativeH = imageRef.current.naturalHeight;
        } else if (activeInputRef.current === 'video' && videoRef.current && videoRef.current.readyState >= 2) {
          nativeW = videoRef.current.videoWidth;
          nativeH = videoRef.current.videoHeight;
        }

        setSourceResolution({ w: nativeW, h: nativeH });

        // If recording video, enforce strict native "True Size" buffers directly!
        if (recordingRef.current) {
          if (canvas.width !== nativeW || canvas.height !== nativeH) {
            canvas.width = nativeW;
            canvas.height = nativeH;
          }
        } else {
          // Responsive layout viewport adjustment fit matching AR
          const aspect = nativeW / nativeH;
          let renderW = parentW;
          let renderH = parentW / aspect;

          if (renderH > parentH) {
            renderH = parentH;
            renderW = parentH * aspect;
          }

          // Limit sizing jitter threshold
          if (Math.abs(canvas.width - renderW) > 1 || Math.abs(canvas.height - renderH) > 1) {
            canvas.width = renderW;
            canvas.height = renderH;
          }
        }
      }

      // Draw the active input texture target
      if (activeInputRef.current === 'procedural') {
        drawDemoPattern(procCanvas, procCtx, timeSeconds);
        pipeline.uploadSource(procCanvas);
      } else if (activeInputRef.current === 'image') {
        if (imageRef.current && imageRef.current.complete) {
          pipeline.uploadSource(imageRef.current);
        }
      } else if (activeInputRef.current === 'video') {
        if (videoRef.current) {
          pipeline.uploadSource(videoRef.current);
        }
      }

      // Draw compiled WebGL post-processing results
      pipeline.render(statesRef.current, canvas.width, canvas.height, timeSeconds);

      // Loop ticks propagation
      animationId = requestAnimationFrame(renderTick);
    };

    renderTick();

    return () => {
      cancelAnimationFrame(animationId);
      pipeline.destroy();
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    };
  }, []);

  return (
    <div id="shaderlab_root" className="flex flex-col h-screen w-screen overflow-hidden bg-[#0a0a0c] text-[#e0e0e0] font-sans selection:bg-blue-500/30 relative tech-radial-grid">
      {/* Offscreen HTML elements for texture uploads references */}
      <img 
        ref={imageRef} 
        src="" 
        alt="ShaderLab Input" 
        onLoad={() => setImageLoaded(true)} 
        className="absolute pointer-events-none opacity-0 w-0 h-0" 
      />
      <video 
        ref={videoRef} 
        playsInline 
        muted={videoMuted} 
        loop 
        autoPlay 
        onLoadedData={() => setVideoLoaded(true)}
        className="absolute pointer-events-none opacity-0 w-0 h-0"
      />

      {/* TOP NAVIGATION / HEADER */}
      <header id="header_pane" className="h-12 border-b border-white/10 bg-[#0d0d10] flex items-center justify-between px-4 shrink-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 bg-blue-500 rounded-sm shadow-[0_0_8px_rgba(59,130,246,0.5)]"></div>
          <h1 className="text-xs font-bold tracking-[0.2em] uppercase text-white/90">ShaderLab <span className="text-white/40 font-normal ml-2">// v1.2.0</span></h1>
        </div>
        <div className="flex gap-6 items-center">
          <div className="text-[10px] font-mono text-white/40 tracking-wider flex gap-4 uppercase">
            <span>Status: <span className="text-green-400">Ready</span></span>
            <span>Input: <span className="text-white/60">{activeInput.toUpperCase()}</span></span>
            <span>Resolution: <span className="text-white/60">{sourceResolution.w}x{sourceResolution.h}</span></span>
          </div>
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main className="flex-1 flex overflow-hidden">
        
        {/* SIDEBAR: CONTROLS */}
        <aside id="sidebar_pane" className="w-[320px] bg-[#0d0d10] border-r border-white/10 flex flex-col overflow-hidden shrink-0">
          
          {/* MEDIA INPUT SECTION */}
          <div className="p-4 border-b border-white/5 shrink-0">
            <div className="flex items-center justify-between mb-3">
              <div className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Media Input</div>
              {activeInput !== 'procedural' && (
                <button 
                  onClick={handleRestoreDemo}
                  className="text-[9px] text-[#3b82f6] hover:text-[#60a5fa] transition-colors uppercase tracking-wider font-mono cursor-pointer"
                >
                  Restore Demo
                </button>
              )}
            </div>

            {/* DRAG AND DROP AREA */}
            <div 
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              onClick={triggerFileSelect}
              className={`h-28 border-2 border-dashed rounded-lg flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer text-center select-none ${
                dragActive 
                  ? 'border-blue-500 bg-blue-500/5' 
                  : 'border-white/10 hover:border-blue-500/40 bg-white/[0.02]'
              }`}
            >
              <input 
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,video/mp4,video/webm"
                className="hidden"
                onChange={handleFileSelectChange}
              />
              <Upload className="w-5 h-5 text-white/20 pointer-events-none" />
              <div className="text-[11px] text-white/50 text-center leading-tight pointer-events-none">
                <p className="font-medium text-white/70">Drag & Drop Media</p>
                <p className="text-[9px] text-white/40 mt-0.5">JPG, PNG, MP4, WEBM</p>
              </div>
            </div>

            {/* FILE STATS OR PLAYBACK (If media loaded) */}
            {fileMeta && (
              <div className="mt-3 p-2 border border-white/10 rounded bg-white/[0.02] space-y-1">
                <div className="flex items-center justify-between text-[10px] font-mono leading-none">
                  <span className="text-white/60 truncate max-w-[180px]" title={fileMeta.name}>
                    {fileMeta.name}
                  </span>
                  <span className="text-blue-400 font-bold px-1.5 py-0.5 rounded bg-blue-500/5 border border-blue-500/10 text-[8px] tracking-wider uppercase">
                    {fileMeta.type.replace("VIDEO/", "").replace("IMAGE/", "")}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[9px] font-mono text-white/40">
                  <span>SIZE: {fileMeta.size}</span>
                  <span>RES: {sourceResolution.w}x{sourceResolution.h}</span>
                </div>
                {/* VIDEO CONTROLS IF ANY */}
                {activeInput === 'video' && videoLoaded && (
                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/5">
                    <div className="flex items-center space-x-1.5">
                      <button 
                        onClick={() => {
                          if (videoRef.current) {
                            if (videoPlaying) videoRef.current.pause();
                            else videoRef.current.play();
                            setVideoPlaying(!videoPlaying);
                          }
                        }}
                        className="p-1 rounded bg-white/5 hover:bg-white/10 border border-white/10 transition-colors text-white/60 hover:text-white cursor-pointer"
                        title="Play/Pause Source Video"
                      >
                        {videoPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      </button>
                      <button 
                        onClick={() => {
                          setVideoMuted(!videoMuted);
                        }}
                        className="p-1 rounded bg-white/5 hover:bg-white/10 border border-white/10 transition-colors text-white/60 hover:text-white cursor-pointer"
                        title="Toggle Source Audio"
                      >
                        {videoMuted ? <VolumeX className="w-3 h-3 text-red-500" /> : <Volume2 className="w-3 h-3 text-emerald-400" />}
                      </button>
                    </div>
                    <span className="font-mono text-[8px] text-white/30 flex items-center gap-1 leading-none">
                      <span className="w-1 h-1 rounded-full bg-emerald-500 animate-pulse"></span> DECODING
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* SHADER EFFECTS ENGINE LIST - Stackable */}
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-2">
            <div className="text-[10px] font-bold text-white/40 uppercase mb-3 tracking-widest">Shader Effects (Stackable)</div>

            {/* 1. BITMAP DITHER */}
            <div className={`rounded overflow-hidden transition-all ${
              shaderStates.bitmap.enabled 
                ? 'bg-white/[0.03] border border-white/10' 
                : 'bg-white/[0.01] border border-white/5 opacity-60'
            }`}>
              <div className="flex items-center justify-between p-3">
                <button 
                  onClick={() => toggleAccordion('bitmap')}
                  className="flex items-center space-x-2 text-left flex-1 text-[11px] font-medium tracking-wide text-white/90 focus:outline-none cursor-pointer"
                >
                  <Grid className={`w-3.5 h-3.5 ${shaderStates.bitmap.enabled ? 'text-blue-500' : 'text-white/30'}`} />
                  <span className="uppercase font-mono">1. BITMAP DITHER</span>
                  <ChevronDown className={`w-3 h-3 text-white/20 transition-transform duration-200 ${expandedAccordions.bitmap ? 'rotate-180' : ''}`} />
                </button>
                <button 
                  type="button" 
                  onClick={() => handleToggleEffect('bitmap')}
                  className="focus:outline-none cursor-pointer"
                >
                  {shaderStates.bitmap.enabled ? (
                    <div className="w-8 h-4 bg-blue-600 rounded-full relative">
                      <div className="absolute right-0.5 top-0.5 w-3 h-3 bg-white rounded-full shadow-[0_0_4px_rgba(59,130,246,0.5)]"></div>
                    </div>
                  ) : (
                    <div className="w-8 h-4 bg-white/10 rounded-full relative">
                      <div className="absolute left-0.5 top-0.5 w-3 h-3 bg-white/40 rounded-full"></div>
                    </div>
                  )}
                </button>
              </div>
              
              <AnimatePresence initial={false}>
                {expandedAccordions.bitmap && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden border-t border-white/5 bg-black/20 p-3 space-y-3"
                  >
                    <div className="space-y-1">
                      <div className="flex justify-between text-[9px] text-white/40 uppercase">
                        <label>Pixel Size</label>
                        <span>{shaderStates.bitmap.params.pixelSize}px</span>
                      </div>
                      <input 
                        type="range" min="1" max="64" step="1"
                        value={shaderStates.bitmap.params.pixelSize}
                        onChange={(e) => handleUpdateParam('bitmap', 'pixelSize', parseInt(e.target.value))}
                        className="w-full accent-blue-500 h-1 bg-white/10 rounded-none appearance-none cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="text-[9px] text-white/40 uppercase">Dither Pattern</div>
                      <select
                        value={shaderStates.bitmap.params.ditherPattern}
                        onChange={(e) => handleUpdateParam('bitmap', 'ditherPattern', e.target.value as DitherPattern)}
                        className="w-full bg-white/5 border border-white/10 rounded font-mono text-[10px] text-white px-2 py-1.5 focus:outline-none"
                      >
                        <option value="Bayer 4x4">Bayer 4x4</option>
                        <option value="Bayer 8x8">Bayer 8x8</option>
                        <option value="Random">Random Noise</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[9px] text-white/40 uppercase">
                        <label>Contrast</label>
                        <span>{shaderStates.bitmap.params.contrast.toFixed(1)}</span>
                      </div>
                      <input 
                        type="range" min="0.5" max="2.0" step="0.1"
                        value={shaderStates.bitmap.params.contrast}
                        onChange={(e) => handleUpdateParam('bitmap', 'contrast', parseFloat(e.target.value))}
                        className="w-full accent-blue-500 h-1 bg-white/10 rounded-none appearance-none cursor-pointer"
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* 2. ASCII ART */}
            <div className={`rounded transition-all overflow-hidden ${
              shaderStates.ascii.enabled 
                ? 'bg-white/[0.03] border border-white/10' 
                : 'bg-white/[0.01] border border-white/5 opacity-60'
            }`}>
              <div className="flex items-center justify-between p-3">
                <button 
                  onClick={() => toggleAccordion('ascii')}
                  className="flex items-center space-x-2 text-left flex-1 text-[11px] font-medium tracking-wide text-white/90 focus:outline-none cursor-pointer"
                >
                  <Terminal className={`w-3.5 h-3.5 ${shaderStates.ascii.enabled ? 'text-blue-500' : 'text-white/30'}`} />
                  <span className="uppercase font-mono">2. ASCII ART ENGINE</span>
                  <ChevronDown className={`w-3 h-3 text-white/20 transition-transform duration-200 ${expandedAccordions.ascii ? 'rotate-180' : ''}`} />
                </button>
                <button 
                  type="button" 
                  onClick={() => handleToggleEffect('ascii')}
                  className="focus:outline-none cursor-pointer"
                >
                  {shaderStates.ascii.enabled ? (
                    <div className="w-8 h-4 bg-blue-600 rounded-full relative">
                      <div className="absolute right-0.5 top-0.5 w-3 h-3 bg-white rounded-full shadow-[0_0_4px_rgba(59,130,246,0.5)]"></div>
                    </div>
                  ) : (
                    <div className="w-8 h-4 bg-white/10 rounded-full relative">
                      <div className="absolute left-0.5 top-0.5 w-3 h-3 bg-white/40 rounded-full"></div>
                    </div>
                  )}
                </button>
              </div>
              
              <AnimatePresence initial={false}>
                {expandedAccordions.ascii && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden border-t border-white/5 bg-black/20 p-3 space-y-3"
                  >
                    <div className="space-y-1">
                      <div className="flex justify-between text-[9px] text-white/40 uppercase">
                        <label>Font Size</label>
                        <span>{shaderStates.ascii.params.fontSize}px</span>
                      </div>
                      <input 
                        type="range" min="6" max="24" step="1"
                        value={shaderStates.ascii.params.fontSize}
                        onChange={(e) => handleUpdateParam('ascii', 'fontSize', parseInt(e.target.value))}
                        className="w-full accent-blue-500 h-1 bg-white/10 rounded-none appearance-none cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="text-[9px] text-white/40 uppercase">Char Set</div>
                      <select
                        value={shaderStates.ascii.params.charSet}
                        onChange={(e) => handleUpdateParam('ascii', 'charSet', e.target.value as CharSet)}
                        className="w-full bg-white/5 border border-white/10 rounded font-mono text-[10px] text-white px-2 py-1.5 focus:outline-none"
                      >
                        <option value="Standard (@#*+.)">Standard (@#*+.)</option>
                        <option value="Binary (01)">Binary (01)</option>
                        <option value="Minimal (X.)">Minimal (X.)</option>
                      </select>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-[9px] font-mono text-white/40 uppercase">
                      <span>Color Mode</span>
                      <button 
                        onClick={() => {
                          const nextMode = shaderStates.ascii.params.colorMode === 'Original Color' ? 'Monochrome' : 'Original Color';
                          handleUpdateParam('ascii', 'colorMode', nextMode);
                        }}
                        className="px-2 py-1 bg-white/5 hover:bg-white/10 border border-white/10 rounded text-white text-[9px] transition-all cursor-pointer font-sans"
                      >
                        {shaderStates.ascii.params.colorMode}
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* 3. HALFTONE MATRIX */}
            <div className={`rounded transition-all overflow-hidden ${
              shaderStates.halftone.enabled 
                ? 'bg-white/[0.03] border border-white/10' 
                : 'bg-white/[0.01] border border-white/5 opacity-60'
            }`}>
              <div className="flex items-center justify-between p-3">
                <button 
                  onClick={() => toggleAccordion('halftone')}
                  className="flex items-center space-x-2 text-left flex-1 text-[11px] font-medium tracking-wide text-white/90 focus:outline-none cursor-pointer"
                >
                  <Disc className={`w-3.5 h-3.5 ${shaderStates.halftone.enabled ? 'text-blue-500' : 'text-white/30'}`} />
                  <span className="uppercase font-mono">3. HALFTONE MATRIX</span>
                  <ChevronDown className={`w-3.5 h-3.5 text-white/20 transition-transform duration-200 ${expandedAccordions.halftone ? 'rotate-180' : ''}`} />
                </button>
                <button 
                  type="button" 
                  onClick={() => handleToggleEffect('halftone')}
                  className="focus:outline-none cursor-pointer"
                >
                  {shaderStates.halftone.enabled ? (
                    <div className="w-8 h-4 bg-blue-600 rounded-full relative">
                      <div className="absolute right-0.5 top-0.5 w-3 h-3 bg-white rounded-full shadow-[0_0_4px_rgba(59,130,246,0.5)]"></div>
                    </div>
                  ) : (
                    <div className="w-8 h-4 bg-white/10 rounded-full relative">
                      <div className="absolute left-0.5 top-0.5 w-3 h-3 bg-white/40 rounded-full"></div>
                    </div>
                  )}
                </button>
              </div>
              
              <AnimatePresence initial={false}>
                {expandedAccordions.halftone && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden border-t border-white/5 bg-black/20 p-3 space-y-3"
                  >
                    <div className="space-y-1">
                      <div className="flex justify-between text-[9px] text-white/40 uppercase">
                        <label>Dot Size</label>
                        <span>{shaderStates.halftone.params.dotSize.toFixed(1)}px</span>
                      </div>
                      <input 
                        type="range" min="1.0" max="20.0" step="0.5"
                        value={shaderStates.halftone.params.dotSize}
                        onChange={(e) => handleUpdateParam('halftone', 'dotSize', parseFloat(e.target.value))}
                        className="w-full accent-blue-500 h-1 bg-white/10 rounded-none appearance-none cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[9px] text-white/40 uppercase">
                        <label>Angle</label>
                        <span>{shaderStates.halftone.params.angle}°</span>
                      </div>
                      <input 
                        type="range" min="0" max="360" step="1"
                        value={shaderStates.halftone.params.angle}
                        onChange={(e) => handleUpdateParam('halftone', 'angle', parseInt(e.target.value))}
                        className="w-full accent-blue-500 h-1 bg-white/10 rounded-none appearance-none cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[9px] text-white/40 uppercase">
                        <label>Smoothing</label>
                        <span>{shaderStates.halftone.params.smoothing.toFixed(2)}</span>
                      </div>
                      <input 
                        type="range" min="0.0" max="1.0" step="0.05"
                        value={shaderStates.halftone.params.smoothing}
                        onChange={(e) => handleUpdateParam('halftone', 'smoothing', parseFloat(e.target.value))}
                        className="w-full accent-blue-500 h-1 bg-white/10 rounded-none appearance-none cursor-pointer"
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* 4. GLITCH */}
            <div className={`rounded transition-all overflow-hidden ${
              shaderStates.glitch.enabled 
                ? 'bg-white/[0.03] border border-white/10' 
                : 'bg-white/[0.01] border border-white/5 opacity-60'
            }`}>
              <div className="flex items-center justify-between p-3">
                <button 
                  onClick={() => toggleAccordion('glitch')}
                  className="flex items-center space-x-2 text-left flex-1 text-[11px] font-medium tracking-wide text-white/90 focus:outline-none cursor-pointer"
                >
                  <Zap className={`w-3.5 h-3.5 ${shaderStates.glitch.enabled ? 'text-blue-500' : 'text-white/30'}`} />
                  <span className="uppercase font-mono">4. GLITCH CYCLES</span>
                  <ChevronDown className={`w-3.5 h-3.5 text-white/20 transition-transform duration-200 ${expandedAccordions.glitch ? 'rotate-180' : ''}`} />
                </button>
                <button 
                  type="button" 
                  onClick={() => handleToggleEffect('glitch')}
                  className="focus:outline-none cursor-pointer"
                >
                  {shaderStates.glitch.enabled ? (
                    <div className="w-8 h-4 bg-blue-600 rounded-full relative">
                      <div className="absolute right-0.5 top-0.5 w-3 h-3 bg-white rounded-full shadow-[0_0_4px_rgba(59,130,246,0.5)]"></div>
                    </div>
                  ) : (
                    <div className="w-8 h-4 bg-white/10 rounded-full relative">
                      <div className="absolute left-0.5 top-0.5 w-3 h-3 bg-white/40 rounded-full"></div>
                    </div>
                  )}
                </button>
              </div>
              
              <AnimatePresence initial={false}>
                {expandedAccordions.glitch && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden border-t border-white/5 bg-black/20 p-3 space-y-3"
                  >
                    <div className="space-y-1">
                      <div className="flex justify-between text-[9px] text-white/40 uppercase">
                        <label>Frequency</label>
                        <span>{shaderStates.glitch.params.glitchFrequency.toFixed(2)}</span>
                      </div>
                      <input 
                        type="range" min="0.0" max="1.0" step="0.05"
                        value={shaderStates.glitch.params.glitchFrequency}
                        onChange={(e) => handleUpdateParam('glitch', 'glitchFrequency', parseFloat(e.target.value))}
                        className="w-full accent-blue-500 h-1 bg-white/10 rounded-none appearance-none cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[9px] text-white/40 uppercase">
                        <label>Scanline Intensity</label>
                        <span>{shaderStates.glitch.params.scanlineIntensity.toFixed(2)}</span>
                      </div>
                      <input 
                        type="range" min="0.0" max="1.0" step="0.05"
                        value={shaderStates.glitch.params.scanlineIntensity}
                        onChange={(e) => handleUpdateParam('glitch', 'scanlineIntensity', parseFloat(e.target.value))}
                        className="w-full accent-blue-500 h-1 bg-white/10 rounded-none appearance-none cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[9px] text-white/40 uppercase">
                        <label>Dispersion</label>
                        <span>{shaderStates.glitch.params.dispersion.toFixed(2)}</span>
                      </div>
                      <input 
                        type="range" min="0.0" max="0.5" step="0.01"
                        value={shaderStates.glitch.params.dispersion}
                        onChange={(e) => handleUpdateParam('glitch', 'dispersion', parseFloat(e.target.value))}
                        className="w-full accent-blue-500 h-1 bg-white/10 rounded-none appearance-none cursor-pointer"
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* 5. RGB SHIFT */}
            <div className={`rounded transition-all overflow-hidden ${
              shaderStates.rgbShift.enabled 
                ? 'bg-white/[0.03] border border-white/10' 
                : 'bg-white/[0.01] border border-white/5 opacity-60'
            }`}>
              <div className="flex items-center justify-between p-3">
                <button 
                  onClick={() => toggleAccordion('rgbShift')}
                  className="flex items-center space-x-2 text-left flex-1 text-[11px] font-medium tracking-wide text-white/90 focus:outline-none cursor-pointer"
                >
                  <Layers className={`w-3.5 h-3.5 ${shaderStates.rgbShift.enabled ? 'text-blue-500' : 'text-white/30'}`} />
                  <span className="uppercase font-mono">5. RGB SHIFT</span>
                  <ChevronDown className={`w-3 h-3 text-white/20 transition-transform duration-200 ${expandedAccordions.rgbShift ? 'rotate-180' : ''}`} />
                </button>
                <button 
                  type="button" 
                  onClick={() => handleToggleEffect('rgbShift')}
                  className="focus:outline-none cursor-pointer"
                >
                  {shaderStates.rgbShift.enabled ? (
                    <div className="w-8 h-4 bg-blue-600 rounded-full relative">
                      <div className="absolute right-0.5 top-0.5 w-3 h-3 bg-white rounded-full shadow-[0_0_4px_rgba(59,130,246,0.5)]"></div>
                    </div>
                  ) : (
                    <div className="w-8 h-4 bg-white/10 rounded-full relative">
                      <div className="absolute left-0.5 top-0.5 w-3 h-3 bg-white/40 rounded-full"></div>
                    </div>
                  )}
                </button>
              </div>
              
              <AnimatePresence initial={false}>
                {expandedAccordions.rgbShift && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden border-t border-white/5 bg-black/20 p-3 space-y-3"
                  >
                    <div className="space-y-1">
                      <div className="flex justify-between text-[9px] text-white/40 uppercase">
                        <label>Amount</label>
                        <span>{shaderStates.rgbShift.params.shiftAmount.toFixed(3)}</span>
                      </div>
                      <input 
                        type="range" min="0.0" max="0.1" step="0.001"
                        value={shaderStates.rgbShift.params.shiftAmount}
                        onChange={(e) => handleUpdateParam('rgbShift', 'shiftAmount', parseFloat(e.target.value))}
                        className="w-full accent-blue-500 h-1 bg-white/10 rounded-none appearance-none cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[9px] text-white/40 uppercase">
                        <label>Angle</label>
                        <span>{shaderStates.rgbShift.params.shiftAngle}°</span>
                      </div>
                      <input 
                        type="range" min="0" max="360" step="1"
                        value={shaderStates.rgbShift.params.shiftAngle}
                        onChange={(e) => handleUpdateParam('rgbShift', 'shiftAngle', parseInt(e.target.value))}
                        className="w-full accent-blue-500 h-1 bg-white/10 rounded-none appearance-none cursor-pointer"
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* 6. CHROMATIC ABERRATION */}
            <div className={`rounded transition-all overflow-hidden ${
              shaderStates.chromatic.enabled 
                ? 'bg-white/[0.03] border border-white/10' 
                : 'bg-white/[0.01] border border-white/5 opacity-60'
            }`}>
              <div className="flex items-center justify-between p-3">
                <button 
                  onClick={() => toggleAccordion('chromatic')}
                  className="flex items-center space-x-2 text-left flex-1 text-[11px] font-medium tracking-wide text-white/90 focus:outline-none cursor-pointer"
                >
                  <Eye className={`w-3.5 h-3.5 ${shaderStates.chromatic.enabled ? 'text-blue-500' : 'text-white/30'}`} />
                  <span className="uppercase font-mono">6. CHROMATIC ABERRATION</span>
                  <ChevronDown className={`w-3 h-3 text-white/20 transition-transform duration-200 ${expandedAccordions.chromatic ? 'rotate-180' : ''}`} />
                </button>
                <button 
                  type="button" 
                  onClick={() => handleToggleEffect('chromatic')}
                  className="focus:outline-none cursor-pointer"
                >
                  {shaderStates.chromatic.enabled ? (
                    <div className="w-8 h-4 bg-blue-600 rounded-full relative">
                      <div className="absolute right-0.5 top-0.5 w-3 h-3 bg-white rounded-full shadow-[0_0_4px_rgba(59,130,246,0.5)]"></div>
                    </div>
                  ) : (
                    <div className="w-8 h-4 bg-white/10 rounded-full relative">
                      <div className="absolute left-0.5 top-0.5 w-3 h-3 bg-white/40 rounded-full"></div>
                    </div>
                  )}
                </button>
              </div>
              
              <AnimatePresence initial={false}>
                {expandedAccordions.chromatic && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden border-t border-white/5 bg-black/20 p-3 space-y-3"
                  >
                    <div className="space-y-1">
                      <div className="flex justify-between text-[9px] text-white/40 uppercase">
                        <label>Falloff</label>
                        <span>{shaderStates.chromatic.params.falloff.toFixed(1)}</span>
                      </div>
                      <input 
                        type="range" min="0.0" max="2.0" step="0.1"
                        value={shaderStates.chromatic.params.falloff}
                        onChange={(e) => handleUpdateParam('chromatic', 'falloff', parseFloat(e.target.value))}
                        className="w-full accent-blue-500 h-1 bg-white/10 rounded-none appearance-none cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[9px] text-white/40 uppercase">
                        <label>Blur Amount</label>
                        <span>{shaderStates.chromatic.params.blurAmount.toFixed(2)}</span>
                      </div>
                      <input 
                        type="range" min="0.0" max="1.0" step="0.05"
                        value={shaderStates.chromatic.params.blurAmount}
                        onChange={(e) => handleUpdateParam('chromatic', 'blurAmount', parseFloat(e.target.value))}
                        className="w-full accent-blue-500 h-1 bg-white/10 rounded-none appearance-none cursor-pointer"
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* 7. SOBEL EDGE DETECT */}
            <div className={`rounded transition-all overflow-hidden ${
              shaderStates.edge.enabled 
                ? 'bg-white/[0.03] border border-white/10' 
                : 'bg-white/[0.01] border border-white/5 opacity-60'
            }`}>
              <div className="flex items-center justify-between p-3">
                <button 
                  onClick={() => toggleAccordion('edge')}
                  className="flex items-center space-x-2 text-left flex-1 text-[11px] font-medium tracking-wide text-white/90 focus:outline-none cursor-pointer"
                >
                  <SlidersHorizontal className={`w-3.5 h-3.5 ${shaderStates.edge.enabled ? 'text-blue-500' : 'text-white/30'}`} />
                  <span className="uppercase font-mono">7. SOBEL EDGE</span>
                  <ChevronDown className={`w-3 h-3 text-white/20 transition-transform duration-200 ${expandedAccordions.edge ? 'rotate-180' : ''}`} />
                </button>
                <button 
                  type="button" 
                  onClick={() => handleToggleEffect('edge')}
                  className="focus:outline-none cursor-pointer"
                >
                  {shaderStates.edge.enabled ? (
                    <div className="w-8 h-4 bg-blue-600 rounded-full relative">
                      <div className="absolute right-0.5 top-0.5 w-3 h-3 bg-white rounded-full shadow-[0_0_4px_rgba(59,130,246,0.5)]"></div>
                    </div>
                  ) : (
                    <div className="w-8 h-4 bg-white/10 rounded-full relative">
                      <div className="absolute left-0.5 top-0.5 w-3 h-3 bg-white/40 rounded-full"></div>
                    </div>
                  )}
                </button>
              </div>
              
              <AnimatePresence initial={false}>
                {expandedAccordions.edge && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden border-t border-white/5 bg-black/20 p-3 space-y-3"
                  >
                    <div className="space-y-1">
                      <div className="flex justify-between text-[9px] text-white/40 uppercase">
                        <label>Threshold</label>
                        <span>{shaderStates.edge.params.threshold.toFixed(2)}</span>
                      </div>
                      <input 
                        type="range" min="0.05" max="1.0" step="0.01"
                        value={shaderStates.edge.params.threshold}
                        onChange={(e) => handleUpdateParam('edge', 'threshold', parseFloat(e.target.value))}
                        className="w-full accent-blue-500 h-1 bg-white/10 rounded-none appearance-none cursor-pointer"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-1 text-[9px] font-mono text-white/40 uppercase">
                      <div className="space-y-1">
                        <label className="block">Edge Color</label>
                        <div className="flex items-center space-x-2">
                          <input 
                            type="color" 
                            value={shaderStates.edge.params.edgeColor}
                            onChange={(e) => handleUpdateParam('edge', 'edgeColor', e.target.value)}
                            className="w-6 h-6 rounded border border-white/10 bg-transparent cursor-pointer p-0 block"
                          />
                          <span className="text-[10px] text-white lowercase font-mono">{shaderStates.edge.params.edgeColor}</span>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block">BG Color</label>
                        <div className="flex items-center space-x-2">
                          <input 
                            type="color" 
                            value={shaderStates.edge.params.backgroundColor}
                            onChange={(e) => handleUpdateParam('edge', 'backgroundColor', e.target.value)}
                            className="w-6 h-6 rounded border border-white/10 bg-transparent cursor-pointer p-0 block"
                          />
                          <span className="text-[10px] text-white lowercase font-mono">{shaderStates.edge.params.backgroundColor}</span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* 8. HEAT VISION */}
            <div className={`rounded transition-all overflow-hidden ${
              shaderStates.heat.enabled 
                ? 'bg-amber-500/[0.03] border border-amber-500/20' 
                : 'bg-white/[0.01] border border-white/5 opacity-60'
            }`}>
              <div className="flex items-center justify-between p-3">
                <button 
                  onClick={() => toggleAccordion('heat')}
                  className="flex items-center space-x-2 text-left flex-1 text-[11px] font-medium tracking-wide text-white/90 focus:outline-none cursor-pointer"
                >
                  <Flame className={`w-3.5 h-3.5 ${shaderStates.heat.enabled ? 'text-amber-500' : 'text-white/30'}`} />
                  <span className="uppercase font-mono">8. HEAT THERMAL</span>
                  <ChevronDown className={`w-3 h-3 text-white/20 transition-transform duration-200 ${expandedAccordions.heat ? 'rotate-180' : ''}`} />
                </button>
                <button 
                  type="button" 
                  onClick={() => handleToggleEffect('heat')}
                  className="focus:outline-none cursor-pointer"
                >
                  {shaderStates.heat.enabled ? (
                    <div className="w-8 h-4 bg-amber-600 rounded-full relative">
                      <div className="absolute right-0.5 top-0.5 w-3 h-3 bg-white rounded-full shadow-[0_0_4px_rgba(245,158,11,0.5)]"></div>
                    </div>
                  ) : (
                    <div className="w-8 h-4 bg-white/10 rounded-full relative">
                      <div className="absolute left-0.5 top-0.5 w-3 h-3 bg-white/40 rounded-full"></div>
                    </div>
                  )}
                </button>
              </div>
              
              <AnimatePresence initial={false}>
                {expandedAccordions.heat && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden border-t border-amber-500/10 bg-black/35 p-3 space-y-3"
                  >
                    <div className="space-y-1">
                      <div className="text-[9px] text-amber-500/60 uppercase">Thermal Palette</div>
                      <select
                        value={shaderStates.heat.params.palette}
                        onChange={(e) => handleUpdateParam('heat', 'palette', e.target.value as Palette)}
                        className="w-full bg-white/5 border border-amber-500/10 rounded font-mono text-[10px] text-amber-100 px-2 py-1.5 focus:outline-none"
                      >
                        <option value="Classic Thermal">Classic Thermal</option>
                        <option value="Ironbow">Ironbow</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[9px] text-amber-500/60 uppercase">
                        <label>Thermal Boost</label>
                        <span>{shaderStates.heat.params.thermalBoost.toFixed(1)}x</span>
                      </div>
                      <input 
                        type="range" min="0.5" max="2.5" step="0.1"
                        value={shaderStates.heat.params.thermalBoost}
                        onChange={(e) => handleUpdateParam('heat', 'thermalBoost', parseFloat(e.target.value))}
                        className="w-full accent-amber-500 h-1 bg-white/10 rounded-none appearance-none cursor-pointer"
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* EXPORT OPTIONS BOX */}
          <div id="export_pane" className="p-4 border-t border-white/10 bg-[#0d0d10] space-y-3 shrink-0">
            <div className="text-[10px] font-semibold text-white/40 uppercase tracking-widest flex items-center gap-1.5 leading-none">
              <Download className="w-3.5 h-3.5 text-blue-500" /> Export Media
            </div>
            
            <div className="grid grid-cols-2 gap-2 text-[10px] font-mono">
              {/* IMAGE SNAPS */}
              <div className="space-y-2 p-2 bg-white/[0.02] border border-white/5 rounded flex flex-col justify-between">
                <div>
                  <span className="text-white/80 block font-bold uppercase tracking-wider mb-1 flex items-center gap-1">
                    <ImageIcon className="w-3 h-3 text-white/30" /> SNAPSHOT
                  </span>
                  <span className="text-[9px] text-white/40 font-sans leading-tight">Export high-res JPG of active frame.</span>
                </div>
                <button 
                  onClick={handleExportImage}
                  className="w-full py-1.5 px-2 rounded bg-white/10 hover:bg-white/20 border border-white/10 hover:border-white/20 text-white text-[10px] font-bold tracking-wide flex items-center justify-center gap-1 cursor-pointer transition-all active:scale-95 uppercase font-sans"
                >
                  Save Image
                </button>
              </div>

              {/* VIDEO FLICKS */}
              <div className="space-y-2 p-2 bg-white/[0.02] border border-white/5 rounded flex flex-col justify-between">
                <div>
                  <span className="text-white/80 block font-bold uppercase tracking-wider mb-1 flex items-center gap-1">
                    <Video className="w-3 h-3 text-white/30" /> RECORDING
                  </span>
                  <select 
                    value={exportFormat}
                    onChange={(e) => setExportFormat(e.target.value as 'webm' | 'mp4')}
                    className="w-full bg-[#131317] border border-white/10 text-[9px] text-white/70 py-1 px-1 rounded font-mono leading-none focus:outline-none mb-2"
                  >
                    <option value="webm">Format: .WEBM</option>
                    <option value="mp4">Format: .MP4</option>
                  </select>
                </div>
                <button 
                  onClick={handleToggleRecord}
                  className={`w-full py-1.5 px-2 rounded text-[10px] font-bold tracking-wide flex items-center justify-center gap-1 cursor-pointer transition-all active:scale-95 uppercase font-sans ${
                    isRecording 
                      ? 'bg-rose-950/60 border border-rose-500 text-rose-300 hover:bg-rose-900/60 animate-pulse' 
                      : 'bg-white/10 border border-white/10 hover:bg-white/20 text-white'
                  }`}
                >
                  {isRecording ? (
                    <>
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping"></span>
                      Stop Rec
                    </>
                  ) : (
                    <>
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                      Rec Clip
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

        </aside>

        {/* MAIN VIEWER AREA CONTAINER */}
        <main id="preview_pane" className="flex-1 bg-[#060608] border-l border-zinc-950 flex flex-col relative h-full overflow-hidden">
          
          {/* TECHNICAL GRID LAYER GRAPHIC */}
          <div className="absolute inset-0 tech-grid pointer-events-none opacity-40 z-0"></div>

          {/* DYNAMIC SHADER LAB LIVE VIEWPORT CARD */}
          <div className="flex-1 flex items-center justify-center p-6 relative z-10 w-full h-full overflow-hidden">
            
            <div 
              ref={containerRef} 
              className="relative rounded-lg overflow-hidden border border-zinc-900 shadow-2xl shadow-black/80 max-w-full max-h-full aspect-video flex items-center justify-center bg-black/40"
            >
              <canvas 
                ref={canvasRef} 
                className="block shadow-xl max-w-full max-h-full transition-transform duration-100"
              />

              {/* TIMESTAMPS READOUT overlay on view border */}
              <div className="absolute top-4 left-4 bg-black/70 backdrop-blur border border-zinc-850 rounded px-2.5 py-1 select-none pointer-events-none font-mono text-[10px] text-zinc-400 flex items-center gap-1.5 leading-none transition-all">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00f5ff] animate-pulse"></span>
                <span>INPUT PROFILER: </span>
                <span className="text-white font-bold">{sourceResolution.w}x{sourceResolution.h}</span>
              </div>

              {/* RECORDING PULSE TIMER DISPLAY */}
              <AnimatePresence>
                {isRecording && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    style={{ referrerPolicy: "no-referrer" }}
                    className="absolute top-4 right-4 bg-rose-950/80 backdrop-blur border border-rose-500 rounded px-3 py-1 select-none pointer-events-none font-mono text-[10px] text-rose-300 flex items-center gap-2 leading-none"
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping"></span>
                    <span className="font-bold">● REC</span>
                    <span>
                      {String(Math.floor(recordingSeconds / 60)).padStart(2, '0')}:
                      {String(recordingSeconds % 60).padStart(2, '0')}s
                    </span>
                    <span className="text-rose-400 font-bold text-[9px] border border-rose-500 px-1 rounded animate-pulse bg-rose-500/10">TRUE_SIZE_1080P</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* FLOATING DIAGNOSTICS STATS RIGHT BOTTOM */}
              <div className="absolute bottom-4 right-4 bg-black/75 backdrop-blur border border-zinc-850 rounded px-3 py-2 pointer-events-none select-none font-mono text-[10px] text-zinc-500 leading-relaxed text-right flex flex-col justify-end space-y-0.5">
                <div>
                  <span className="text-zinc-600">RENDER_LATENCY: </span>
                  <span className="text-amber-500 font-semibold">{msPerFrame} ms</span>
                </div>
                <div>
                  <span className="text-zinc-650">DRAW_REELS: </span>
                  <span className="text-[#00f5ff] font-bold">{fps.toFixed(1)} fps</span>
                </div>
                <div className="text-[8px] text-zinc-600 border-t border-zinc-900 mt-1 pt-1 flex items-center justify-end gap-1 font-bold">
                  WebGL // CHAIN_SAMPLER_BUF
                </div>
              </div>

            </div>

          </div>

          {/* LOWER STATUS AND DIAGNOSTICS RAILS */}
          <footer className="h-9 px-6 border-t border-zinc-950 bg-[#09090c] shrink-0 flex items-center justify-between font-mono text-[10px] text-zinc-600 select-none relative z-10">
            <div className="flex items-center space-x-4">
              <span className="text-zinc-500">WebGL Core active pipeline: </span>
              <span className="text-zinc-400 flex items-center gap-1">
                {Object.keys(shaderStates).filter(k => shaderStates[k as keyof ShaderStates].enabled).map(k => k.toUpperCase()).join(' → ') || 'NONE__SIDES_COPY'}
              </span>
            </div>
            <div className="hidden sm:flex items-center space-x-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="text-zinc-500 uppercase">AISTUDIO NODE RUNNING_ON_PORT 3000 // READY</span>
            </div>
          </footer>

        </main>

      </main>

      {/* Global Drag and Drop Overlay */}
      <AnimatePresence>
        {globalDragActive && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 bg-[#0a0a0c]/85 backdrop-blur-md flex flex-col items-center justify-center p-8 pointer-events-none select-none border-4 border-dashed border-blue-500/40 m-4 rounded-xl"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              transition={{ type: "spring", stiffness: 350, damping: 28 }}
              className="flex flex-col items-center text-center max-w-sm space-y-4"
            >
              <div className="w-16 h-16 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shadow-[0_0_30px_rgba(59,130,246,0.15)]">
                <Upload className="w-8 h-8 text-blue-500 animate-bounce" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white tracking-[0.2em] uppercase">Load Shader Source</h2>
                <p className="text-zinc-400 text-[11px] mt-1.5 leading-relaxed font-sans">
                  Drop your file anywhere on the screen to load it instantly as the active ShaderLab post-processing target.
                </p>
                <div className="mt-4">
                  <span className="text-blue-400 font-mono text-[9px] uppercase tracking-widest bg-blue-500/10 border border-blue-500/20 px-2 py-1 rounded">
                    JPEG • PNG • MP4 • WEBM
                  </span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
