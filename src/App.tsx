/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Bolt, 
  Search, 
  Plus, 
  Wrench, 
  Pencil, 
  Save, 
  Download, 
  Trash2, 
  Eye, 
  Phone, 
  Mail, 
  MapPin, 
  Moon, 
  Sun, 
  User,
  ChevronRight,
  ChevronLeft,
  X,
  CheckCircle2,
  Loader2,
  Calendar,
  History as HistoryIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  db, 
  auth, 
  googleProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged, 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  where, 
  orderBy, 
  doc, 
  deleteDoc 
} from './firebase';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

// --- Error Boundary ---
class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean; errorInfo: string }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorInfo: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, errorInfo: error.message };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-black flex items-center justify-center p-6 text-center">
          <div className="glass-card p-8 border-red-500/50 max-w-md">
            <X className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-white mb-2">SYSTEM ERROR</h2>
            <p className="text-gray-400 text-sm mb-4">{this.state.errorInfo}</p>
            <button onClick={() => window.location.reload()} className="btn-neon-blue">REBOOT SYSTEM</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// --- Types ---
interface WindingSpecs {
  coils: string;
  pitch: string;
  turns: string;
  connection: string;
  gauge: string;
  weight?: string;
}

interface MotorRecord {
  id: string;
  customerName: string;
  motorName: string;
  hp: string;
  amp: string;
  rpm: string;
  problem: string;
  date: string;
  type: 'single' | 'three';
  standing: WindingSpecs;
  running: WindingSpecs;
  coreSize: string;
  circleSize: string;
  uid: string;
  createdAt: any;
}

// --- Mock Data ---
const MOCK_RECORDS: MotorRecord[] = [
  { 
    id: '1', 
    customerName: 'Ahmed Ali', 
    motorName: '3 HP Motor', 
    hp: '3', 
    amp: '8', 
    rpm: '1420', 
    problem: 'Bearing Noise & Winding Heat', 
    date: '12/08/2023', 
    type: 'three',
    uid: 'mock-uid',
    createdAt: new Date().toISOString(),
    standing: { coils: '24', pitch: '1-8, 1-10', turns: '45', connection: 'Star', gauge: '21 SWG', weight: '1.2kg' },
    running: { coils: '24', pitch: '1-8, 1-10', turns: '45', connection: 'Delta', gauge: '21 SWG' },
    coreSize: '4.5 inch',
    circleSize: '6.2 inch'
  },
  { 
    id: '2', 
    customerName: 'Sara Khan', 
    motorName: 'Single Phase Pump', 
    hp: '1.5', 
    amp: '5', 
    rpm: '2800', 
    problem: 'Capacitor Fault', 
    date: '10/15/2023', 
    type: 'single',
    uid: 'mock-uid',
    createdAt: new Date().toISOString(),
    standing: { coils: '4', pitch: '1-6, 1-8', turns: '60', connection: 'Series', gauge: '23 SWG', weight: '0.8kg' },
    running: { coils: '4', pitch: '1-10, 1-12', turns: '85', connection: 'Parallel', gauge: '22 SWG' },
    coreSize: '3.2 inch',
    circleSize: '5.0 inch'
  },
];

const MOTOR_IMAGES = [
  'https://picsum.photos/seed/motor1/400/300',
  'https://picsum.photos/seed/motor2/400/300',
  'https://picsum.photos/seed/motor3/400/300',
  'https://picsum.photos/seed/motor4/400/300',
  'https://picsum.photos/seed/motor5/400/300',
  'https://picsum.photos/seed/motor6/400/300',
  'https://picsum.photos/seed/motor7/400/300',
  'https://picsum.photos/seed/motor8/400/300',
  'https://picsum.photos/seed/motor9/400/300',
  'https://picsum.photos/seed/motor10/400/300',
  'https://picsum.photos/seed/motor11/400/300',
  'https://picsum.photos/seed/motor12/400/300',
  'https://picsum.photos/seed/motor13/400/300',
  'https://picsum.photos/seed/motor14/400/300',
  'https://picsum.photos/seed/motor15/400/300',
];

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}

