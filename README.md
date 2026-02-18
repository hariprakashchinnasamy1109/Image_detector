# AI-Generated Image Detection

A modern web application for detecting AI-generated images using Google's Gemini Vision AI model. Built with FastAPI backend and React frontend.

## Features

- **AI-Powered Analysis**: Uses Gemini 1.5 Pro Vision model for accurate detection
- **Metadata Extraction**: Analyzes EXIF data for suspicious indicators
- **Drag & Drop Upload**: Easy image upload with real-time validation
- **Dark Mode UI**: Modern glassmorphism design with gradient accents
- **Animated Interface**: Smooth animations using Framer Motion
- **Downloadable Reports**: Export analysis results as JSON

## Technology Stack

### Backend
- Python 3.8+
- FastAPI
- Google Generative AI (Gemini)
- Pillow (Image Processing)

### Frontend
- React 18
- Vite
- Tailwind CSS
- Framer Motion
- Lucide React Icons

## Quick Start

### Prerequisites
- Python 3.8 or higher
- Node.js 16 or higher
- Google AI API Key ([Get one here](https://makersuite.google.com/app/apikey))

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Create a virtual environment and activate it:
```bash
python -m venv venv
# On Windows:
venv\Scripts\activate
# On macOS/Linux:
source venv/bin/activate
```

3. Install dependencies:
```bash
pip install -r requirements.txt
```

4. Create a `.env` file:
```bash
copy .env.example .env
GEMINI_API_KEY=""
```

5. Add your Gemini API key to the `.env` file:

GEMINI_API_KEY=your_api_key_here
```

6. Start the backend server:
```bash
python main.py
```

The backend will run at `http://localhost:8000`

### Frontend Setup

1. Navigate to the frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

The frontend will run at `http://localhost:3000`

## Usage

1. Open your browser and go to `http://localhost:3000`
2. Drag and drop an image or click to browse
3. Click "Analyze Image" to start the detection
4. View the detailed analysis results including:
   - Classification (AI-Generated or Real)
   - Confidence score
   - Visual indicators
   - Metadata findings
   - AI reasoning

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Health check |
| `/upload-image` | POST | Validate image upload |
| `/analyze-image` | POST | Full analysis with Gemini AI |

## Project Structure

```
ai-image-detection/
├── backend/
│   ├── main.py              # FastAPI application
│   ├── requirements.txt     # Python dependencies
│   ├── .env.example         # Environment variables template
│   └── .gitignore          # Git ignore rules
├── frontend/
│   ├── src/
│   │   ├── components/      # React components
│   │   │   ├── UploadZone.jsx
│   │   │   ├── AnalysisResult.jsx
│   │   │   └── LoadingAnimation.jsx
│   │   ├── App.jsx         # Main application
│   │   ├── main.jsx        # Entry point
│   │   └── index.css       # Styles
│   ├── index.html          # HTML template
│   ├── package.json        # Node dependencies
│   ├── vite.config.js      # Vite configuration
│   ├── tailwind.config.js  # Tailwind configuration
│   └── postcss.config.js   # PostCSS configuration
└── README.md
```

## Configuration

### Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `GEMINI_API_KEY` | Google AI API key for Gemini | Yes |

### Validation Rules

- **Allowed formats**: JPG, JPEG, PNG
- **Maximum file size**: 5 MB
- **MIME type validation**: Enforced
- **File header validation**: Enforced

## Security & Privacy

- Images are stored temporarily using UUID-based filenames
- No permanent image storage
- Automatic cleanup after processing
- No user data retention

## Future Enhancements

- Video and deepfake detection
- AI model source attribution
- Batch image processing
- Browser extension
- Multi-model ensemble detection

## License

MIT License

## Acknowledgments

- Google Gemini AI for image analysis
- FastAPI for the robust backend framework
- React and Vite for the modern frontend
