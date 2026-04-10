import ChatWidget from '@/components/ChatWidget'

export default function Home() {
  return (
    <main className="min-h-screen wave-bg flex flex-col items-center justify-center relative overflow-hidden">
      {/* Grid overlay */}
      <div className="absolute inset-0 opacity-5"
        style={{
          backgroundImage: 'linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)',
          backgroundSize: '60px 60px'
        }}
      />

      {/* Hero content */}
      <div className="text-center z-10 px-6 max-w-3xl">
        <div className="inline-flex items-center gap-2 bg-white/5 border border-white/10 rounded-full px-4 py-2 mb-8 text-sm text-ocean-400 font-body">
          <span className="w-2 h-2 rounded-full bg-ocean-400 animate-pulse" />
          AI Sales Assistant — Live Demo
        </div>

        <h1 className="font-display text-5xl md:text-7xl font-bold text-white mb-6 leading-tight">
          Moto Marine
          <span className="block text-transparent bg-clip-text bg-gradient-to-r from-ocean-400 to-coral-400">
            Digital
          </span>
        </h1>

        <p className="text-white/60 text-lg md:text-xl font-body mb-10 leading-relaxed">
          Premium boats &amp; RVs with an AI-powered sales experience. 
          Find your perfect vessel — anytime, anywhere.
        </p>

        <div className="flex flex-wrap gap-4 justify-center text-sm text-white/40">
          <span className="flex items-center gap-2">
            <span className="text-coral-400">🛥️</span> Boats &amp; Pontoons
          </span>
          <span className="flex items-center gap-2">
            <span className="text-coral-400">💰</span> Flexible Financing
          </span>
          <span className="flex items-center gap-2">
            <span className="text-coral-400">🔧</span> Full Service Center
          </span>
          <span className="flex items-center gap-2">
            <span className="text-coral-400">🔄</span> Trade-In Program
          </span>
        </div>
      </div>

      {/* Decorative circles */}
      <div className="absolute bottom-0 left-0 w-96 h-96 rounded-full bg-ocean-500/5 blur-3xl -translate-x-1/2 translate-y-1/2" />
      <div className="absolute top-0 right-0 w-80 h-80 rounded-full bg-coral-500/5 blur-3xl translate-x-1/2 -translate-y-1/2" />

      {/* The chat widget */}
      <ChatWidget />
    </main>
  )
}
