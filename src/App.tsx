/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  MessageSquare, 
  Star, 
  Copy, 
  Check, 
  History, 
  Trash2, 
  Sparkles, 
  Globe, 
  ShieldCheck,
  ChevronRight,
  LayoutDashboard,
  Settings,
  Plus,
  ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  generateReviewResponses, 
  saveToHistory, 
  getHistory, 
  deleteHistoryItem,
  getSettings,
  updateSetting,
  getConnectedPlatforms,
  getGoogleAuthUrl,
  getFacebookAuthUrl,
  getConfigStatus,
  getDrafts,
  approveDraft,
  deleteDraft,
  createDraft,
  ReviewInput,
  GeneratedResponse 
} from './services/geminiService';

const PLATFORMS = [
  { id: 'google', name: 'Google My Business', icon: 'G' },
  { id: 'facebook', name: 'Facebook', icon: 'F' },
  { id: 'yelp', name: 'Yelp', icon: 'Y' },
  { id: 'trustpilot', name: 'Trustpilot', icon: 'T' },
  { id: 'amazon', name: 'Amazon', icon: 'A' },
  { id: 'g2', name: 'G2', icon: 'G2' },
];

const TONES = [
  { id: 'professional', name: 'Professional', description: 'Polite, formal, and corporate' },
  { id: 'friendly', name: 'Friendly', description: 'Warm, approachable, and casual' },
  { id: 'apologetic', name: 'Apologetic', description: 'Empathetic and solution-oriented' },
  { id: 'witty', name: 'Witty', description: 'Clever, humorous, and bold' },
  { id: 'concise', name: 'Concise', description: 'Short, direct, and efficient' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<'generate' | 'history' | 'settings' | 'drafts'>('generate');
  const [reviewText, setReviewText] = useState('');
  const [rating, setRating] = useState(5);
  const [platform, setPlatform] = useState('google');
  const [tone, setTone] = useState('professional');
  const [brandVoice, setBrandVoice] = useState('');
  const [keywords, setKeywords] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [responses, setResponses] = useState<GeneratedResponse[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [drafts, setDrafts] = useState<any[]>([]);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  // Auto-reply settings state
  const [autoReplyEnabled, setAutoReplyEnabled] = useState(false);
  const [autoReplyDelay, setAutoReplyDelay] = useState(30);
  const [selectedAutoReplyPlatforms, setSelectedAutoReplyPlatforms] = useState<string[]>([]);
  const [connectedPlatforms, setConnectedPlatforms] = useState<string[]>([]);
  const [configStatus, setConfigStatus] = useState<any>({});
  const [isSimulating, setIsSimulating] = useState(false);

  useEffect(() => {
    fetchHistory();
    fetchSettings();
    fetchConnectedPlatforms();
    fetchConfigStatus();
    fetchDrafts();

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        fetchConnectedPlatforms();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const fetchHistory = async () => {
    const data = await getHistory();
    setHistory(data);
  };

  const fetchDrafts = async () => {
    const data = await getDrafts();
    setDrafts(data);
  };

  const fetchSettings = async () => {
    const settings = await getSettings();
    if (settings) {
      setAutoReplyEnabled(settings.auto_reply_enabled === 'true');
      setAutoReplyDelay(parseInt(settings.auto_reply_delay || '30'));
      setSelectedAutoReplyPlatforms(JSON.parse(settings.auto_reply_platforms || '[]'));
    }
  };

  const fetchConnectedPlatforms = async () => {
    const platforms = await getConnectedPlatforms();
    setConnectedPlatforms(platforms);
  };

  const fetchConfigStatus = async () => {
    const status = await getConfigStatus();
    setConfigStatus(status);
  };

  const handleSimulateReview = async () => {
    setIsSimulating(true);
    try {
      const mockReviews = [
        { text: "The food was amazing, but the service was a bit slow today.", rating: 4, platform: 'google' },
        { text: "I had a terrible experience. My order was completely wrong.", rating: 1, platform: 'facebook' },
        { text: "Best pizza in town! Highly recommended.", rating: 5, platform: 'yelp' }
      ];
      const review = mockReviews[Math.floor(Math.random() * mockReviews.length)];
      
      const results = await generateReviewResponses({
        text: review.text,
        rating: review.rating,
        platform: review.platform,
        tone: review.rating <= 2 ? 'apologetic' : 'friendly',
      });

      if (results.length > 0) {
        await createDraft({
          platform: review.platform,
          review_text: review.text,
          rating: review.rating,
          suggested_response: results[0].text
        });
        fetchDrafts();
        setActiveTab('drafts');
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsSimulating(false);
    }
  };

  const handleApproveDraft = async (id: number) => {
    await approveDraft(id);
    fetchDrafts();
    fetchHistory();
  };

  const handleDeleteDraft = async (id: number) => {
    await deleteDraft(id);
    fetchDrafts();
  };

  const handleConnect = async (platform: 'google' | 'facebook') => {
    try {
      const { url } = platform === 'google' ? await getGoogleAuthUrl() : await getFacebookAuthUrl();
      window.open(url, 'oauth_popup', 'width=600,height=700');
    } catch (error) {
      console.error('OAuth error:', error);
    }
  };

  const handleUpdateSetting = async (key: string, value: string) => {
    await updateSetting(key, value);
    fetchSettings();
  };

  const handleGenerate = async () => {
    if (!reviewText.trim()) return;
    
    setIsGenerating(true);
    try {
      const input: ReviewInput = {
        text: reviewText,
        rating,
        platform,
        tone,
        brandVoice,
        keywords: keywords.split(',').map(k => k.trim()).filter(k => k),
      };
      
      const results = await generateReviewResponses(input);
      setResponses(results);
    } catch (error) {
      console.error(error);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = async (text: string, index: number) => {
    await navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    
    // Save to history
    await saveToHistory({
      platform,
      review_text: reviewText,
      rating,
      response_text: text,
      tone,
    });
    fetchHistory();

    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const handleDeleteHistory = async (id: number) => {
    await deleteHistoryItem(id);
    fetchHistory();
  };

  return (
    <div className="min-h-screen bg-zinc-50 flex">
      {/* Sidebar */}
      <aside className="w-64 border-r border-zinc-200 bg-white flex flex-col">
        <div className="p-6 border-bottom border-zinc-100">
          <div className="flex items-center gap-2 text-indigo-600 font-bold text-xl">
            <Sparkles className="w-6 h-6" />
            <span>ReviewReply AI</span>
          </div>
        </div>
        
        <nav className="flex-1 p-4 space-y-2">
          <button 
            onClick={() => setActiveTab('generate')}
            className={`w-full flex items-center gap-3 px-4 py-2 rounded-lg transition-colors ${activeTab === 'generate' ? 'bg-indigo-50 text-indigo-700' : 'text-zinc-600 hover:bg-zinc-50'}`}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span className="font-medium">Generator</span>
          </button>
          <button 
            onClick={() => setActiveTab('drafts')}
            className={`w-full flex items-center gap-3 px-4 py-2 rounded-lg transition-colors ${activeTab === 'drafts' ? 'bg-indigo-50 text-indigo-700' : 'text-zinc-600 hover:bg-zinc-50'}`}
          >
            <div className="relative">
              <MessageSquare className="w-5 h-5" />
              {drafts.length > 0 && (
                <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full border border-white" />
              )}
            </div>
            <span className="font-medium">Drafts</span>
            {drafts.length > 0 && (
              <span className="ml-auto text-[10px] font-bold bg-indigo-100 text-indigo-600 px-1.5 py-0.5 rounded-full">
                {drafts.length}
              </span>
            )}
          </button>
          <button 
            onClick={() => setActiveTab('history')}
            className={`w-full flex items-center gap-3 px-4 py-2 rounded-lg transition-colors ${activeTab === 'history' ? 'bg-indigo-50 text-indigo-700' : 'text-zinc-600 hover:bg-zinc-50'}`}
          >
            <History className="w-5 h-5" />
            <span className="font-medium">History</span>
          </button>
          <button 
            onClick={() => setActiveTab('settings')}
            className={`w-full flex items-center gap-3 px-4 py-2 rounded-lg transition-colors ${activeTab === 'settings' ? 'bg-indigo-50 text-indigo-700' : 'text-zinc-600 hover:bg-zinc-50'}`}
          >
            <Settings className="w-5 h-5" />
            <span className="font-medium">Auto-Reply Settings</span>
          </button>
        </nav>

        <div className="p-4 border-t border-zinc-100">
          <div className="bg-zinc-900 rounded-xl p-4 text-white">
            <p className="text-xs text-zinc-400 mb-1 uppercase tracking-wider font-bold">Free Plan</p>
            <p className="text-sm font-medium mb-3">10/10 responses left</p>
            <button className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 rounded-lg text-xs font-bold transition-colors">
              Upgrade to Pro
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto">
        <header className="h-16 border-b border-zinc-200 bg-white flex items-center justify-between px-8 sticky top-0 z-10">
          <h1 className="text-lg font-semibold text-zinc-900">
            {activeTab === 'generate' ? 'Generate Review Response' : 
             activeTab === 'history' ? 'Response History' : 
             activeTab === 'drafts' ? 'Approval Queue' :
             'Auto-Reply Magic ✨'}
          </h1>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-sm text-zinc-500">
              <Globe className="w-4 h-4" />
              <span>95+ Languages</span>
            </div>
            <div className="w-8 h-8 rounded-full bg-zinc-200" />
          </div>
        </header>

        <div className="p-8 max-w-5xl mx-auto">
          {activeTab === 'generate' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Input Section */}
              <div className="lg:col-span-7 space-y-6">
                <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
                  <label className="block text-sm font-semibold text-zinc-700 mb-2">Review Content</label>
                  <textarea 
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    placeholder="Paste the customer review here..."
                    className="w-full h-40 p-4 rounded-xl border border-zinc-200 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all resize-none text-zinc-800"
                  />
                  
                  <div className="mt-6 grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-zinc-700 mb-2">Star Rating</label>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <button 
                            key={s}
                            onClick={() => setRating(s)}
                            className={`p-1 transition-colors ${s <= rating ? 'text-amber-400' : 'text-zinc-200'}`}
                          >
                            <Star className="w-6 h-6 fill-current" />
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-zinc-700 mb-2">Platform</label>
                      <select 
                        value={platform}
                        onChange={(e) => setPlatform(e.target.value)}
                        className="w-full p-2 rounded-lg border border-zinc-200 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        {PLATFORMS.map(p => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
                  <h3 className="text-sm font-semibold text-zinc-900 mb-4 flex items-center gap-2">
                    <Settings className="w-4 h-4" />
                    Customization
                  </h3>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">Response Tone</label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {TONES.map(t => (
                          <button
                            key={t.id}
                            onClick={() => setTone(t.id)}
                            className={`px-3 py-2 rounded-lg text-xs font-medium border transition-all ${tone === t.id ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm' : 'bg-white border-zinc-200 text-zinc-600 hover:border-zinc-300'}`}
                          >
                            {t.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">Brand Voice (Optional)</label>
                      <input 
                        type="text"
                        value={brandVoice}
                        onChange={(e) => setBrandVoice(e.target.value)}
                        placeholder="e.g. Modern, luxury, eco-friendly"
                        className="w-full p-2 rounded-lg border border-zinc-200 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">SEO Keywords (Comma separated)</label>
                      <input 
                        type="text"
                        value={keywords}
                        onChange={(e) => setKeywords(e.target.value)}
                        placeholder="e.g. best pizza, fast delivery"
                        className="w-full p-2 rounded-lg border border-zinc-200 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  <button 
                    onClick={handleGenerate}
                    disabled={isGenerating || !reviewText.trim()}
                    className="w-full mt-8 py-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-zinc-300 text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-200"
                  >
                    {isGenerating ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Generating Variations...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-5 h-5" />
                        Generate 5 Variations
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Output Section */}
              <div className="lg:col-span-5">
                <div className="sticky top-24 space-y-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-semibold text-zinc-900">AI Suggestions</h3>
                    {responses.length > 0 && (
                      <span className="text-xs text-zinc-500">{responses.length} variations generated</span>
                    )}
                  </div>

                  {responses.length === 0 && !isGenerating && (
                    <div className="bg-zinc-100 border-2 border-dashed border-zinc-200 rounded-2xl p-12 text-center">
                      <div className="w-12 h-12 bg-zinc-200 rounded-full flex items-center justify-center mx-auto mb-4">
                        <MessageSquare className="w-6 h-6 text-zinc-400" />
                      </div>
                      <p className="text-sm text-zinc-500 font-medium">Your generated responses will appear here.</p>
                    </div>
                  )}

                  {isGenerating && (
                    <div className="space-y-4">
                      {[1, 2, 3].map(i => (
                        <div key={i} className="bg-white rounded-2xl border border-zinc-200 p-4 animate-pulse">
                          <div className="h-4 bg-zinc-100 rounded w-3/4 mb-3" />
                          <div className="h-4 bg-zinc-100 rounded w-1/2 mb-3" />
                          <div className="h-4 bg-zinc-100 rounded w-2/3" />
                        </div>
                      ))}
                    </div>
                  )}

                  <AnimatePresence>
                    {responses.map((resp, idx) => (
                      <motion.div 
                        key={idx}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.1 }}
                        className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-sm group relative"
                      >
                        <div className="flex justify-between items-start mb-3">
                          <span className="px-2 py-1 bg-zinc-100 rounded text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                            Variation {idx + 1} • {resp.tone}
                          </span>
                          <button 
                            onClick={() => handleCopy(resp.text, idx)}
                            className={`p-2 rounded-lg transition-all ${copiedIndex === idx ? 'bg-emerald-50 text-emerald-600' : 'bg-zinc-50 text-zinc-400 hover:bg-indigo-50 hover:text-indigo-600'}`}
                          >
                            {copiedIndex === idx ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                          </button>
                        </div>
                        <p className="text-sm text-zinc-700 leading-relaxed whitespace-pre-wrap">{resp.text}</p>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          ) : activeTab === 'history' ? (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden shadow-sm">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-zinc-50 border-b border-zinc-200">
                      <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Review</th>
                      <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Platform</th>
                      <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Response</th>
                      <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Date</th>
                      <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {history.map((item) => (
                      <tr key={item.id} className="hover:bg-zinc-50/50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="max-w-xs">
                            <div className="flex gap-0.5 mb-1">
                              {[...Array(5)].map((_, i) => (
                                <Star key={i} className={`w-3 h-3 ${i < item.rating ? 'text-amber-400 fill-current' : 'text-zinc-200'}`} />
                              ))}
                            </div>
                            <p className="text-xs text-zinc-600 line-clamp-2 italic">"{item.review_text}"</p>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className="px-2 py-1 bg-zinc-100 rounded text-[10px] font-bold text-zinc-500 uppercase">
                            {item.platform}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-xs text-zinc-800 line-clamp-2 max-w-sm">{item.response_text}</p>
                        </td>
                        <td className="px-6 py-4 text-xs text-zinc-500">
                          {new Date(item.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex gap-2">
                            <button 
                              onClick={() => navigator.clipboard.writeText(item.response_text)}
                              className="p-1.5 text-zinc-400 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-all"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => handleDeleteHistory(item.id)}
                              className="p-1.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded transition-all"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {history.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-zinc-500">
                          No history found. Start generating responses!
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : activeTab === 'drafts' ? (
            <div className="max-w-4xl mx-auto space-y-6">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h2 className="text-xl font-bold text-zinc-900">Human-in-the-loop Queue</h2>
                  <p className="text-sm text-zinc-500">Review and approve AI-generated responses before they go live.</p>
                </div>
                <button 
                  onClick={handleSimulateReview}
                  disabled={isSimulating}
                  className="px-4 py-2 bg-zinc-900 text-white rounded-lg text-sm font-bold hover:bg-zinc-800 transition-colors flex items-center gap-2"
                >
                  {isSimulating ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Plus className="w-4 h-4" />}
                  Simulate New Review
                </button>
              </div>

              {drafts.length === 0 ? (
                <div className="bg-white rounded-2xl border border-zinc-200 p-12 text-center shadow-sm">
                  <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Check className="w-8 h-8 text-emerald-500" />
                  </div>
                  <h3 className="text-lg font-bold text-zinc-900 mb-2">Queue is empty!</h3>
                  <p className="text-sm text-zinc-500 max-w-xs mx-auto">All caught up. New reviews will appear here for your approval.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {drafts.map((draft) => (
                    <motion.div 
                      key={draft.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="bg-white rounded-2xl border border-zinc-200 overflow-hidden shadow-sm flex flex-col md:flex-row"
                    >
                      <div className="p-6 border-b md:border-b-0 md:border-r border-zinc-100 md:w-1/3 bg-zinc-50/50">
                        <div className="flex items-center gap-2 mb-3">
                          <span className="px-2 py-1 bg-white border border-zinc-200 rounded text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                            {draft.platform}
                          </span>
                          <div className="flex gap-0.5">
                            {[...Array(5)].map((_, i) => (
                              <Star key={i} className={`w-3 h-3 ${i < draft.rating ? 'text-amber-400 fill-current' : 'text-zinc-200'}`} />
                            ))}
                          </div>
                        </div>
                        <p className="text-sm text-zinc-800 font-medium mb-2">Review:</p>
                        <p className="text-sm text-zinc-600 italic leading-relaxed">"{draft.review_text}"</p>
                      </div>
                      <div className="p-6 flex-1 flex flex-col">
                        <div className="flex items-center justify-between mb-3">
                          <p className="text-sm font-bold text-indigo-600 flex items-center gap-2">
                            <Sparkles className="w-4 h-4" />
                            AI Suggested Response
                          </p>
                          <span className="text-[10px] text-zinc-400 font-medium">
                            Generated {new Date(draft.created_at).toLocaleTimeString()}
                          </span>
                        </div>
                        <p className="text-sm text-zinc-700 leading-relaxed flex-1 mb-6">{draft.suggested_response}</p>
                        <div className="flex gap-3 mt-auto">
                          <button 
                            onClick={() => handleApproveDraft(draft.id)}
                            className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 shadow-md shadow-indigo-100"
                          >
                            <Check className="w-4 h-4" />
                            Approve & Post
                          </button>
                          <button 
                            onClick={() => handleDeleteDraft(draft.id)}
                            className="px-4 py-2.5 bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-50 rounded-xl text-sm font-bold transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-8">
              <div className="bg-white rounded-2xl border border-zinc-200 p-8 shadow-sm">
                <div className="flex items-center justify-between mb-8">
                  <div>
                    <h2 className="text-xl font-bold text-zinc-900 mb-1">Auto-Reply Engine</h2>
                    <p className="text-sm text-zinc-500">Let AI handle your reviews automatically while you sleep.</p>
                  </div>
                  <button 
                    onClick={() => handleUpdateSetting('auto_reply_enabled', (!autoReplyEnabled).toString())}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${autoReplyEnabled ? 'bg-indigo-600' : 'bg-zinc-200'}`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${autoReplyEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                </div>

                <div className="space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className={`p-4 rounded-xl border flex items-center gap-4 transition-all ${configStatus.google ? 'bg-emerald-50 border-emerald-100' : 'bg-amber-50 border-amber-100'}`}>
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${configStatus.google ? 'bg-emerald-500' : 'bg-amber-500'}`}>
                        <Globe className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <h4 className={`text-sm font-bold ${configStatus.google ? 'text-emerald-900' : 'text-amber-900'}`}>Google API</h4>
                        <p className={`text-[10px] mt-0.5 ${configStatus.google ? 'text-emerald-700' : 'text-amber-700'}`}>
                          {configStatus.google ? 'Configured successfully' : 'Missing Client ID/Secret'}
                        </p>
                      </div>
                    </div>
                    <div className={`p-4 rounded-xl border flex items-center gap-4 transition-all ${configStatus.facebook ? 'bg-emerald-50 border-emerald-100' : 'bg-amber-50 border-amber-100'}`}>
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${configStatus.facebook ? 'bg-emerald-500' : 'bg-amber-500'}`}>
                        <Globe className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <h4 className={`text-sm font-bold ${configStatus.facebook ? 'text-emerald-900' : 'text-amber-900'}`}>Facebook API</h4>
                        <p className={`text-[10px] mt-0.5 ${configStatus.facebook ? 'text-emerald-700' : 'text-amber-700'}`}>
                          {configStatus.facebook ? 'Configured successfully' : 'Missing Client ID/Secret'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 bg-indigo-50 rounded-xl border border-indigo-100 flex gap-4">
                    <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-indigo-900">Human-in-the-loop enabled</h4>
                      <p className="text-xs text-indigo-700 mt-1">AI will generate drafts and wait for your approval before posting to live platforms.</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div>
                      <label className="block text-sm font-semibold text-zinc-700 mb-2">Reply Delay (Minutes)</label>
                      <p className="text-xs text-zinc-500 mb-4">Wait time before AI posts a response to make it look more natural.</p>
                      <div className="flex items-center gap-4">
                        <input 
                          type="range" 
                          min="1" 
                          max="1440" 
                          value={autoReplyDelay}
                          onChange={(e) => setAutoReplyDelay(parseInt(e.target.value))}
                          onMouseUp={() => handleUpdateSetting('auto_reply_delay', autoReplyDelay.toString())}
                          className="flex-1 h-2 bg-zinc-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                        />
                        <span className="text-sm font-bold text-zinc-900 w-16 text-right">{autoReplyDelay}m</span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-zinc-700 mb-2">Active Platforms</label>
                      <p className="text-xs text-zinc-500 mb-4">Select which platforms should use auto-reply.</p>
                      <div className="flex flex-wrap gap-2">
                        {PLATFORMS.map(p => {
                          const isSelected = selectedAutoReplyPlatforms.includes(p.id);
                          return (
                            <button
                              key={p.id}
                              onClick={() => {
                                const next = isSelected 
                                  ? selectedAutoReplyPlatforms.filter(id => id !== p.id)
                                  : [...selectedAutoReplyPlatforms, p.id];
                                setSelectedAutoReplyPlatforms(next);
                                handleUpdateSetting('auto_reply_platforms', JSON.stringify(next));
                              }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${isSelected ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-zinc-200 text-zinc-600 hover:border-zinc-300'}`}
                            >
                              {p.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-indigo-900 rounded-2xl p-8 text-white relative overflow-hidden">
                <div className="relative z-10">
                  <h3 className="text-xl font-bold mb-2">Unlock Global Auto-Posting</h3>
                  <p className="text-indigo-200 text-sm mb-6 max-w-md">Connect your Google My Business and Facebook accounts to enable real-time auto-posting across all locations.</p>
                  <div className="flex flex-wrap gap-4">
                    <button 
                      onClick={() => handleConnect('google')}
                      disabled={connectedPlatforms.includes('google')}
                      className={`px-6 py-3 rounded-xl font-bold text-sm transition-colors flex items-center gap-2 ${connectedPlatforms.includes('google') ? 'bg-emerald-500 text-white' : 'bg-white text-indigo-900 hover:bg-indigo-50'}`}
                    >
                      {connectedPlatforms.includes('google') ? (
                        <><Check className="w-4 h-4" /> Google Connected</>
                      ) : (
                        <><Plus className="w-4 h-4" /> Connect Google</>
                      )}
                    </button>
                    <button 
                      onClick={() => handleConnect('facebook')}
                      disabled={connectedPlatforms.includes('facebook')}
                      className={`px-6 py-3 rounded-xl font-bold text-sm transition-colors flex items-center gap-2 ${connectedPlatforms.includes('facebook') ? 'bg-emerald-500 text-white' : 'bg-white text-indigo-900 hover:bg-indigo-50'}`}
                    >
                      {connectedPlatforms.includes('facebook') ? (
                        <><Check className="w-4 h-4" /> Facebook Connected</>
                      ) : (
                        <><Plus className="w-4 h-4" /> Connect Facebook</>
                      )}
                    </button>
                  </div>
                </div>
                <Sparkles className="absolute -right-4 -bottom-4 w-32 h-32 text-white/10 rotate-12" />
              </div>

              {!configStatus.google && !configStatus.facebook && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 flex gap-4">
                  <div className="w-10 h-10 bg-amber-500 rounded-lg flex items-center justify-center shrink-0">
                    <Settings className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-amber-900">Setup Required</h4>
                    <p className="text-xs text-amber-700 mt-1 leading-relaxed">
                      To enable real OAuth connections, you must set <code className="bg-amber-100 px-1 rounded">GOOGLE_CLIENT_ID</code> and <code className="bg-amber-100 px-1 rounded">FACEBOOK_CLIENT_ID</code> in the AI Studio Secrets panel.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
