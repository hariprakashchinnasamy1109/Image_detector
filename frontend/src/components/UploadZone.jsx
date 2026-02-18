import { useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Upload, ImageIcon, FileImage } from 'lucide-react'

const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5MB
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png']
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png']

export default function UploadZone({ onFileSelect }) {
  const [isDragOver, setIsDragOver] = useState(false)
  const [error, setError] = useState(null)

  const validateFile = (file) => {
    // Check file type
    if (!ALLOWED_TYPES.includes(file.type)) {
      return 'Invalid file type. Please upload JPG, JPEG, or PNG files only.'
    }

    // Check extension
    const ext = file.name.toLowerCase().substring(file.name.lastIndexOf('.'))
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return 'Invalid file extension. Please upload JPG, JPEG, or PNG files only.'
    }

    // Check file size
    if (file.size > MAX_FILE_SIZE) {
      return 'File size exceeds 5MB limit. Please upload a smaller image.'
    }

    return null
  }

  const handleDragOver = useCallback((e) => {
    e.preventDefault()
    setIsDragOver(true)
  }, [])

  const handleDragLeave = useCallback((e) => {
    e.preventDefault()
    setIsDragOver(false)
  }, [])

  const handleDrop = useCallback((e) => {
    e.preventDefault()
    setIsDragOver(false)
    setError(null)

    const files = e.dataTransfer.files
    if (files.length > 0) {
      const file = files[0]
      const validationError = validateFile(file)
      
      if (validationError) {
        setError(validationError)
      } else {
        onFileSelect(file)
      }
    }
  }, [onFileSelect])

  const handleFileInput = useCallback((e) => {
    setError(null)
    const file = e.target.files[0]
    
    if (file) {
      const validationError = validateFile(file)
      
      if (validationError) {
        setError(validationError)
      } else {
        onFileSelect(file)
      }
    }
  }, [onFileSelect])

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="w-full"
    >
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`upload-zone rounded-2xl p-12 text-center cursor-pointer transition-all duration-300 ${
          isDragOver ? 'dragover' : ''
        }`}
      >
        <input
          type="file"
          accept=".jpg,.jpeg,.png,image/jpeg,image/png"
          onChange={handleFileInput}
          className="hidden"
          id="file-upload"
        />
        <label htmlFor="file-upload" className="cursor-pointer block">
          <motion.div
            animate={isDragOver ? { scale: 1.05 } : { scale: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
            className="flex flex-col items-center"
          >
            {/* Upload Icon */}
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-accent-purple/20 to-accent-blue/20 flex items-center justify-center mb-6 animate-glow-pulse">
              <Upload className="w-10 h-10 text-accent-purple" />
            </div>

            {/* Upload Text */}
            <h3 className="text-xl font-semibold mb-2">
              <span className="gradient-text">Drop your image here</span>
            </h3>
            <p className="text-gray-400 mb-4">
              or click to browse from your device
            </p>

            {/* File Requirements */}
            <div className="flex items-center gap-4 text-sm text-gray-500">
              <span className="flex items-center gap-1">
                <ImageIcon className="w-4 h-4" />
                JPG, JPEG, PNG
              </span>
              <span className="flex items-center gap-1">
                <FileImage className="w-4 h-4" />
                Max 5MB
              </span>
            </div>
          </motion.div>
        </label>
      </div>

      {/* Error Message */}
      {error && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-center"
        >
          {error}
        </motion.div>
      )}
    </motion.div>
  )
}