function MainApp() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [records, setRecords] = useState<MotorRecord[]>([]);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [activeTab, setActiveTab] = useState<'single' | 'three'>('single');
  const [showToast, setShowToast] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<MotorRecord | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    customerName: '',
    motorName: '',
    hp: '',
    amp: '',
    rpm: '',
    problem: '',
    date: new Date().toISOString().split('T')[0],
    standing: { coils: '', pitch: '', weight: '', turns: '', connection: '', gauge: '' },
    running: { coils: '', pitch: '', turns: '', connection: '', gauge: '', coreSize: '', circleSize: '' }
  });

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });

    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handleScroll);
    
    return () => {
      unsubscribeAuth();
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setRecords([]);
      return;
    }

    const q = query(
      collection(db, 'motors'),
      where('uid', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const motorData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as MotorRecord[];
      setRecords(motorData);
    }, (error) => {
      console.error("Firestore Error:", error);
    });

    return () => unsubscribe();
  }, [user]);

  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);

  const handleDownload = (record: MotorRecord) => {
    setDownloading(true);
    setDownloadProgress(20);
    
    try {
      const doc = new jsPDF();
      setDownloadProgress(40);
      
      // Header
      doc.setFillColor(10, 14, 23);
      doc.rect(0, 0, 210, 40, 'F');
      doc.setTextColor(0, 207, 255);
      doc.setFontSize(22);
      doc.text('ARIF HUSSAIN ELECTRIC SERVICE', 105, 20, { align: 'center' });
      doc.setFontSize(10);
      doc.setTextColor(255, 255, 255);
      doc.text('Motor Winding & Technical Specification Report', 105, 30, { align: 'center' });
      
      setDownloadProgress(60);
      
      // Basic Info
      autoTable(doc, {
        startY: 50,
        head: [['Field', 'Value']],
        body: [
          ['Customer Name', record.customerName],
          ['Motor Name', record.motorName],
          ['HP Rating', `${record.hp} HP`],
          ['Ampere', `${record.amp} A`],
          ['RPM', record.rpm],
          ['Date', record.date],
          ['Problem', record.problem],
        ],
        theme: 'grid',
        headStyles: { fillColor: [0, 207, 255], textColor: [0, 0, 0] },
      });

      setDownloadProgress(80);

      // Winding Info
      autoTable(doc, {
        startY: (doc as any).lastAutoTable.finalY + 10,
        head: [['Standing Winding', 'Value', 'Running Winding', 'Value']],
        body: [
          ['Coils', record.standing.coils, 'Coils', record.running.coils],
          ['Pitch', record.standing.pitch, 'Pitch', record.running.pitch],
          ['Turns', record.standing.turns, 'Turns', record.running.turns],
          ['Connection', record.standing.connection, 'Connection', record.running.connection],
          ['Gauge', record.standing.gauge, 'Gauge', record.running.gauge],
          ['Weight', record.standing.weight || '-', 'Core Size', record.coreSize],
          ['', '', 'Circle Size', record.circleSize],
        ],
        theme: 'striped',
        headStyles: { fillColor: [255, 106, 0], textColor: [255, 255, 255] },
      });

      setDownloadProgress(100);
      
      // Signature Section
      const finalY = (doc as any).lastAutoTable.finalY + 30;
      doc.setFontSize(10);
      doc.setTextColor(100, 100, 100);
      doc.text('Authorized Signature:', 140, finalY - 5);
      doc.setDrawColor(0, 207, 255);
      doc.line(140, finalY, 195, finalY);
      doc.setFontSize(12);
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'bold');
      doc.text('Arif Hussain', 167, finalY + 7, { align: 'center' });
      
      doc.save(`${record.customerName}_motor_report.pdf`);
      
      setTimeout(() => {
        setDownloading(false);
        setDownloadProgress(0);
      }, 500);
    } catch (error) {
      console.error("PDF Generation Error:", error);
      setDownloading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      alert("Please login to save records.");
      return;
    }

    try {
      const recordData = {
        ...formData,
        uid: user.uid,
        type: activeTab,
        createdAt: new Date().toISOString(),
        coreSize: formData.running.coreSize,
        circleSize: formData.running.circleSize
      };

      await addDoc(collection(db, 'motors'), recordData);
      setShowToast(true);
      setTimeout(() => setShowToast(false), 3000);
      
      // Reset form
      setFormData({
        customerName: '',
        motorName: '',
        hp: '',
        amp: '',
        rpm: '',
        problem: '',
        date: new Date().toISOString().split('T')[0],
        standing: { coils: '', pitch: '', weight: '', turns: '', connection: '', gauge: '' },
        running: { coils: '', pitch: '', turns: '', connection: '', gauge: '', coreSize: '', circleSize: '' }
      });
    } catch (error) {
      console.error("Save Error:", error);
      alert("Failed to save record.");
    }
  };

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error("Login Error:", error);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Logout Error:", error);
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black flex flex-col items-center justify-center z-50">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="relative"
        >
          <Loader2 className="w-16 h-16 text-electric-blue" />
          <motion.div 
            animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="absolute inset-0 bg-electric-blue/20 blur-xl rounded-full"
          />
        </motion.div>
        <p className="mt-4 text-electric-blue font-mono tracking-widest animate-pulse">INITIALIZING SYSTEMS...</p>
      </div>
    );
  }

  return (
    <div className={`min-h-screen transition-colors duration-500 ${isDarkMode ? 'dark bg-black' : 'bg-gray-50'}`}>
      
      {/* --- Header --- */}
      <nav className={`fixed top-0 w-full z-40 transition-all duration-300 ${scrolled ? 'py-2 backdrop-blur-2xl bg-black/40 border-b border-white/10' : 'py-6 bg-transparent'}`}>
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">
          <div className="flex items-center gap-3 group cursor-pointer">
            <div className="relative">
              <Bolt className="w-8 h-8 text-electric-blue drop-shadow-[0_0_10px_#00cfff]" />
              <motion.div 
                animate={{ opacity: [0, 1, 0] }}
                transition={{ duration: 0.2, repeat: Infinity, repeatDelay: 2 }}
                className="absolute inset-0 text-white animate-spark"
              >
                <Bolt className="w-8 h-8" />
              </motion.div>
            </div>
            <span className="text-xl font-bold tracking-tighter bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
              Hussain Electric <span className="text-electric-blue">Service</span>
            </span>
          </div>

          <div className="hidden md:flex items-center gap-8">
            {['Home', 'Services', 'Motor Formula', 'Contact'].map((item) => (
              <a 
                key={item} 
                href="#" 
                className="relative text-sm font-medium text-gray-400 hover:text-white transition-colors group"
              >
                {item}
                <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-electric-blue transition-all duration-300 group-hover:w-full shadow-[0_0_8px_#00cfff]" />
              </a>
            ))}
          </div>

          <div className="flex items-center gap-4">
            {user ? (
              <button 
                onClick={handleLogout}
                className="text-xs text-gray-400 hover:text-white transition-colors uppercase tracking-widest"
              >
                Logout
              </button>
            ) : (
              <button 
                onClick={handleLogin}
                className="btn-neon-blue !py-1 !px-3 text-[10px]"
              >
                Login
              </button>
            )}
            <button 
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="p-2 rounded-full glass-card hover:bg-white/10 transition-colors"
            >
              {isDarkMode ? <Sun className="w-5 h-5 text-yellow-400" /> : <Moon className="w-5 h-5 text-blue-600" />}
            </button>
            <div className="w-10 h-10 rounded-full glass-card flex items-center justify-center border-electric-blue/30 overflow-hidden">
              {user?.photoURL ? (
                <img src={user.photoURL} alt="User" className="w-full h-full object-cover" />
              ) : (
                <User className="w-6 h-6 text-gray-400" />
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* --- Hero Section --- */}
      <section className="relative h-screen flex items-center justify-center overflow-hidden pt-20">
        {/* Background Effects */}
        <div className="absolute inset-0 z-0">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-electric-blue/10 blur-[120px] rounded-full animate-pulse" />
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-neon-orange/10 blur-[120px] rounded-full animate-pulse" />
          
          {/* Floating Particles */}
          {[...Array(20)].map((_, i) => (
            <motion.div
              key={i}
              initial={{ 
                x: Math.random() * window.innerWidth, 
                y: Math.random() * window.innerHeight,
                opacity: Math.random() * 0.5
              }}
              animate={{ 
                y: [null, Math.random() * -100],
                opacity: [null, 0]
              }}
              transition={{ 
                duration: Math.random() * 5 + 5, 
                repeat: Infinity, 
                ease: "linear" 
              }}
              className="absolute w-1 h-1 bg-electric-blue rounded-full blur-[1px]"
            />
          ))}

          <div className="absolute inset-0 opacity-20 pointer-events-none" 
               style={{ backgroundImage: 'radial-gradient(#ffffff22 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-3 items-center gap-12">
          {/* Left Motor */}
          <motion.div 
            initial={{ x: -100, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            className="hidden lg:flex flex-col items-center gap-4"
          >
            <div className="relative group">
              <div className="absolute inset-0 bg-neon-orange/20 blur-3xl rounded-full group-hover:bg-neon-orange/40 transition-all" />
              <img 
                src="https://images.unsplash.com/photo-1581092160562-40aa08e78837?auto=format&fit=crop&w=400&q=80" 
                alt="Single Phase Motor" 
                className="relative w-64 h-64 object-contain drop-shadow-[0_0_30px_rgba(255,106,0,0.5)]"
                referrerPolicy="no-referrer"
              />
            </div>
            <h3 className="text-neon-orange font-bold text-xl tracking-widest">SINGLE PHASE</h3>
          </motion.div>

          {/* Center Content */}
          <div className="text-center space-y-8">
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="space-y-4"
            >
              <h1 className="text-4xl md:text-6xl font-black leading-tight">
                Three Phase & <br />
                <span className="text-electric-blue">Single Phase</span> <br />
                Motor Formula System
              </h1>
              <p className="text-gray-400 text-lg max-w-md mx-auto">
                Professional Motor Winding & Calculation Platform with Cinematic Precision.
              </p>
            </motion.div>

            <div className="flex flex-wrap justify-center gap-4">
              <button className="btn-neon-blue">Explore Formula</button>
              <button className="btn-neon-orange">Get Service</button>
            </div>
          </div>

          {/* Right Motor */}
          <motion.div 
            initial={{ x: 100, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            className="hidden lg:flex flex-col items-center gap-4"
          >
            <div className="relative group">
              <div className="absolute inset-0 bg-electric-blue/20 blur-3xl rounded-full group-hover:bg-electric-blue/40 transition-all" />
              <img 
                src="https://images.unsplash.com/photo-1581092160562-40aa08e78837?auto=format&fit=crop&w=400&q=80" 
                alt="Three Phase Motor" 
                className="relative w-64 h-64 object-contain drop-shadow-[0_0_30px_rgba(0,207,255,0.5)]"
                referrerPolicy="no-referrer"
              />
            </div>
            <h3 className="text-electric-blue font-bold text-xl tracking-widest">THREE PHASE</h3>
          </motion.div>
        </div>

        {/* Electric Arc (Visual only) */}
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full h-1 bg-gradient-to-r from-transparent via-electric-blue to-transparent opacity-50 blur-sm" />
      </section>

      {/* --- Dashboard Bar --- */}
      <section className="max-w-7xl mx-auto px-6 -mt-20 relative z-20 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <motion.div whileHover={{ y: -5 }} className="glass-card p-6 flex items-center gap-4 neon-glow-blue">
            <div className="p-3 bg-electric-blue/10 rounded-xl">
              <Bolt className="text-electric-blue" />
            </div>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-widest">Total Motors</p>
              <h4 className="text-2xl font-bold">1,284</h4>
            </div>
          </motion.div>
          <motion.div whileHover={{ y: -5 }} className="glass-card p-6 flex items-center gap-4 neon-glow-orange">
            <div className="p-3 bg-neon-orange/10 rounded-xl">
              <Wrench className="text-neon-orange" />
            </div>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-widest">Completed Work</p>
              <h4 className="text-2xl font-bold">942</h4>
            </div>
          </motion.div>
          <motion.div whileHover={{ y: -5 }} className="glass-card p-6 flex items-center gap-4 neon-glow-blue">
            <div className="p-3 bg-electric-blue/10 rounded-xl">
              <HistoryIcon className="text-electric-blue" />
            </div>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-widest">Active Records</p>
              <h4 className="text-2xl font-bold">{records.length}</h4>
            </div>
          </motion.div>
        </div>

        {/* Full Width Search Bar */}
        <div className="glass-card p-6 flex flex-col lg:flex-row items-stretch lg:items-center gap-6 neon-glow-blue">
          <div className="flex-1 relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-electric-blue w-6 h-6" />
            <input 
              type="text" 
              placeholder="SEARCH MOTOR RECORDS BY CUSTOMER NAME, MOTOR TYPE, OR PROBLEM..."
              className="w-full bg-white/5 border border-white/10 rounded-2xl py-5 pl-14 pr-14 text-sm font-mono tracking-[0.1em] focus:outline-none neon-border-blue transition-all placeholder:text-gray-600 shadow-inner"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white transition-colors p-2 hover:bg-white/5 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-4">
            <button 
              onClick={() => {
                const element = document.getElementById('records-table');
                element?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="btn-neon-blue !py-5 !px-10 flex items-center justify-center gap-3 text-sm font-black uppercase tracking-[0.2em] flex-1 lg:min-w-[220px] shadow-[0_0_20px_rgba(0,207,255,0.2)]"
            >
              <Search className="w-5 h-5" /> SEARCH RECORDS
            </button>
            <button 
              onClick={() => {
                const element = document.getElementById('motor-form');
                element?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="btn-neon-orange !py-5 !px-10 flex items-center justify-center gap-3 text-sm font-black uppercase tracking-[0.2em] flex-1 lg:min-w-[220px] shadow-[0_0_20px_rgba(255,106,0,0.2)]"
            >
              <Plus className="w-5 h-5" /> ADD NEW MOTOR
            </button>
          </div>
        </div>
      </section>

      {/* --- Main Form Container --- */}
      <section id="motor-form" className="max-w-5xl mx-auto px-6 py-20">
        <motion.div 
          initial={{ y: 50, opacity: 0 }}
          whileInView={{ y: 0, opacity: 1 }}
          viewport={{ once: true }}
          className="glass-card p-8 relative overflow-hidden"
        >
          {/* Tab System */}
          <div className="flex gap-8 border-b border-white/10 mb-8">
            {['single', 'three'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab as any)}
                className={`pb-4 text-sm font-bold uppercase tracking-widest transition-all relative ${activeTab === tab ? 'text-electric-blue' : 'text-gray-500'}`}
              >
                {tab === 'single' ? 'Single Phase Motor' : 'Three Phase Motor'}
                {activeTab === tab && (
                  <motion.div 
                    layoutId="activeTab"
                    className="absolute bottom-0 left-0 w-full h-0.5 bg-electric-blue shadow-[0_0_10px_#00cfff]"
                  />
                )}
              </button>
            ))}
          </div>

          <form onSubmit={handleSave} className="space-y-10">
            {/* Basic Info Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className="space-y-1 group">
                <label className="text-xs text-gray-500 uppercase tracking-widest ml-1 transition-all group-focus-within:text-electric-blue">Customer Name</label>
                <input 
                  required
                  type="text" 
                  className="w-full bg-white/5 border border-white/10 rounded-lg p-3 focus:outline-none neon-border-blue" 
                  placeholder="Enter name" 
                  value={formData.customerName}
                  onChange={(e) => setFormData({...formData, customerName: e.target.value})}
                />
              </div>
              <div className="space-y-1 group">
                <label className="text-xs text-gray-500 uppercase tracking-widest ml-1 transition-all group-focus-within:text-electric-blue">Motor Name</label>
                <input 
                  required
                  type="text" 
                  className="w-full bg-white/5 border border-white/10 rounded-lg p-3 focus:outline-none neon-border-blue" 
                  placeholder="e.g. Siemens 5HP" 
                  value={formData.motorName}
                  onChange={(e) => setFormData({...formData, motorName: e.target.value})}
                />
              </div>
              <div className="space-y-1 group">
                <label className="text-xs text-gray-500 uppercase tracking-widest ml-1 transition-all group-focus-within:text-electric-blue">Date</label>
                <div className="relative">
                  <input 
                    type="date" 
                    className="w-full bg-white/5 border border-white/10 rounded-lg p-3 focus:outline-none neon-border-blue text-gray-400" 
                    value={formData.date}
                    onChange={(e) => setFormData({...formData, date: e.target.value})}
                  />
                  <Calendar className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
                </div>
              </div>
              <div className="space-y-1 group">
                <label className="text-xs text-gray-500 uppercase tracking-widest ml-1 transition-all group-focus-within:text-electric-blue">HP</label>
                <input 
                  type="text" 
                  className="w-full bg-white/5 border border-white/10 rounded-lg p-3 focus:outline-none neon-border-blue" 
                  placeholder="0.0" 
                  value={formData.hp}
                  onChange={(e) => setFormData({...formData, hp: e.target.value})}
                />
              </div>
              <div className="space-y-1 group">
                <label className="text-xs text-gray-500 uppercase tracking-widest ml-1 transition-all group-focus-within:text-electric-blue">AMP</label>
                <input 
                  type="text" 
                  className="w-full bg-white/5 border border-white/10 rounded-lg p-3 focus:outline-none neon-border-blue" 
                  placeholder="0.0" 
                  value={formData.amp}
                  onChange={(e) => setFormData({...formData, amp: e.target.value})}
                />
              </div>
              <div className="space-y-1 group">
                <label className="text-xs text-gray-500 uppercase tracking-widest ml-1 transition-all group-focus-within:text-electric-blue">RPM</label>
                <input 
                  type="text" 
                  className="w-full bg-white/5 border border-white/10 rounded-lg p-3 focus:outline-none neon-border-blue" 
                  placeholder="1440" 
                  value={formData.rpm}
                  onChange={(e) => setFormData({...formData, rpm: e.target.value})}
                />
              </div>
            </div>

            <div className="space-y-1 group">
              <label className="text-xs text-gray-500 uppercase tracking-widest ml-1 transition-all group-focus-within:text-electric-blue">Problems</label>
              <textarea 
                className="w-full bg-white/5 border border-white/10 rounded-lg p-3 focus:outline-none neon-border-blue min-h-[100px]" 
                placeholder="Describe motor issues..."
                value={formData.problem}
                onChange={(e) => setFormData({...formData, problem: e.target.value})}
              ></textarea>
            </div>

            {/* Motor Sections Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-12 pt-6 border-t border-white/10">
              {/* Standing Section */}
              <div className="space-y-6">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-neon-orange rounded-full animate-pulse" />
                  <h5 className="text-sm font-bold uppercase tracking-widest text-neon-orange">I — Standing</h5>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { key: 'coils', label: 'Coil' },
                    { key: 'pitch', label: 'Pitch' },
                    { key: 'weight', label: 'Weight' },
                    { key: 'turns', label: 'Turns' },
                    { key: 'connection', label: 'Connection' },
                    { key: 'gauge', label: 'Copper No' }
                  ].map((field) => (
                    <div key={field.key} className="space-y-1">
                      <label className="text-[10px] text-gray-500 uppercase tracking-widest ml-1">{field.label}</label>
                      <input 
                        type="text" 
                        className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-sm focus:outline-none neon-border-orange" 
                        value={(formData.standing as any)[field.key]}
                        onChange={(e) => setFormData({
                          ...formData, 
                          standing: { ...formData.standing, [field.key]: e.target.value }
                        })}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Running Section */}
              <div className="space-y-6">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-electric-blue rounded-full animate-pulse" />
                  <h5 className="text-sm font-bold uppercase tracking-widest text-electric-blue">II — Running</h5>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { key: 'coils', label: 'Coils' },
                    { key: 'pitch', label: 'Pitch' },
                    { key: 'turns', label: 'Turns' },
                    { key: 'connection', label: 'Connection' },
                    { key: 'gauge', label: 'Copper No' },
                    { key: 'coreSize', label: 'Core Size' },
                    { key: 'circleSize', label: 'Circle Size' }
                  ].map((field) => (
                    <div key={field.key} className="space-y-1">
                      <label className="text-[10px] text-gray-500 uppercase tracking-widest ml-1">{field.label}</label>
                      <input 
                        type="text" 
                        className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-sm focus:outline-none neon-border-blue" 
                        value={(formData.running as any)[field.key]}
                        onChange={(e) => setFormData({
                          ...formData, 
                          running: { ...formData.running, [field.key]: e.target.value }
                        })}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-4 pt-8 justify-center md:justify-start">
              <button type="submit" className="btn-neon-blue flex items-center gap-2">
                <Save className="w-4 h-4" /> {user ? 'Save Record' : 'Login to Save'}
              </button>
              <button type="button" onClick={() => setFormData({
                customerName: '',
                motorName: '',
                hp: '',
                amp: '',
                rpm: '',
                problem: '',
                date: new Date().toISOString().split('T')[0],
                standing: { coils: '', pitch: '', weight: '', turns: '', connection: '', gauge: '' },
                running: { coils: '', pitch: '', turns: '', connection: '', gauge: '', coreSize: '', circleSize: '' }
              })} className="btn-neon-orange flex items-center gap-2">
                <X className="w-4 h-4" /> Clear
              </button>
            </div>
          </form>
        </motion.div>
      </section>

      {/* --- Data Table --- */}
      <section id="records-table" className="max-w-7xl mx-auto px-6 pb-20">
        <div className="glass-card overflow-hidden">
          <div className="p-6 border-b border-white/10 flex items-center justify-between">
            <h3 className="text-lg font-bold tracking-widest uppercase">Motor Records</h3>
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <span>Showing 1-2 of 2 records</span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-white/5 text-xs text-gray-400 uppercase tracking-widest">
                  <th className="p-4 font-medium">Customer Name</th>
                  <th className="p-4 font-medium">Motor Name</th>
                  <th className="p-4 font-medium">HP / AMP</th>
                  <th className="p-4 font-medium">RPM</th>
                  <th className="p-4 font-medium">Problem</th>
                  <th className="p-4 font-medium">Date</th>
                  <th className="p-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {records.filter(r => 
                  r.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  r.motorName.toLowerCase().includes(searchQuery.toLowerCase())
                ).map((record) => (
                  <motion.tr 
                    key={record.id}
                    whileHover={{ backgroundColor: 'rgba(255,255,255,0.02)' }}
                    className="group transition-colors cursor-pointer"
                    onClick={() => {
                      setSelectedRecord(record);
                      setShowModal(true);
                    }}
                  >
                    <td className="p-4">
                      <div className="font-medium text-white">{record.customerName}</div>
                    </td>
                    <td className="p-4">
                      <div className="text-sm text-gray-400">{record.motorName}</div>
                    </td>
                    <td className="p-4">
                      <div className="text-sm">
                        <span className="text-neon-orange">{record.hp} HP</span>
                        <span className="mx-2 text-gray-600">|</span>
                        <span className="text-electric-blue">{record.amp} A</span>
                      </div>
                    </td>
                    <td className="p-4 text-sm text-gray-400">{record.rpm}</td>
                    <td className="p-4">
                      <span className="text-xs bg-white/5 px-2 py-1 rounded border border-white/10 text-gray-400">
                        {record.problem}
                      </span>
                    </td>
                    <td className="p-4 text-sm text-gray-500">{record.date}</td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={(e) => { e.stopPropagation(); setSelectedRecord(record); setShowModal(true); }} className="p-2 hover:text-electric-blue transition-colors"><Eye className="w-4 h-4" /></button>
                        <button onClick={(e) => { e.stopPropagation(); handleDownload(record); }} className="p-2 hover:text-green-400 transition-colors"><Download className="w-4 h-4" /></button>
                        <button onClick={async (e) => { e.stopPropagation(); if(confirm('Delete this record?')) await deleteDoc(doc(db, 'motors', record.id)); }} className="p-2 hover:text-red-500 transition-colors"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Pagination */}
          <div className="p-4 border-t border-white/10 flex justify-center gap-2">
            {[1, 2, 3].map((p) => (
              <button key={p} className={`w-8 h-8 rounded flex items-center justify-center text-xs transition-all ${p === 1 ? 'bg-electric-blue text-black font-bold' : 'bg-white/5 text-gray-500 hover:bg-white/10'}`}>
                {p}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* --- Image Gallery --- */}
      <section className="py-20 bg-black/50 border-y border-white/5">
        <div className="max-w-7xl mx-auto px-6 mb-10 text-center">
          <h2 className="text-2xl font-bold tracking-widest uppercase">Workshop Gallery</h2>
          <div className="w-20 h-1 bg-electric-blue mx-auto mt-4 rounded-full" />
        </div>
        <div className="flex overflow-hidden group">
          <motion.div 
            animate={{ x: [0, -3200] }}
            transition={{ duration: 60, repeat: Infinity, ease: "linear" }}
            className="flex gap-6 whitespace-nowrap"
          >
            {[...MOTOR_IMAGES, ...MOTOR_IMAGES].map((img, idx) => (
              <div key={idx} className="relative w-80 h-60 rounded-xl overflow-hidden flex-shrink-0 group/img">
                <img 
                  src={img} 
                  alt={`Motor ${idx}`} 
                  className="w-full h-full object-cover transition-transform duration-500 group-hover/img:scale-110"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover/img:opacity-100 transition-opacity flex items-end p-4">
                  <p className="text-xs font-bold tracking-widest text-electric-blue">MOTOR UNIT #{idx + 1}</p>
                </div>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* --- Footer --- */}
      <footer className="bg-black py-12 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 md:grid-cols-3 gap-12">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Bolt className="w-6 h-6 text-electric-blue" />
              <span className="text-lg font-bold tracking-tighter">Hussain Electric</span>
            </div>
            <p className="text-sm text-gray-500 leading-relaxed">
              Leading the future of electrical engineering with precision motor winding and advanced calculation systems.
            </p>
          </div>
          
          <div className="space-y-4">
            <h5 className="text-sm font-bold uppercase tracking-widest text-white">Contact Info</h5>
            <ul className="space-y-3 text-sm text-gray-500">
              <li className="flex items-center gap-3 hover:text-electric-blue transition-colors cursor-pointer">
                <Phone className="w-4 h-4" /> +92 300 1234567
              </li>
              <li className="flex items-center gap-3 hover:text-electric-blue transition-colors cursor-pointer">
                <Mail className="w-4 h-4" /> info@hussainelectric.com
              </li>
              <li className="flex items-center gap-3 hover:text-electric-blue transition-colors cursor-pointer">
                <MapPin className="w-4 h-4" /> Industrial Area, Karachi, Pakistan
              </li>
            </ul>
          </div>

          <div className="space-y-4">
            <h5 className="text-sm font-bold uppercase tracking-widest text-white">Newsletter</h5>
            <div className="flex gap-2">
              <input type="email" placeholder="Email address" className="flex-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-sm focus:outline-none neon-border-blue" />
              <button className="btn-neon-blue !px-4"><ChevronRight className="w-4 h-4" /></button>
            </div>
            <p className="text-[10px] text-gray-600 uppercase tracking-widest">Powered by Firebase & Google AI</p>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-6 mt-12 pt-8 border-t border-white/5 text-center text-xs text-gray-600 tracking-widest">
          © 2026 ARIF HUSSAIN ELECTRIC SERVICE. ALL RIGHTS RESERVED.
        </div>
      </footer>

      {/* --- Floating Action Button --- */}
      <motion.button 
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        className="fixed bottom-8 right-8 w-14 h-14 bg-electric-blue text-black rounded-full shadow-[0_0_20px_rgba(0,207,255,0.5)] flex items-center justify-center z-30 group"
      >
        <Plus className="w-6 h-6 transition-transform group-hover:rotate-90" />
        <motion.div 
          animate={{ scale: [1, 1.5, 1], opacity: [0.5, 0, 0.5] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="absolute inset-0 bg-electric-blue rounded-full"
        />
      </motion.button>

      {/* --- Toast Notification --- */}
      <AnimatePresence>
        {showToast && (
          <motion.div 
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 glass-card px-6 py-3 border-green-500/50 flex items-center gap-3 shadow-[0_0_30px_rgba(34,197,94,0.3)]"
          >
            <CheckCircle2 className="text-green-500 w-5 h-5" />
            <span className="text-sm font-bold tracking-widest text-green-400">DATA SAVED SUCCESSFULLY</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- Detail Modal --- */}
      <AnimatePresence>
        {showModal && selectedRecord && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowModal(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative glass-card w-full max-w-4xl max-h-[90vh] overflow-y-auto p-8 neon-glow-blue scrollbar-hide"
            >
              <button 
                onClick={() => setShowModal(false)}
                className="absolute top-4 right-4 p-2 hover:bg-white/10 rounded-full transition-colors z-10"
              >
                <X className="w-5 h-5" />
              </button>
              
              <div className="space-y-10">
                {/* Header Info */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-white/10 pb-8">
                  <div className="flex items-center gap-4">
                    <div className="p-4 bg-electric-blue/10 rounded-2xl border border-electric-blue/20">
                      <Bolt className="w-10 h-10 text-electric-blue drop-shadow-[0_0_10px_#00cfff]" />
                    </div>
                    <div>
                      <h2 className="text-3xl font-black tracking-tighter uppercase leading-none">
                        {selectedRecord.motorName}
                      </h2>
                      <p className="text-gray-500 font-mono text-xs mt-2 tracking-widest">
                        RECORD ID: <span className="text-electric-blue">#{selectedRecord.id}</span> | {selectedRecord.date}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`px-4 py-1 rounded-full text-[10px] font-bold tracking-widest uppercase border ${selectedRecord.type === 'three' ? 'bg-electric-blue/10 text-electric-blue border-electric-blue/30' : 'bg-neon-orange/10 text-neon-orange border-neon-orange/30'}`}>
                      {selectedRecord.type === 'three' ? 'Three Phase' : 'Single Phase'}
                    </span>
                  </div>
                </div>

                {/* Core Stats Grid */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { label: 'Customer', value: selectedRecord.customerName, icon: User, color: 'text-white' },
                    { label: 'HP Rating', value: `${selectedRecord.hp} HP`, icon: Bolt, color: 'text-neon-orange' },
                    { label: 'Ampere', value: `${selectedRecord.amp} A`, icon: Wrench, color: 'text-electric-blue' },
                    { label: 'RPM', value: selectedRecord.rpm, icon: Loader2, color: 'text-white' },
                  ].map((stat, i) => (
                    <div key={i} className="glass-card p-4 bg-white/5 border-white/5">
                      <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                        <stat.icon className="w-3 h-3" /> {stat.label}
                      </p>
                      <p className={`text-lg font-bold ${stat.color}`}>{stat.value}</p>
                    </div>
                  ))}
                </div>

                {/* Technical Formula Sections */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {/* Standing Specs */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-3 border-l-2 border-neon-orange pl-4">
                      <h4 className="text-sm font-black uppercase tracking-widest text-neon-orange">I — Standing Winding</h4>
                    </div>
                    <div className="glass-card p-6 bg-neon-orange/5 border-neon-orange/10 grid grid-cols-2 gap-y-4 gap-x-8">
                      {Object.entries(selectedRecord.standing).map(([key, val]) => (
                        <div key={key}>
                          <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-1">{key}</p>
                          <p className="text-sm font-medium text-gray-200">{val}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Running Specs */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-3 border-l-2 border-electric-blue pl-4">
                      <h4 className="text-sm font-black uppercase tracking-widest text-electric-blue">II — Running Winding</h4>
                    </div>
                    <div className="glass-card p-6 bg-electric-blue/5 border-electric-blue/10 grid grid-cols-2 gap-y-4 gap-x-8">
                      {Object.entries(selectedRecord.running).map(([key, val]) => (
                        <div key={key}>
                          <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-1">{key}</p>
                          <p className="text-sm font-medium text-gray-200">{val}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Additional Info */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="md:col-span-2 space-y-4">
                    <h5 className="text-xs font-bold uppercase tracking-widest text-gray-400 flex items-center gap-2">
                      <Pencil className="w-3 h-3" /> Problem Analysis
                    </h5>
                    <div className="glass-card p-6 bg-white/5 border-white/5">
                      <p className="text-sm leading-relaxed text-gray-300 italic">
                        "{selectedRecord.problem}"
                      </p>
                    </div>
                  </div>
                  <div className="space-y-4">
                    <h5 className="text-xs font-bold uppercase tracking-widest text-gray-400">Physical Dimensions</h5>
                    <div className="glass-card p-6 bg-white/5 border-white/5 space-y-4">
                      <div>
                        <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-1">Core Size</p>
                        <p className="text-sm font-bold">{selectedRecord.coreSize}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-1">Circle Size</p>
                        <p className="text-sm font-bold">{selectedRecord.circleSize}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Modal Footer Actions */}
                <div className="flex flex-wrap justify-end gap-4 pt-6 border-t border-white/10">
                  <button 
                    onClick={() => setShowModal(false)}
                    className="px-8 py-2 rounded-lg text-sm font-bold bg-white/5 hover:bg-white/10 transition-all border border-white/10"
                  >
                    Close
                  </button>
                  <button 
                    onClick={() => handleDownload(selectedRecord)}
                    className="btn-neon-blue flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" /> Export Technical PDF
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
