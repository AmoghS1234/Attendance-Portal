import { Link } from 'react-router-dom'
import { LogIn, Activity, Users, Settings } from 'lucide-react'

function Home() {

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 font-sans selection:bg-indigo-500/30">
      {/* Navbar */}
      <nav className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-md fixed top-0 w-full z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center">
                <Activity className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
                ApplianceCloud
              </span>
            </div>
            <div className="flex items-center gap-4">
              <button className="text-sm font-medium text-slate-300 hover:text-white transition-colors">Documentation</button>
              <Link to="/login" className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 px-4 py-2 rounded-lg text-sm font-medium transition-all">
                <LogIn className="w-4 h-4" />
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="pt-32 pb-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto space-y-8">
          <h1 className="text-5xl sm:text-6xl font-extrabold tracking-tight leading-[1.1]">
            Manage your hardware appliance from the{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-cyan-400">
              Cloud.
            </span>
          </h1>
          <p className="text-lg text-slate-400 leading-relaxed max-w-2xl mx-auto">
            The central command center for your RFID-enabled Attendance Appliance. View live statistics, manage MAC address registries, and assign RFID tags to teachers seamlessly.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Link
              to="/dashboard"
              className="px-8 py-3.5 rounded-full bg-indigo-500 hover:bg-indigo-600 text-white font-semibold shadow-[0_0_40px_-10px_rgba(99,102,241,0.5)] transition-all hover:scale-105 active:scale-95"
            >
              Open Dashboard
            </Link>
            <Link
              to="/login"
              className="px-8 py-3.5 rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-semibold transition-all"
            >
              Sign In
            </Link>
          </div>
        </div>

        {/* Features Grid */}
        <div className="grid md:grid-cols-3 gap-6 mt-24">
          {[
            { icon: Users, title: 'Student Roster', desc: 'Manage USNs, Names, and their strictly bound MAC addresses.' },
            { icon: Activity, title: 'Live Sync', desc: 'Watch attendance records stream in automatically after every class.' },
            { icon: Settings, title: 'RFID Mapping', desc: 'Assign physical RFID tags to teachers and subjects instantly.' },
          ].map((feat, i) => (
            <div key={i} className="p-6 rounded-2xl bg-slate-800/50 border border-slate-800 hover:border-slate-700 transition-colors group">
              <div className="w-12 h-12 rounded-xl bg-slate-800 flex items-center justify-center mb-6 group-hover:bg-indigo-500/20 group-hover:text-indigo-400 transition-colors">
                <feat.icon className="w-6 h-6 text-slate-400 group-hover:text-indigo-400" />
              </div>
              <h3 className="text-xl font-bold mb-2 text-slate-200">{feat.title}</h3>
              <p className="text-slate-400 leading-relaxed">{feat.desc}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}

export default Home
