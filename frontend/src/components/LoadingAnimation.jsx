import { motion } from 'framer-motion'
import { Scan, Cpu, Brain, Search } from 'lucide-react'

const steps = [
  { icon: Scan, text: 'Scanning image...', color: 'from-accent-purple' },
  { icon: Search, text: 'Extracting metadata...', color: 'from-accent-blue' },
  { icon: Brain, text: 'AI analysis in progress...', color: 'from-accent-cyan' },
  { icon: Cpu, text: 'Generating results...', color: 'from-accent-green' },
]

export default function LoadingAnimation({ preview }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="mt-8 glass-card p-8"
    >
      <div className="flex flex-col items-center">
        {/* Animated Scanner */}
        <div className="relative w-full max-w-md h-48 mb-8 rounded-xl overflow-hidden bg-dark-900">
          {/* Background Image with Low Opacity */}
          {preview && (
            <div className="absolute inset-0 z-0">
              <img
                src={preview}
                alt="Scanning"
                className="w-full h-full object-cover opacity-20"
              />
              <div className="absolute inset-0 bg-dark-900/40" />
            </div>
          )}
          
          {/* Grid Pattern */}
          <div 
            className="absolute inset-0 opacity-20 z-10"
            style={{
              backgroundImage: `
                linear-gradient(rgba(139, 92, 246, 0.3) 1px, transparent 1px),
                linear-gradient(90deg, rgba(139, 92, 246, 0.3) 1px, transparent 1px)
              `,
              backgroundSize: '20px 20px'
            }}
          />
          
          {/* Scanning Line */}
          <motion.div
            animate={{
              top: ['0%', '100%', '0%'],
            }}
            transition={{
              duration: 3,
              repeat: Infinity,
              ease: 'linear',
            }}
            className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-accent-purple to-transparent shadow-lg z-20"
            style={{
              boxShadow: '0 0 20px rgba(139, 92, 246, 0.8)',
            }}
          />

          {/* Scanning Glow */}
          <motion.div
            animate={{
              opacity: [0.3, 0.6, 0.3],
            }}
            transition={{
              duration: 2,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className="absolute inset-0 bg-gradient-to-b from-accent-purple/10 via-transparent to-accent-purple/10 z-10"
          />

          {/* Corner Markers */}
          <div className="absolute top-2 left-2 w-4 h-4 border-l-2 border-t-2 border-accent-purple z-20" />
          <div className="absolute top-2 right-2 w-4 h-4 border-r-2 border-t-2 border-accent-purple z-20" />
          <div className="absolute bottom-2 left-2 w-4 h-4 border-l-2 border-b-2 border-accent-purple z-20" />
          <div className="absolute bottom-2 right-2 w-4 h-4 border-r-2 border-b-2 border-accent-purple z-20" />
        </div>

        {/* Progress Steps */}
        <div className="flex flex-col gap-3 w-full max-w-sm">
          {steps.map((step, index) => (
            <motion.div
              key={step.text}
              initial={{ opacity: 0, x: -20 }}
              animate={{ 
                opacity: 1, 
                x: 0,
              }}
              transition={{ delay: index * 0.5 }}
              className="flex items-center gap-3"
            >
              <motion.div
                animate={{
                  scale: [1, 1.2, 1],
                  opacity: [0.5, 1, 0.5],
                }}
                transition={{
                  duration: 1.5,
                  repeat: Infinity,
                  delay: index * 0.3,
                }}
                className={`w-8 h-8 rounded-lg bg-gradient-to-br ${step.color} to-transparent flex items-center justify-center`}
              >
                <step.icon className="w-4 h-4 text-white" />
              </motion.div>
              <span className="text-sm text-gray-400">{step.text}</span>
              {index < 3 && (
                <motion.div
                  animate={{
                    width: ['0%', '100%'],
                  }}
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    delay: index * 0.5,
                  }}
                  className="flex-1 h-0.5 bg-gradient-to-r from-accent-purple to-accent-blue ml-2"
                />
              )}
            </motion.div>
          ))}
        </div>

        {/* Loading Text */}
        <motion.p
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="mt-6 text-sm text-gray-500"
        >
          This may take a few moments...
        </motion.p>
      </div>
    </motion.div>
  )
}
