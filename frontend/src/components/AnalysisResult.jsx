import { useState } from 'react'
import { motion } from 'framer-motion'
import { 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  FileImage, 
  Cpu, 
  ChevronDown, 
  ChevronUp,
  Download,
  RotateCcw,
  Info,
  Camera,
  Calendar,
  Maximize2,
  X
} from 'lucide-react'

export default function AnalysisResult({ result, preview, onReset }) {
  const [expandedSections, setExpandedSections] = useState({
    reasoning: true,
    metadata: false,
    visual: false,
    cnn: false
  })
  const [showImageModal, setShowImageModal] = useState(false)

  // Helper to clean up reasoning text - remove JSON code blocks and extract final_reasoning
  const cleanReasoning = (text) => {
    if (!text) return "No reasoning provided"
    
    let cleaned = text
    
    // Remove markdown code blocks
    cleaned = cleaned.replace(/```json[\s\S]*?```/g, '')
    cleaned = cleaned.replace(/```[\s\S]*?```/g, '')
    
    // Try to extract just the final_reasoning field
    const reasoningMatch = cleaned.match(/"final_reasoning"\s*:\s*"([\s\S]*?)"\s*(?:,\s*"|\}$)/)
    if (reasoningMatch) {
      cleaned = reasoningMatch[1]
    }
    
    // Try to parse as JSON and extract final_reasoning
    try {
      const trimmed = cleaned.trim()
      if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || 
          (trimmed.startsWith('"{') && trimmed.endsWith('}"'))) {
        let jsonStr = trimmed
        if (trimmed.startsWith('"{')) {
          jsonStr = JSON.parse(trimmed)
        }
        const parsed = JSON.parse(jsonStr)
        if (parsed.final_reasoning && typeof parsed.final_reasoning === 'string') {
          cleaned = parsed.final_reasoning
        }
      }
    } catch (e) {
      // Not valid JSON, continue with cleaned text
    }
    
    // Clean up escaped characters
    cleaned = cleaned
      .replace(/\\n/g, '\n')
      .replace(/\\"/g, '"')
      .replace(/\\'/g, "'")
      .replace(/\\/g, '')
    
    // Remove any remaining JSON-like structures
    cleaned = cleaned.replace(/\{[\s\S]*?\}/g, '')
    cleaned = cleaned.replace(/\[[\s\S]*?\]/g, '')
    
    // Remove lines containing scores or confidence
    const lines = cleaned.split('\n')
    const filteredLines = lines.filter(line => {
      const lower = line.toLowerCase()
      return !lower.includes('confidence') && 
             !lower.includes('score:') && 
             !lower.includes('score =') &&
             !lower.match(/\d+%/) &&
             !line.includes('"classification"') &&
             !line.includes('"visual_indicators"')
    })
    cleaned = filteredLines.join('\n')
    
    // Remove extra whitespace
    cleaned = cleaned.replace(/\n{3,}/g, '\n\n')
    
    return cleaned.trim() || "Analysis completed - see visual indicators for details."
  }

  // Helper to clean visual indicators
  const cleanIndicators = (indicators) => {
    if (!indicators || !Array.isArray(indicators)) return []
    
    return indicators.map(ind => {
      if (typeof ind === 'string') {
        // Remove JSON keys and brackets
        return ind
          .replace(/^"visual_indicators":\s*\[/, '')
          .replace(/^"classification":\s*"/, '')
          .replace(/^[\[\]\{\}",]+/, '')
          .replace(/"$/, '')
          .trim()
      }
      return ind
    }).filter(ind => ind && ind.length > 5 && !ind.includes('"'))
  }

  const toggleSection = (section) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }))
  }

  const { analysis, metadata: imageMeta, filename } = result
  const isAI = analysis.classification === 'AI-Generated'
  const confidence = analysis.confidence || 50
  const reasoningText = cleanReasoning(analysis.final_reasoning)
  const visualIndicators = cleanIndicators(analysis.visual_indicators)

  const getConfidenceColor = (score) => {
    if (score >= 80) return isAI ? 'text-red-400' : 'text-green-400'
    if (score >= 60) return 'text-yellow-400'
    return 'text-gray-400'
  }

  const getConfidenceBg = (score) => {
    if (score >= 80) return isAI ? 'from-red-500 to-red-600' : 'from-green-500 to-green-600'
    if (score >= 60) return 'from-yellow-500 to-yellow-600'
    return 'from-gray-500 to-gray-600'
  }

  const downloadReport = () => {
    const report = {
      filename,
      timestamp: new Date().toISOString(),
      analysis: result.analysis,
      metadata: result.metadata
    }
    
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ai-detection-report-${Date.now()}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      {/* Main Result Card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card p-8"
      >
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Image Preview */}
          <div className="lg:w-1/3">
            <motion.div
              whileHover={{ scale: 1.02 }}
              className="relative rounded-xl overflow-hidden cursor-pointer group"
              onClick={() => setShowImageModal(true)}
            >
              <img
                src={preview}
                alt="Analyzed"
                className="w-full aspect-square object-cover"
              />
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <Maximize2 className="w-8 h-8 text-white" />
              </div>
            </motion.div>
          </div>

          {/* Analysis Result */}
          <div className="lg:w-2/3 flex flex-col justify-center">
            {/* Classification Badge */}
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full mb-6 w-fit ${
                isAI 
                  ? 'bg-red-500/20 border border-red-500/30' 
                  : 'bg-green-500/20 border border-green-500/30'
              }`}
            >
              {isAI ? (
                <>
                  <XCircle className="w-5 h-5 text-red-400" />
                  <span className="font-semibold text-red-400">AI-Generated</span>
                </>
              ) : (
                <>
                  <CheckCircle className="w-5 h-5 text-green-400" />
                  <span className="font-semibold text-green-400">Real Image</span>
                </>
              )}
            </motion.div>

            {/* Confidence Score */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2">
                <span className="text-gray-400">Confidence Score</span>
                <span className={`text-2xl font-bold ${getConfidenceColor(confidence)}`}>
                  {confidence}%
                </span>
              </div>
              <div className="h-3 bg-dark-700 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${confidence}%` }}
                  transition={{ duration: 1, delay: 0.3 }}
                  className={`h-full bg-gradient-to-r ${getConfidenceBg(confidence)}`}
                />
              </div>
            </div>

            {/* Model Results Summary */}
            <div className="grid grid-cols-2 gap-3 mb-6">
              <div className="glass-card p-3 text-center">
                <p className="text-xs text-gray-500 mb-1">Generative AI Model</p>
                <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                  analysis.gemini_classification === 'AI-Generated' 
                    ? 'bg-red-500/20 text-red-400' 
                    : analysis.gemini_classification === 'Real'
                    ? 'bg-green-500/20 text-green-400'
                    : 'bg-yellow-500/20 text-yellow-400'
                }`}>
                  {analysis.gemini_classification === 'AI-Generated' ? (
                    <><XCircle className="w-3 h-3" /> AI-Generated</>
                  ) : analysis.gemini_classification === 'Real' ? (
                    <><CheckCircle className="w-3 h-3" /> Real</>
                  ) : (
                    'Uncertain'
                  )}
                </span>
                <p className="text-xs text-gray-500 mt-1">{analysis.gemini_confidence}% confidence</p>
              </div>
              <div className="glass-card p-3 text-center">
                <p className="text-xs text-gray-500 mb-1">CNN Analysis</p>
                <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                  analysis.cnn_classification === 'AI-Generated' 
                    ? 'bg-red-500/20 text-red-400' 
                    : analysis.cnn_classification === 'Real'
                    ? 'bg-green-500/20 text-green-400'
                    : 'bg-yellow-500/20 text-yellow-400'
                }`}>
                  {analysis.cnn_classification === 'AI-Generated' ? (
                    <><XCircle className="w-3 h-3" /> AI-Generated</>
                  ) : analysis.cnn_classification === 'Real' ? (
                    <><CheckCircle className="w-3 h-3" /> Real</>
                  ) : (
                    'Uncertain'
                  )}
                </span>
                <p className="text-xs text-gray-500 mt-1">{analysis.cnn_confidence}% confidence</p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3">
              <button
                onClick={downloadReport}
                className="btn-secondary px-4 py-2 rounded-lg text-sm flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Download Report
              </button>
              <button
                onClick={onReset}
                className="btn-primary px-4 py-2 rounded-lg text-sm text-white flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Analyze Another
              </button>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Detailed Analysis Sections */}
      <div className="space-y-4">
        {/* AI Reasoning */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="glass-card overflow-hidden"
        >
          <button
            onClick={() => toggleSection('reasoning')}
            className="w-full px-6 py-4 flex items-center justify-between hover:bg-white/5 transition-colors"
          >
            <div className="flex items-center gap-3">
              <Info className="w-5 h-5 text-accent-cyan" />
              <span className="font-semibold">AI Reasoning & Analysis</span>
            </div>
            {expandedSections.reasoning ? (
              <ChevronUp className="w-5 h-5 text-gray-400" />
            ) : (
              <ChevronDown className="w-5 h-5 text-gray-400" />
            )}
          </button>
          
          {expandedSections.reasoning && (
            <motion.div
              initial={{ height: 0 }}
              animate={{ height: 'auto' }}
              exit={{ height: 0 }}
              className="px-6 pb-6"
            >
              <p className="text-gray-300 leading-relaxed whitespace-pre-wrap">
                {reasoningText}
              </p>
            </motion.div>
          )}
        </motion.div>

        {/* Visual Indicators */}
        {visualIndicators && visualIndicators.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="glass-card overflow-hidden"
          >
            <button
              onClick={() => toggleSection('visual')}
              className="w-full px-6 py-4 flex items-center justify-between hover:bg-white/5 transition-colors"
            >
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-accent-purple" />
                <span className="font-semibold">Visual Indicators</span>
                <span className="text-xs bg-accent-purple/20 text-accent-purple px-2 py-1 rounded-full">
                  {visualIndicators.length}
                </span>
              </div>
              {expandedSections.visual ? (
                <ChevronUp className="w-5 h-5 text-gray-400" />
              ) : (
                <ChevronDown className="w-5 h-5 text-gray-400" />
              )}
            </button>
            
            {expandedSections.visual && (
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: 'auto' }}
                exit={{ height: 0 }}
                className="px-6 pb-6"
              >
                <ul className="space-y-3">
                  {visualIndicators.map((indicator, index) => (
                    <motion.li
                      key={index}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className={`flex items-start gap-3 p-3 rounded-lg ${isAI ? 'bg-red-500/10 border border-red-500/20' : 'bg-green-500/10 border border-green-500/20'}`}
                    >
                      <span className={`mt-0.5 font-bold ${isAI ? 'text-red-400' : 'text-green-400'}`}>{index + 1}.</span>
                      <span className="text-gray-300 leading-relaxed">{indicator}</span>
                    </motion.li>
                  ))}
                </ul>
              </motion.div>
            )}
          </motion.div>
        )}

        {/* CNN Analysis */}
        {analysis.cnn_analysis && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7 }}
            className="glass-card overflow-hidden"
          >
            <button
              onClick={() => toggleSection('cnn')}
              className="w-full px-6 py-4 flex items-center justify-between hover:bg-white/5 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Cpu className="w-5 h-5 text-accent-blue" />
                <span className="font-semibold">CNN Forensic Analysis</span>
                <span className={`text-xs px-2 py-1 rounded-full ${
                  analysis.cnn_analysis.cnn_classification === 'AI-Generated' 
                    ? 'bg-red-500/20 text-red-400' 
                    : analysis.cnn_analysis.cnn_classification === 'Real'
                    ? 'bg-green-500/20 text-green-400'
                    : 'bg-yellow-500/20 text-yellow-400'
                }`}>
                  {analysis.cnn_analysis.cnn_classification}
                </span>
              </div>
              {expandedSections.cnn ? (
                <ChevronUp className="w-5 h-5 text-gray-400" />
              ) : (
                <ChevronDown className="w-5 h-5 text-gray-400" />
              )}
            </button>
            
            {expandedSections.cnn && (
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: 'auto' }}
                exit={{ height: 0 }}
                className="px-6 pb-6"
              >
                {/* Overall CNN Confidence */}
                <div className="mb-4 p-3 rounded-lg bg-dark-800">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-gray-400">CNN Confidence Score</span>
                    <span className={`text-lg font-bold ${
                      analysis.cnn_analysis.overall_cnn_confidence >= 70 
                        ? 'text-green-400' 
                        : analysis.cnn_analysis.overall_cnn_confidence <= 40
                        ? 'text-red-400'
                        : 'text-yellow-400'
                    }`}>
                      {analysis.cnn_analysis.overall_cnn_confidence}%
                    </span>
                  </div>
                  <div className="h-2 bg-dark-700 rounded-full overflow-hidden">
                    <div 
                      className={`h-full rounded-full ${
                        analysis.cnn_analysis.overall_cnn_confidence >= 70 
                          ? 'bg-green-500' 
                          : analysis.cnn_analysis.overall_cnn_confidence <= 40
                          ? 'bg-red-500'
                          : 'bg-yellow-500'
                      }`}
                      style={{ width: `${analysis.cnn_analysis.overall_cnn_confidence}%` }}
                    />
                  </div>
                </div>

                {/* Forensic Interpretation */}
                <div className="mb-4 p-4 rounded-lg bg-dark-800 border border-dark-700">
                  <p className="text-xs text-gray-500 mb-2">Forensic Analysis Summary</p>
                  <p className="text-sm text-gray-300 leading-relaxed">
                    {(() => {
                      const cnn = analysis.cnn_analysis
                      const signals = []
                      
                      if (cnn.noise_pattern_score >= 70) signals.push("natural noise patterns")
                      else if (cnn.noise_pattern_score <= 40) signals.push("unnatural uniform noise")
                      
                      if (cnn.texture_consistency_score >= 70) signals.push("varied texture")
                      else if (cnn.texture_consistency_score <= 40) signals.push("repetitive AI textures")
                      
                      if (cnn.edge_artifact_score >= 70) signals.push("natural edge variation")
                      else if (cnn.edge_artifact_score <= 40) signals.push("suspicious edge uniformity")
                      
                      if (cnn.color_distribution_score >= 70) signals.push("rich color variation")
                      else if (cnn.color_distribution_score <= 40) signals.push("oversmoothed colors")
                      
                      if (cnn.compression_score >= 70) signals.push("natural compression artifacts")
                      else if (cnn.compression_score <= 40) signals.push("suspicious compression patterns")
                      
                      if (signals.length === 0) {
                        return "The image shows mixed forensic signals, making it difficult to definitively classify as AI or real."
                      }
                      
                      return `Detected ${signals.join(', ')}. ${cnn.overall_cnn_confidence >= 70 ? 'Strong indicators of an authentic photograph.' : cnn.overall_cnn_confidence <= 40 ? 'Multiple AI-generation signatures identified.' : 'Mixed signals require careful consideration.'}`
                    })()}
                  </p>
                </div>

                {/* Individual Scores */}
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: 'Noise Pattern', score: analysis.cnn_analysis.noise_pattern_score, desc: 'Higher = more natural' },
                    { label: 'Texture Consistency', score: analysis.cnn_analysis.texture_consistency_score, desc: 'Higher = less repetitive' },
                    { label: 'Edge Artifacts', score: analysis.cnn_analysis.edge_artifact_score, desc: 'Higher = more natural edges' },
                    { label: 'Color Distribution', score: analysis.cnn_analysis.color_distribution_score, desc: 'Higher = more variation' },
                    { label: 'Compression Artifacts', score: analysis.cnn_analysis.compression_score || 50, desc: 'Higher = natural compression' },
                    { label: 'Error Level Analysis', score: analysis.cnn_analysis.ela_score || 50, desc: 'Higher = consistent errors' },
                    { label: 'Blur Pattern', score: analysis.cnn_analysis.blur_score || 50, desc: 'Higher = natural blur' },
                    { label: 'Statistical Moments', score: analysis.cnn_analysis.statistical_score || 50, desc: 'Higher = natural distribution' },
                    { label: 'Chromatic Aberration', score: analysis.cnn_analysis.chromatic_score || 50, desc: 'Higher = lens aberrations present' },
                  ].map((item, index) => (
                    <div key={index} className="p-3 rounded-lg bg-dark-800">
                      <p className="text-xs text-gray-500 mb-1">{item.label}</p>
                      <div className="flex items-center justify-between mb-1">
                        <span className={`text-sm font-semibold ${
                          item.score >= 70 ? 'text-green-400' : item.score <= 40 ? 'text-red-400' : 'text-yellow-400'
                        }`}>
                          {item.score}%
                        </span>
                      </div>
                      <div className="h-1.5 bg-dark-700 rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full ${
                            item.score >= 70 ? 'bg-green-500' : item.score <= 40 ? 'bg-red-500' : 'bg-yellow-500'
                          }`}
                          style={{ width: `${item.score}%` }}
                        />
                      </div>
                      <p className="text-xs text-gray-600 mt-1">{item.desc}</p>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </motion.div>
        )}
        {/* Metadata Findings */}
        {analysis.metadata_findings && analysis.metadata_findings.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="glass-card overflow-hidden"
          >
            <button
              onClick={() => toggleSection('metadata')}
              className="w-full px-6 py-4 flex items-center justify-between hover:bg-white/5 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Camera className="w-5 h-5 text-accent-green" />
                <span className="font-semibold">Metadata Analysis</span>
                <span className="text-xs bg-accent-green/20 text-accent-green px-2 py-1 rounded-full">
                  {analysis.metadata_findings.length}
                </span>
              </div>
              {expandedSections.metadata ? (
                <ChevronUp className="w-5 h-5 text-gray-400" />
              ) : (
                <ChevronDown className="w-5 h-5 text-gray-400" />
              )}
            </button>
            
            {expandedSections.metadata && (
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: 'auto' }}
                exit={{ height: 0 }}
                className="px-6 pb-6"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <div className="flex items-center gap-3 p-3 rounded-lg bg-dark-800">
                    <Camera className="w-4 h-4 text-gray-400" />
                    <div>
                      <p className="text-xs text-gray-500">Dimensions</p>
                      <p className="text-sm">{imageMeta.dimensions}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 rounded-lg bg-dark-800">
                    <Calendar className="w-4 h-4 text-gray-400" />
                    <div>
                      <p className="text-xs text-gray-500">EXIF Data</p>
                      <p className="text-sm">{imageMeta.exif_present ? 'Present' : 'Missing'}</p>
                    </div>
                  </div>
                  {imageMeta.dpi && (
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-dark-800">
                      <FileImage className="w-4 h-4 text-gray-400" />
                      <div>
                        <p className="text-xs text-gray-500">DPI</p>
                        <p className="text-sm">{imageMeta.dpi[0]} x {imageMeta.dpi[1]}</p>
                      </div>
                    </div>
                  )}
                </div>
                
                <ul className="space-y-2">
                  {analysis.metadata_findings.map((finding, index) => (
                    <motion.li
                      key={index}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="flex items-start gap-2 text-gray-300"
                    >
                      <span className="text-accent-green mt-1">•</span>
                      <span>{finding}</span>
                    </motion.li>
                  ))}
                </ul>
              </motion.div>
            )}
          </motion.div>
        )}
      </div>

      {/* Image Modal */}
      {showImageModal && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setShowImageModal(false)}
        >
          <motion.div
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            className="relative max-w-4xl max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowImageModal(false)}
              className="absolute -top-12 right-0 p-2 text-white hover:bg-white/10 rounded-lg transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
            <img
              src={preview}
              alt="Full size"
              className="max-w-full max-h-[85vh] rounded-xl"
            />
          </motion.div>
        </motion.div>
      )}
    </div>
  )
}
