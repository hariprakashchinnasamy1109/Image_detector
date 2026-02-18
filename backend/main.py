"""
AI-Generated Image Detection Backend
FastAPI service for analyzing images using Gemini Vision AI via REST API
"""

from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from PIL import Image
from PIL.ExifTags import TAGS
import os
import uuid
import io
import tempfile
import shutil
import base64
import json
import requests
from datetime import datetime
from typing import Dict, Any, List
from pydantic import BaseModel, Field
from dotenv import load_dotenv
import hashlib
import numpy as np

# Load environment variables - try .env first, fallback to .env.example
if os.path.exists('.env'):
    load_dotenv()
else:
    load_dotenv('.env.example')

app = FastAPI(
    title="AI Image Detection API",
    description="API for detecting AI-generated images using Gemini Vision",
    version="1.0.0"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configuration
ALLOWED_EXTENSIONS = {'.jpg', '.jpeg', '.png'}
MAX_FILE_SIZE = 5 * 1024 * 1024  # 5MB
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"

# Result cache for consistent analysis of same images
analysis_cache = {}

# Pydantic models for standard schema
class VisualIndicator(BaseModel):
    description: str
    location: str = ""
    severity: str = "medium"  # low, medium, high

class CNNAnalysis(BaseModel):
    noise_pattern_score: float = Field(0, ge=0, le=100)
    texture_consistency_score: float = Field(0, ge=0, le=100)
    edge_artifact_score: float = Field(0, ge=0, le=100)
    color_distribution_score: float = Field(0, ge=0, le=100)
    overall_cnn_confidence: float = Field(0, ge=0, le=100)
    cnn_classification: str = "Unknown"

class AnalysisResult(BaseModel):
    classification: str = Field(..., description="AI-Generated or Real")
    confidence: float = Field(..., ge=0, le=100)
    visual_indicators: List[str]
    metadata_findings: List[str]
    final_reasoning: str
    gemini_raw_response: str = ""
    cnn_analysis: CNNAnalysis = None
    combined_confidence: float = Field(0, ge=0, le=100)

class StandardAnalysisOutput(BaseModel):
    status: str
    filename: str
    image_hash: str
    metadata: Dict[str, Any]
    analysis: AnalysisResult
    analysis_method: str = "gemini_cnn_hybrid"

class HealthResponse(BaseModel):
    status: str
    timestamp: str

# Utility functions
def validate_image(file: UploadFile) -> tuple[bool, str]:
    """Validate uploaded image file."""
    # Check file extension
    ext = os.path.splitext(file.filename.lower())[1]
    if ext not in ALLOWED_EXTENSIONS:
        return False, f"Invalid file format. Allowed: {', '.join(ALLOWED_EXTENSIONS)}"
    
    # Check content type
    allowed_mime_types = {'image/jpeg', 'image/jpg', 'image/png'}
    if file.content_type not in allowed_mime_types:
        return False, f"Invalid MIME type: {file.content_type}"
    
    return True, ""

def extract_metadata(image: Image.Image) -> Dict[str, Any]:
    """Extract EXIF metadata from image."""
    metadata = {
        "format": image.format,
        "mode": image.mode,
        "width": image.width,
        "height": image.height,
        "dpi": image.info.get('dpi', None),
        "exif": {}
    }
    
    # Extract EXIF data
    try:
        exif_data = image._getexif()
        if exif_data:
            for tag_id, value in exif_data.items():
                tag = TAGS.get(tag_id, tag_id)
                metadata["exif"][tag] = str(value)
                
                # Check for AI tool signatures
                if "software" in tag.lower():
                    software = str(value).lower()
                    ai_tools = ["stable diffusion", "midjourney", "dall-e", "ai", "generated"]
                    for tool in ai_tools:
                        if tool in software:
                            metadata["ai_signature_detected"] = tool
        else:
            metadata["exif_missing"] = True
    except Exception:
        metadata["exif_missing"] = True
    
    return metadata

def analyze_metadata_findings(metadata: Dict[str, Any]) -> List[str]:
    """Analyze metadata for suspicious indicators."""
    findings = []
    
    if metadata.get("exif_missing"):
        findings.append("No EXIF metadata found - common in AI-generated images")
    
    if metadata.get("ai_signature_detected"):
        findings.append(f"AI tool signature detected: {metadata['ai_signature_detected']}")
    
    # Check for unrealistic resolution
    width, height = metadata.get("width", 0), metadata.get("height", 0)
    if width > 0 and height > 0:
        mp = (width * height) / 1000000
        if mp > 50:
            findings.append(f"Unusually high resolution: {mp:.1f} MP")
    
    # Check DPI
    dpi = metadata.get("dpi")
    if dpi and dpi[0] < 72:
        findings.append(f"Low DPI detected: {dpi[0]} - may indicate upscaling")
    
    return findings

def cnn_based_analysis(image: Image.Image) -> Dict[str, Any]:
    """Enhanced CNN-based forensic analysis with multiple detection methods."""
    try:
        from scipy import ndimage
        from scipy.fftpack import fft2, fftshift, dct
        import numpy as np
        
        # Convert to numpy array
        img_array = np.array(image)
        gray = np.array(image.convert('L')).astype(float)
        h, w = gray.shape
        
        # 1. ENHANCED NOISE PATTERN ANALYSIS (Local Variance)
        # Real photos have variable noise, AI images have uniform noise
        noise_scores = []
        block_size = 32
        for i in range(0, h - block_size, block_size):
            for j in range(0, w - block_size, block_size):
                block = gray[i:i+block_size, j:j+block_size]
                # Use Laplacian for edge detection, then measure variance
                laplacian = ndimage.laplace(block)
                block_noise = np.var(laplacian)
                noise_scores.append(block_noise)
        
        noise_scores = np.array(noise_scores)
        noise_variance = np.var(noise_scores)
        noise_uniformity = np.std(noise_scores) / (np.mean(noise_scores) + 1e-8)
        
        # Scoring: Real images have higher variance in noise patterns
        if noise_variance > 5000 and noise_uniformity > 1.8:
            noise_score = 85
        elif noise_variance > 2000:
            noise_score = 70
        elif noise_variance < 500 or noise_uniformity < 0.8:
            noise_score = 25
        elif noise_variance < 1000:
            noise_score = 40
        else:
            noise_score = 55
        
        # 2. COMPRESSION ARTIFACT ANALYSIS (DCT Analysis)
        # AI images often have different compression patterns
        try:
            # Analyze 8x8 DCT blocks (JPEG standard)
            dct_scores = []
            for i in range(0, min(h, w) - 8, 8):
                for j in range(0, min(h, w) - 8, 8):
                    block = gray[i:i+8, j:j+8]
                    if block.shape == (8, 8):
                        dct_block = dct(dct(block.T, norm='ortho').T, norm='ortho')
                        # Check for quantization artifacts (common in AI images)
                        high_freq = np.sum(np.abs(dct_block[4:, 4:]))
                        dct_scores.append(high_freq)
            
            if len(dct_scores) > 0:
                dct_variance = np.var(dct_scores)
                # Real photos have more natural high-frequency content
                if dct_variance > 1000:
                    compression_score = 75
                elif dct_variance > 500:
                    compression_score = 60
                elif dct_variance < 200:
                    compression_score = 30
                else:
                    compression_score = 45
            else:
                compression_score = 50
        except:
            compression_score = 50
        
        # 3. ENHANCED FREQUENCY DOMAIN ANALYSIS (FFT)
        # Take multiple crops for better sampling
        crop_positions = [
            (0, 0),  # Top-left
            (h//2 - h//4, w//2 - w//4),  # Center
            (h - h//2, w - w//2),  # Bottom-right
        ]
        
        freq_scores = []
        for y, x in crop_positions:
            if y + h//2 <= h and x + w//2 <= w:
                crop = gray[y:y+h//2, x:x+w//2]
                if crop.size > 0:
                    fft = fft2(crop)
                    fft_shift = fftshift(fft)
                    magnitude = np.abs(fft_shift)
                    
                    # Check for grid artifacts (AI signature)
                    peak_threshold = np.percentile(magnitude, 99)
                    peaks = np.sum(magnitude > peak_threshold)
                    
                    # Check symmetry (AI images often too symmetric)
                    center_y, center_x = magnitude.shape[0]//2, magnitude.shape[1]//2
                    top_half = magnitude[:center_y, :]
                    bottom_half = magnitude[center_y:, :]
                    if top_half.shape[0] == bottom_half.shape[0]:
                        symmetry = np.corrcoef(
                            top_half.flatten()[:1000],
                            np.flipud(bottom_half).flatten()[:1000]
                        )[0, 1]
                        freq_scores.append((peaks, symmetry))
        
        if freq_scores:
            avg_peaks = np.mean([s[0] for s in freq_scores])
            avg_symmetry = np.mean([s[1] for s in freq_scores])
            
            # High peaks + high symmetry = AI
            if avg_peaks > 40 and avg_symmetry > 0.9:
                texture_score = 25
            elif avg_peaks < 15 and avg_symmetry < 0.7:
                texture_score = 80
            elif avg_peaks < 25:
                texture_score = 65
            else:
                texture_score = 45
        else:
            texture_score = 50
        
        # 4. ENHANCED EDGE ANALYSIS (Multi-scale)
        edges_x = ndimage.sobel(gray, axis=1)
        edges_y = ndimage.sobel(gray, axis=0)
        edge_magnitude = np.sqrt(edges_x**2 + edges_y**2)
        
        # Edge coherence analysis
        edge_local_var = ndimage.generic_filter(edge_magnitude, np.var, size=5)
        edge_coherence = np.mean(edge_local_var) / (np.var(edge_magnitude) + 1e-8)
        
        # Check for unnatural edge transitions (common in AI)
        edge_gradient = ndimage.gaussian_gradient_magnitude(gray, sigma=2)
        gradient_uniformity = np.std(edge_gradient) / (np.mean(edge_gradient) + 1e-8)
        
        if edge_coherence > 0.3 and gradient_uniformity < 1.2:
            edge_score = 30  # Too uniform, likely AI
        elif edge_coherence < 0.15 and gradient_uniformity > 2.5:
            edge_score = 85  # Natural variation, likely real
        elif gradient_uniformity > 1.8:
            edge_score = 70
        elif gradient_uniformity < 1.0:
            edge_score = 35
        else:
            edge_score = 50
        
        # 5. ENHANCED COLOR ANALYSIS
        total_peaks = None
        if len(img_array.shape) == 3:
            # Try to use skimage for LAB conversion, fallback to simple RGB
            try:
                from skimage.color import rgb2lab
                lab_image = rgb2lab(img_array)
                
                # Analyze color smoothness in different regions
                l_channel = lab_image[:,:,0]
                a_channel = lab_image[:,:,1]
                b_channel = lab_image[:,:,2]
                
                # Calculate local standard deviation (real photos have more local variation)
                l_std = ndimage.generic_filter(l_channel, np.std, size=7)
                l_variability = np.std(l_std)
                
                # Color histogram analysis
                def histogram_smoothness(channel):
                    hist, _ = np.histogram(channel.flatten(), bins=256, range=(-128, 128))
                    # Calculate number of significant peaks
                    from scipy.signal import find_peaks
                    peaks, _ = find_peaks(hist, height=np.max(hist)*0.1)
                    return len(peaks)
                
                a_peaks = histogram_smoothness(a_channel)
                b_peaks = histogram_smoothness(b_channel)
                
                # Real photos have more color peaks, AI tends to be smoother
                total_peaks = a_peaks + b_peaks
                
                if total_peaks > 40 and l_variability > 8:
                    color_score = 80
                elif total_peaks > 25 and l_variability > 5:
                    color_score = 65
                elif total_peaks < 15 or l_variability < 3:
                    color_score = 25
                elif total_peaks < 20:
                    color_score = 40
                else:
                    color_score = 50
            except:
                # Fallback to simple RGB analysis if skimage not available
                r_hist, _ = np.histogram(img_array[:,:,0].flatten(), bins=50)
                g_hist, _ = np.histogram(img_array[:,:,1].flatten(), bins=50)
                b_hist, _ = np.histogram(img_array[:,:,2].flatten(), bins=50)
                
                smoothness = np.mean([
                    np.sum(np.abs(np.diff(r_hist))),
                    np.sum(np.abs(np.diff(g_hist))),
                    np.sum(np.abs(np.diff(b_hist)))
                ]) / 50
                
                if smoothness > 20:
                    color_score = 75
                elif smoothness < 5:
                    color_score = 25
                else:
                    color_score = 50
        else:
            color_score = 50
        
        # 6. ERROR LEVEL ANALYSIS (ELA)
        try:
            from io import BytesIO
            buffer_low = BytesIO()
            image.save(buffer_low, format='JPEG', quality=75)
            buffer_low.seek(0)
            img_low = Image.open(buffer_low)
            
            diff = np.abs(img_array.astype(float) - np.array(img_low).astype(float))
            error_level = np.mean(diff)
            error_variance = np.var(diff)
            
            if error_variance > 500 and error_level > 20:
                ela_score = 70
            elif error_variance < 100:
                ela_score = 35
            else:
                ela_score = 50
        except:
            ela_score = 50
        
        # 7. BLUR DETECTION - AI images often have unnatural blur patterns
        try:
            laplacian_var = ndimage.laplace(gray)
            local_sharpness = ndimage.generic_filter(laplacian_var, np.var, size=15)
            sharpness_uniformity = np.std(local_sharpness) / (np.mean(local_sharpness) + 1e-8)
            
            if sharpness_uniformity > 2.0:
                blur_score = 80
            elif sharpness_uniformity < 0.8:
                blur_score = 25
            elif sharpness_uniformity > 1.5:
                blur_score = 65
            else:
                blur_score = 40
        except:
            blur_score = 50
        
        # 8. STATISTICAL MOMENTS ANALYSIS - Kurtosis and Skewness
        try:
            from scipy.stats import kurtosis, skew
            gray_kurtosis = kurtosis(gray.flatten())
            gray_skewness = skew(gray.flatten())
            
            if abs(gray_kurtosis - 3.0) > 0.5 or abs(gray_skewness) > 0.3:
                statistical_score = 75
            elif abs(gray_kurtosis - 3.0) < 0.2 and abs(gray_skewness) < 0.1:
                statistical_score = 30
            else:
                statistical_score = 50
        except:
            statistical_score = 50
        
        # 9. CHROMATIC ABERRATION ANALYSIS
        try:
            if len(img_array.shape) == 3:
                r = img_array[:,:,0].astype(float)
                g = img_array[:,:,1].astype(float)
                b = img_array[:,:,2].astype(float)
                
                r_edges = ndimage.sobel(r)
                b_edges = ndimage.sobel(b)
                
                edge_correlation = np.corrcoef(
                    np.abs(r_edges.flatten()[:5000]),
                    np.abs(b_edges.flatten()[:5000])
                )[0, 1]
                
                if edge_correlation < 0.85:
                    chromatic_score = 80
                elif edge_correlation > 0.95:
                    chromatic_score = 25
                else:
                    chromatic_score = 50
            else:
                chromatic_score = 50
        except:
            chromatic_score = 50
        
        # Calculate weighted overall score
        # Weights based on forensic importance
        weights = {
            'noise': 0.15,
            'texture': 0.15,
            'edge': 0.15,
            'color': 0.15,
            'compression': 0.08,
            'ela': 0.08,
            'blur': 0.08,
            'statistical': 0.08,
            'chromatic': 0.08
        }
        
        overall_score = (
            noise_score * weights['noise'] +
            texture_score * weights['texture'] +
            edge_score * weights['edge'] +
            color_score * weights['color'] +
            compression_score * weights['compression'] +
            ela_score * weights['ela'] +
            blur_score * weights['blur'] +
            statistical_score * weights['statistical'] +
            chromatic_score * weights['chromatic']
        )
        
        # Refined classification thresholds
        if overall_score >= 75:
            cnn_classification = "Real"
        elif overall_score <= 35:
            cnn_classification = "AI-Generated"
        elif overall_score <= 45:
            cnn_classification = "Likely AI-Generated"
        elif overall_score >= 65:
            cnn_classification = "Likely Real"
        else:
            cnn_classification = "Uncertain"
        
        return {
            "noise_pattern_score": round(noise_score, 1),
            "texture_consistency_score": round(texture_score, 1),
            "edge_artifact_score": round(edge_score, 1),
            "color_distribution_score": round(color_score, 1),
            "compression_score": round(compression_score, 1),
            "ela_score": round(ela_score, 1),
            "blur_score": round(blur_score, 1),
            "statistical_score": round(statistical_score, 1),
            "chromatic_score": round(chromatic_score, 1),
            "overall_cnn_confidence": round(overall_score, 1),
            "cnn_classification": cnn_classification,
            "analysis_details": {
                "noise_uniformity": round(float(noise_uniformity), 3),
                "texture_symmetry": round(float(avg_symmetry), 3) if freq_scores else None,
                "edge_coherence": round(float(edge_coherence), 3),
                "color_peaks": int(total_peaks) if total_peaks is not None else None,
                "forensic_techniques_used": [
                    "Local Noise Variance Analysis",
                    "DCT Compression Artifact Detection",
                    "FFT Frequency Domain Analysis",
                    "Multi-Scale Edge Coherence",
                    "LAB Color Space Histogram Analysis",
                    "Error Level Analysis (ELA)",
                    "Blur Pattern Detection",
                    "Statistical Moments (Kurtosis/Skewness)",
                    "Chromatic Aberration Analysis"
                ]
            }
        }
        
    except Exception as e:
        print(f"CNN analysis error: {e}")
        return {
            "noise_pattern_score": 50,
            "texture_consistency_score": 50,
            "edge_artifact_score": 50,
            "color_distribution_score": 50,
            "compression_score": 50,
            "ela_score": 50,
            "blur_score": 50,
            "statistical_score": 50,
            "chromatic_score": 50,
            "overall_cnn_confidence": 50,
            "cnn_classification": "Unknown",
            "analysis_details": {"error": str(e)}
        }

def get_gemini_analysis(image_path: str, metadata: Dict[str, Any]) -> Dict[str, Any]:
    """Get AI analysis from Gemini Vision model using REST API with optimized prompting."""
    if not GEMINI_API_KEY:
        return {
            "classification": "Error",
            "confidence": 0,
            "visual_indicators": ["API key not configured"],
            "metadata_findings": analyze_metadata_findings(metadata),
            "final_reasoning": "Gemini API key is not set. Please configure GEMINI_API_KEY in .env file."
        }
    
    try:
        # Read and encode image
        with open(image_path, 'rb') as img_file:
            image_data = base64.b64encode(img_file.read()).decode('utf-8')
        
        # Optimized system instruction for forensic analysis
        system_instruction = """You are a world-class digital forensics expert specializing in AI-generated image detection.

Your task: Analyze images and determine if they are AI-generated or authentic photographs.

Key Expertise Areas:
- Deepfake/synthetic media forensics
- GAN artifact detection (StyleGAN, ProGAN, etc.)
- Diffusion model fingerprints (Stable Diffusion, DALL-E, Midjourney)
- Traditional photography vs AI analysis
- EXIF metadata forensics

Analysis Principles:
1. Look for AI-specific artifacts: perfect symmetry, unnatural smoothness, repetitive patterns
2. Check for anatomical errors: hands, teeth, eyes, ears in human subjects
3. Examine lighting consistency and physics accuracy
4. Verify natural noise distribution vs uniform AI noise
5. Consider metadata absence as a strong AI indicator

Output must be precise, evidence-based, and actionable."""

        # Enhanced prompt with clearer forensic criteria
        analysis_prompt = f"""Analyze this image for AI generation indicators.

## IMAGE METADATA:
- Format: {metadata.get('format', 'Unknown')}
- Resolution: {metadata.get('width', 'Unknown')} x {metadata.get('height', 'Unknown')} pixels
- EXIF Data: {'Missing (High AI probability)' if metadata.get('exif_missing') else 'Present'}

## DETECTABLE AI ARTIFACTS (Check All That Apply):

**PERSON/HUMAN SUBJECTS:**
- Extra/missing fingers, fused fingers
- Asymmetric eyes, ears, nostrils
- Unnatural teeth blending or count
- Skin too smooth/perfect, pore-less
- Hair doesn't blend naturally with background
- Eye reflections inconsistent with light source

**NON-HUMAN IMAGES:**
- Perfect symmetry in natural objects
- Repetitive patterns/textures
- Objects bleeding into each other
- Impossible physics/geometry
- Unnatural edge sharpness
- Smooth color transitions where noise expected

**TECHNICAL INDICATORS:**
- Uniform noise across image (AI signature)
- Missing compression artifacts in high-detail areas
- Grid-like patterns in frequency domain
- EXIF metadata absent or suspicious

## REQUIRED OUTPUT (JSON ONLY):
```json
{{
    "classification": "AI-Generated" or "Real",
    "confidence": 0-100 number,
    "visual_indicators": [
        "Specific artifact 1 - location and what was found",
        "Specific artifact 2 - location and what was found",
        "Specific artifact 3 - location and what was found"
    ],
    "final_reasoning": "2-3 sentences explaining the key evidence. Focus on WHY this is AI or real. Mention specific artifacts found and their significance."
}}
```

## SCORING GUIDE:
- 90-100: Definitive (clear AI artifacts or perfect authenticity markers)
- 70-89: Likely (strong indicators present)
- 50-69: Uncertain (mixed signals or insufficient detail)

## RULES:
1. If EXIF is missing AND visual anomalies found = High AI probability
2. Perfect symmetry + uniform noise = Strong AI signal
3. Natural imperfections + consistent physics = Real photo
4. Provide only the reasoning text - no confidence scores in reasoning

Analyze now and return valid JSON."""

        # Prepare optimized request payload
        payload = {
            "systemInstruction": {
                "parts": [{"text": system_instruction}]
            },
            "contents": [{
                "role": "user",
                "parts": [
                    {"text": analysis_prompt},
                    {
                        "inline_data": {
                            "mime_type": "image/jpeg",
                            "data": image_data
                        }
                    }
                ]
            }],
            "generationConfig": {
                "temperature": 0.0,
                "topP": 0.9,
                "topK": 1,
                "maxOutputTokens": 2048,
                "responseMimeType": "text/plain"
            },
            "safetySettings": [
                {
                    "category": "HARM_CATEGORY_HARASSMENT",
                    "threshold": "BLOCK_NONE"
                },
                {
                    "category": "HARM_CATEGORY_HATE_SPEECH",
                    "threshold": "BLOCK_NONE"
                },
                {
                    "category": "HARM_CATEGORY_SEXUALLY_EXPLICIT",
                    "threshold": "BLOCK_NONE"
                },
                {
                    "category": "HARM_CATEGORY_DANGEROUS_CONTENT",
                    "threshold": "BLOCK_NONE"
                }
            ]
        }
        
        headers = {"Content-Type": "application/json"}
        url = f"{GEMINI_API_URL}?key={GEMINI_API_KEY}"
        
        response = requests.post(url, headers=headers, json=payload, timeout=120)
        response.raise_for_status()
        
        result_data = response.json()
        
        # Check for safety blocks
        if "promptFeedback" in result_data and "blockReason" in result_data["promptFeedback"]:
            return {
                "classification": "Error",
                "confidence": 0,
                "visual_indicators": [f"Content blocked: {result_data['promptFeedback']['blockReason']}"],
                "metadata_findings": analyze_metadata_findings(metadata),
                "final_reasoning": "Analysis blocked by safety filters. Try a different image."
            }
        
        # Extract text from response
        if "candidates" in result_data and len(result_data["candidates"]) > 0:
            candidate = result_data["candidates"][0]
            
            # Check finish reason
            finish_reason = candidate.get("finishReason", "")
            if finish_reason == "SAFETY":
                return {
                    "classification": "Error",
                    "confidence": 0,
                    "visual_indicators": ["Response blocked by safety settings"],
                    "metadata_findings": analyze_metadata_findings(metadata),
                    "final_reasoning": "AI analysis was blocked due to safety restrictions."
                }
            
            if "content" in candidate and "parts" in candidate["content"]:
                response_text = candidate["content"]["parts"][0].get("text", "")
                
                # Try multiple JSON extraction strategies
                result = None
                json_str = None
                
                # Strategy 1: Look for JSON in markdown code blocks with json label
                import re
                patterns = [
                    r'```json\s*\n?(.*?)\n?```',  # Markdown json block
                    r'```\s*\n?(\{.*?)\n?```',     # Generic markdown block
                    r'json\s*\{[\s\S]*"classification"[\s\S]*"confidence"[\s\S]*\}',  # json prefix + JSON
                    r'\{[\s\S]*"classification"[\s\S]*"confidence"[\s\S]*"visual_indicators"[\s\S]*\}',  # Raw JSON
                ]
                
                for pattern in patterns:
                    match = re.search(pattern, response_text, re.DOTALL | re.IGNORECASE)
                    if match:
                        try:
                            json_str = match.group(1) if match.groups() else match.group(0)
                            # Clean up 'json' prefix if present
                            json_str = re.sub(r'^json\s*', '', json_str, flags=re.IGNORECASE).strip()
                            result = json.loads(json_str)
                            break
                        except json.JSONDecodeError:
                            continue
                
                # If we got a valid result, process it
                if result:
                    result["metadata_findings"] = analyze_metadata_findings(metadata)
                    
                    # Ensure all required fields exist
                    if "classification" not in result:
                        result["classification"] = "Unknown"
                    if "confidence" not in result or not isinstance(result["confidence"], (int, float)):
                        result["confidence"] = 75
                    if "visual_indicators" not in result or not isinstance(result["visual_indicators"], list):
                        result["visual_indicators"] = ["See detailed reasoning"]
                    
                    # Extract final_reasoning - handle both parsed value and raw text
                    if "final_reasoning" not in result:
                        # Try to extract from the raw response using regex
                        reasoning_match = re.search(r'"final_reasoning"\s*:\s*"([\s\S]*?)"\s*[,}]', response_text)
                        if reasoning_match:
                            # Clean up escaped characters
                            reasoning_text = reasoning_match.group(1)
                            reasoning_text = reasoning_text.replace('\\n', '\n')
                            reasoning_text = reasoning_text.replace('\\"', '"')
                            reasoning_text = reasoning_text.replace('\\', '')
                            result["final_reasoning"] = reasoning_text
                        else:
                            result["final_reasoning"] = response_text[:500]
                    else:
                        # Clean up any escaped characters in the existing final_reasoning
                        if isinstance(result["final_reasoning"], str):
                            result["final_reasoning"] = result["final_reasoning"].replace('\\n', '\n').replace('\\"', '"').replace('\\', '')
                    
                    # Store raw response separately
                    result["gemini_raw_response"] = response_text
                        
                    return result
                
                # Strategy 3: Extract indicators from text if JSON parsing fails
                # Look for bullet points or numbered lists in the response
                indicators = []
                
                # Look for lines starting with -, •, or numbers followed by .
                bullet_pattern = r'(?:^|\n)[\s]*[-•\*][\s]+([^\n]+)'
                numbered_pattern = r'(?:^|\n)[\s]*\d+[\.\)][\s]+([^\n]+)'
                
                bullets = re.findall(bullet_pattern, response_text)
                numbers = re.findall(numbered_pattern, response_text)
                
                # Combine findings
                all_indicators = bullets + numbers
                if all_indicators:
                    indicators = all_indicators[:5]  # Take first 5
                else:
                    # Split by newlines and take non-empty lines as indicators
                    lines = [line.strip() for line in response_text.split('\n') if line.strip() and len(line.strip()) > 20]
                    indicators = lines[:3] if lines else ["Analysis completed - see reasoning"]
                
                # Extract classification from text
                text_lower = response_text.lower()
                if "ai-generated" in text_lower or "ai generated" in text_lower or "synthetic" in text_lower:
                    classification = "AI-Generated"
                    confidence = 85
                elif "authentic" in text_lower or "genuine" in text_lower or "real photograph" in text_lower:
                    classification = "Real"
                    confidence = 85
                else:
                    classification = "Uncertain"
                    confidence = 60
                
                # Extract reasoning - look for sections like "Conclusion", "Reasoning", "Analysis"
                reasoning = response_text
                for header in ["Conclusion:", "Reasoning:", "Analysis:", "Summary:"]:
                    if header in response_text:
                        parts = response_text.split(header)
                        if len(parts) > 1:
                            reasoning = header + parts[1]
                            break
                
                return {
                    "classification": classification,
                    "confidence": confidence,
                    "visual_indicators": indicators,
                    "metadata_findings": analyze_metadata_findings(metadata),
                    "final_reasoning": reasoning[:1500]
                }
        
        return {
            "classification": "Error",
            "confidence": 0,
            "visual_indicators": ["Empty API response"],
            "metadata_findings": analyze_metadata_findings(metadata),
            "final_reasoning": "Gemini API returned empty or malformed response"
        }
        
    except requests.exceptions.Timeout:
        return {
            "classification": "Error",
            "confidence": 0,
            "visual_indicators": ["Analysis timeout"],
            "metadata_findings": analyze_metadata_findings(metadata),
            "final_reasoning": "Gemini API analysis timed out. The image may be too complex or large."
        }
    except requests.exceptions.RequestException as e:
        return {
            "classification": "Error",
            "confidence": 0,
            "visual_indicators": [f"API request failed: {str(e)}"],
            "metadata_findings": analyze_metadata_findings(metadata),
            "final_reasoning": f"Failed to connect to Gemini API: {str(e)}"
        }
    except Exception as e:
        return {
            "classification": "Error",
            "confidence": 0,
            "visual_indicators": [f"Analysis error: {str(e)}"],
            "metadata_findings": analyze_metadata_findings(metadata),
            "final_reasoning": f"Error during analysis: {str(e)}"
        }

# API Endpoints
@app.get("/health", response_model=HealthResponse)
async def health_check():
    """Health check endpoint."""
    return HealthResponse(
        status="healthy",
        timestamp=datetime.utcnow().isoformat()
    )

@app.post("/upload-image")
async def upload_image(file: UploadFile = File(...)):
    """Upload and validate image."""
    # Validate
    is_valid, error_msg = validate_image(file)
    if not is_valid:
        raise HTTPException(status_code=400, detail=error_msg)
    
    # Check file size
    contents = await file.read()
    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File size exceeds 5MB limit")
    
    # Verify image is not corrupted
    try:
        image = Image.open(io.BytesIO(contents))
        image.verify()
    except Exception:
        raise HTTPException(status_code=400, detail="Corrupted or invalid image file")
    
    # Re-open for actual processing (verify() closes the file)
    image = Image.open(io.BytesIO(contents))
    
    return JSONResponse(content={
        "status": "success",
        "filename": file.filename,
        "size": len(contents),
        "format": image.format,
        "dimensions": f"{image.width}x{image.height}"
    })

@app.post("/analyze-image")
async def analyze_image(file: UploadFile = File(...)):
    """Analyze image for AI generation - always fresh analysis."""
    # Validate
    is_valid, error_msg = validate_image(file)
    if not is_valid:
        raise HTTPException(status_code=400, detail=error_msg)
    
    # Read file contents
    contents = await file.read()
    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File size exceeds 5MB limit")
    
    # Verify and open image
    try:
        image = Image.open(io.BytesIO(contents))
        image.verify()
        image = Image.open(io.BytesIO(contents))
    except Exception:
        raise HTTPException(status_code=400, detail="Corrupted or invalid image file")
    
    # Create temporary directory
    temp_dir = tempfile.mkdtemp()
    temp_path = None
    
    try:
        # Save to temporary file with UUID
        file_id = str(uuid.uuid4())
        ext = os.path.splitext(file.filename.lower())[1]
        temp_path = os.path.join(temp_dir, f"{file_id}{ext}")
        
        # Convert RGBA to RGB if necessary (for PNG with transparency)
        if image.mode == 'RGBA':
            rgb_image = Image.new('RGB', image.size, (255, 255, 255))
            rgb_image.paste(image, mask=image.split()[3])
            image = rgb_image
        elif image.mode != 'RGB':
            image = image.convert('RGB')
        
        image.save(temp_path, quality=95)
        
        # Extract metadata
        metadata = extract_metadata(image)
        
        # Run CNN-based analysis
        cnn_analysis = cnn_based_analysis(image)
        
        # Get Gemini analysis
        gemini_analysis = get_gemini_analysis(temp_path, metadata)
        
        # Combine analyses for final result
        # Weight: Gemini 70%, CNN 30%
        gemini_confidence = gemini_analysis.get("confidence", 50)
        gemini_classification = gemini_analysis.get("classification", "Uncertain")
        cnn_confidence = cnn_analysis.get("overall_cnn_confidence", 50)
        cnn_classification = cnn_analysis.get("cnn_classification", "Uncertain")
        
        # Calculate combined confidence
        combined_confidence = round((gemini_confidence * 0.7) + (cnn_confidence * 0.3), 1)
        
        # Determine final classification - prefer Gemini when both agree or Gemini is certain
        if gemini_classification == cnn_classification and gemini_classification != "Uncertain":
            final_classification = gemini_classification
        elif gemini_classification != "Uncertain":
            # Prefer Gemini when it has a definitive answer
            final_classification = gemini_classification
        elif cnn_classification != "Uncertain":
            final_classification = cnn_classification
        else:
            final_classification = "Uncertain"
        
        # Build final analysis result with all model outputs visible
        analysis = {
            "classification": final_classification,
            "confidence": combined_confidence,
            "visual_indicators": gemini_analysis.get("visual_indicators", []),
            "metadata_findings": gemini_analysis.get("metadata_findings", []),
            "final_reasoning": gemini_analysis.get("final_reasoning", ""),
            "gemini_classification": gemini_classification,
            "gemini_confidence": gemini_confidence,
            "cnn_classification": cnn_classification,
            "cnn_confidence": cnn_confidence,
            "cnn_analysis": cnn_analysis
        }
        
        # Prepare standard output
        response_data = {
            "status": "success",
            "filename": file.filename,
            "metadata": {
                "format": metadata.get("format"),
                "dimensions": f"{metadata.get('width')}x{metadata.get('height')}",
                "dpi": metadata.get("dpi"),
                "exif_present": not metadata.get("exif_missing", False)
            },
            "analysis": analysis,
            "analysis_method": "gemini_cnn_hybrid"
        }
        
        return JSONResponse(content=response_data)
        
    finally:
        # Cleanup temporary files
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)
        if os.path.exists(temp_dir):
            shutil.rmtree(temp_dir, ignore_errors=True)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
