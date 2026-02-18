import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Shield, Upload, Sparkles, FileImage, AlertCircle } from 'lucide-react'
import UploadZone from './components/UploadZone'
import AnalysisResult from './components/AnalysisResult'
import LoadingAnimation from './components/LoadingAnimation'
import axios from 'axios'

const API_URL = 'http://localhost:8000'

function App() {
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)

  const handleFileSelect = (selectedFile) => {
    if (selectedFile) {
      setFile(selectedFile)
      const reader = new FileReader()
      reader.onloadend = () => setPreview(reader.result)
      reader.readAsDataURL(selectedFile)
      setResult(null)
      setError(null)
    }
  }

  const handleAnalyze = async () => {
    if (!file) return

    setIsAnalyzing(true)
    setError(null)

    const formData = new FormData()
    formData.append('file', file)

    try {
      const response = await axios.post(`${API_URL}/analyze-image`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      setResult(response.data)
    } catch (err) {
      setError(err.response?.data?.detail || 'Analysis failed. Please try again.')
    } finally {
      setIsAnalyzing(false)
    }
  }

  const handleReset = () => {
    setFile(null)
    setPreview(null)
    setResult(null)
    setError(null)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-dark-900 via-dark-800 to-dark-700">
      {/* Header */}
      <motion.header 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full py-6 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-accent-purple to-accent-blue flex items-center justify-center">
              <Shield className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-xl font-bold gradient-text">VERITS-X</h1>
          </div>
          <div className="flex items-center gap-2 text-sm text-gray-400">
            <Sparkles className="w-4 h-4" />
            <span>Generative Image Analysis Engine</span>
          </div>
        </div>
      </motion.header>

      {/* Main Content */}
      <main className="px-4 sm:px-6 lg:px-8 pb-12">
        <div className="max-w-4xl mx-auto">
          {/* Hero Section */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-center mb-12"
          >
            <h2 className="text-4xl sm:text-5xl font-bold mb-4">
              <span className="gradient-text">Detect AI-Generated Images</span>
            </h2>
            <p className="text-gray-400 text-lg max-w-2xl mx-auto">
              Upload an image to analyze whether it's AI-generated or real. 
              Our advanced AI examines visual patterns, metadata, and artifacts.
            </p>
          </motion.div>

          {/* Upload Section */}
          <AnimatePresence mode="wait">
            {!result ? (
              <motion.div
                key="upload"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ delay: 0.2 }}
              >
                {!file ? (
                  <UploadZone onFileSelect={handleFileSelect} />
                ) : (
                  <div className="glass-card p-8">
                    <div className="flex flex-col items-center">
                      {/* Image Preview */}
                      <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="relative mb-6"
                      >
                        <img
                          src={preview}
                          alt="Preview"
                          className="max-w-full max-h-80 rounded-xl shadow-2xl"
                        />
                        <div className="absolute inset-0 rounded-xl ring-1 ring-white/10" />
                      </motion.div>

                      {/* File Info */}
                      <div className="flex items-center gap-2 text-gray-400 mb-6">
                        <FileImage className="w-4 h-4" />
                        <span className="text-sm">{file.name}</span>
                        <span className="text-xs">({(file.size / 1024 / 1024).toFixed(2)} MB)</span>
                      </div>

                      {/* Error Message */}
                      {error && (
                        <motion.div
                          initial={{ opacity: 0, y: -10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="flex items-center gap-2 text-red-400 mb-6 p-3 rounded-lg bg-red-500/10"
                        >
                          <AlertCircle className="w-5 h-5" />
                          <span>{error}</span>
                        </motion.div>
                      )}

                      {/* Action Buttons */}
                      <div className="flex gap-4">
                        <button
                          onClick={handleReset}
                          className="btn-secondary px-6 py-3 rounded-xl font-medium"
                        >
                          Choose Different Image
                        </button>
                        <button
                          onClick={handleAnalyze}
                          disabled={isAnalyzing}
                          className="btn-primary px-8 py-3 rounded-xl font-medium text-white flex items-center gap-2 disabled:opacity-50"
                        >
                          {isAnalyzing ? (
                            <>
                              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                              Analyzing...
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-5 h-5" />
                              Analyze Image
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Loading Animation */}
                {isAnalyzing && <LoadingAnimation preview={preview} />}
              </motion.div>
            ) : (
              <motion.div
                key="result"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
              >
                <AnalysisResult result={result} preview={preview} onReset={handleReset} />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Features Section */}
          {!result && !file && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="mt-16 grid grid-cols-1 sm:grid-cols-3 gap-6"
            >
              {[
                { icon: Shield, title: 'Advanced Detection', desc: 'AI-powered analysis of visual patterns' },
                { icon: Upload, title: 'Easy Upload', desc: 'Drag & drop or click to upload images' },
                { icon: FileImage, title: 'Metadata Analysis', desc: 'EXIF data inspection for authenticity' }
              ].map((feature, index) => (
                <motion.div
                  key={feature.title}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 + index * 0.1 }}
                  className="glass-card glass-card-hover p-6 text-center"
                >
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-accent-purple/20 to-accent-blue/20 flex items-center justify-center mx-auto mb-4">
                    <feature.icon className="w-6 h-6 text-accent-purple" />
                  </div>
                  <h3 className="font-semibold mb-2">{feature.title}</h3>
                  <p className="text-sm text-gray-400">{feature.desc}</p>
                </motion.div>
              ))}
            </motion.div>
          )}
        </div>
      </main>
    </div>
  )
}

export default App
