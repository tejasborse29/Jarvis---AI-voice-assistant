import React, { useState, useEffect, useRef } from 'react';

const ScreenCapture = ({ socket, roomId, username }) => {
  const [isCapturing, setIsCapturing] = useState(false);
  const [capturedStream, setCapturedStream] = useState(null);
  const [error, setError] = useState('');
  const [isSupported, setIsSupported] = useState(false);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const intervalRef = useRef(null);

  useEffect(() => {
    // Check for screen capture support
    if (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) {
      setIsSupported(true);
    }

    return () => {
      if (capturedStream) {
        capturedStream.getTracks().forEach(track => track.stop());
      }
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [capturedStream]);

  const startScreenCapture = async () => {
    try {
      setError('');
      
      // Request screen capture
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          mediaSource: 'screen',
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 15 }
        },
        audio: false
      });

      setCapturedStream(stream);
      setIsCapturing(true);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      // Start sending screen data to AI
      startScreenDataTransmission();

      // Handle stream end
      stream.getVideoTracks()[0].onended = () => {
        stopScreenCapture();
      };

    } catch (err) {
      console.error('Screen capture error:', err);
      setError('Failed to start screen capture. Please check permissions.');
    }
  };

  const stopScreenCapture = () => {
    if (capturedStream) {
      capturedStream.getTracks().forEach(track => track.stop());
      setCapturedStream(null);
    }
    setIsCapturing(false);
    
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    // Notify AI that screen capture stopped
    socket.emit('screen-capture-stopped', { roomId, username });
  };

  const startScreenDataTransmission = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    
    intervalRef.current = setInterval(() => {
      if (videoRef.current && videoRef.current.videoWidth > 0) {
        // Capture frame
        canvas.width = videoRef.current.videoWidth;
        canvas.height = videoRef.current.videoHeight;
        ctx.drawImage(videoRef.current, 0, 0);
        
        // Convert to base64
        const imageData = canvas.toDataURL('image/jpeg', 0.7);
        
        // Send to AI for analysis
        socket.emit('screen-data', {
          imageData,
          roomId,
          username,
          timestamp: Date.now()
        });
      }
    }, 2000); // Send every 2 seconds
  };

  const captureScreenshot = () => {
    if (videoRef.current && videoRef.current.videoWidth > 0) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      ctx.drawImage(videoRef.current, 0, 0);
      
      const imageData = canvas.toDataURL('image/png');
      
      // Send screenshot to AI
      socket.emit('screenshot-captured', {
        imageData,
        roomId,
        username,
        timestamp: Date.now()
      });
      
      return imageData;
    }
    return null;
  };

  if (!isSupported) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Screen Capture</h3>
        <div className="text-center py-8">
          <div className="text-red-500 mb-2">
            <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
          <p className="text-sm text-gray-600">
            Screen capture not supported in this browser
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Use Chrome, Firefox, or Edge for screen sharing
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200 bg-gray-50 rounded-t-lg">
        <h3 className="text-lg font-medium text-gray-900">AI Screen Analysis</h3>
        <p className="text-sm text-gray-600">Let AI see your screen for real-time assistance</p>
      </div>

      {/* Controls */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex space-x-2">
            {!isCapturing ? (
              <button
                onClick={startScreenCapture}
                className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 transition-colors flex items-center space-x-2"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" />
                </svg>
                <span>Start Screen Share</span>
              </button>
            ) : (
              <button
                onClick={stopScreenCapture}
                className="px-4 py-2 bg-red-500 text-white rounded-md hover:bg-red-600 transition-colors flex items-center space-x-2"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8 7a1 1 0 012 0v4a1 1 0 11-2 0V7zM12 9a1 1 0 10-2 0v2a1 1 0 102 0V9z" clipRule="evenodd" />
                </svg>
                <span>Stop Screen Share</span>
              </button>
            )}
            
            {isCapturing && (
              <button
                onClick={captureScreenshot}
                className="px-4 py-2 bg-green-500 text-white rounded-md hover:bg-green-600 transition-colors flex items-center space-x-2"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
                </svg>
                <span>Capture Screenshot</span>
              </button>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <div className={`w-3 h-3 rounded-full ${isCapturing ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`}></div>
            <span className="text-sm text-gray-600">
              {isCapturing ? 'AI Analyzing' : 'Inactive'}
            </span>
          </div>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="p-4 bg-red-50 border-l-4 border-red-400">
          <div className="flex">
            <div className="ml-3">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Screen Preview */}
      {isCapturing && (
        <div className="p-4">
          <div className="relative">
            <video
              ref={videoRef}
              autoPlay
              muted
              className="w-full max-h-64 object-contain border border-gray-300 rounded"
            />
            <div className="absolute top-2 right-2 bg-black bg-opacity-50 text-white text-xs px-2 py-1 rounded">
              AI View
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            AI can see your screen and provide real-time assistance
          </p>
        </div>
      )}

      {/* Hidden canvas for image processing */}
      <canvas ref={canvasRef} style={{ display: 'none' }} />

      {/* Instructions */}
      {!isCapturing && (
        <div className="p-4 bg-blue-50 rounded-b-lg">
          <div className="text-sm text-blue-800">
            <p className="font-medium mb-2">🚀 AI Screen Analysis Features:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>Real-time screen monitoring for AI assistance</li>
              <li>Context-aware suggestions based on your activity</li>
              <li>Code analysis and debugging help</li>
              <li>Design feedback and optimization tips</li>
              <li>Productivity insights and recommendations</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};

export default ScreenCapture;
