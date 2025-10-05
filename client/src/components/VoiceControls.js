import React, { useState, useEffect, useRef } from 'react';

const VoiceControls = ({ onVoiceCommand, username, onStopSpeaking, jarvisSpeaking }) => {
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [recognitionError, setRecognitionError] = useState('');
  const [lastResponse, setLastResponse] = useState('');
  const [confidence, setConfidence] = useState(0);
  const [selectedLanguage, setSelectedLanguage] = useState('en-US');
  const recognitionRef = useRef(null);
  const synthesisRef = useRef(null);
  const timeoutRef = useRef(null);

  // Supported languages for multilingual JARVIS
  const supportedLanguages = [
    { code: 'en-US', name: 'English', flag: '🇺🇸' },
    { code: 'hi-IN', name: 'Hindi (हिंदी)', flag: '🇮🇳' },
    { code: 'mr-IN', name: 'Marathi (मराठी)', flag: '🇮🇳' }
  ];

  useEffect(() => {
    // Prevent re-initialization if already set up
    if (recognitionRef.current) {
      return;
    }
    
    // Check for Web Speech API support
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      setIsSupported(true);
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      
      // Optimize settings for multilingual speech detection
      recognitionRef.current.continuous = true;  // Keep listening for continuous speech
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = selectedLanguage; // Dynamic language support
      recognitionRef.current.maxAlternatives = 5;  // More alternatives for better accuracy
      
      // Remove service URI to use browser's default (more reliable)
      // Don't set custom serviceURI as it can cause network errors
      console.log('🎤 Initializing speech recognition with optimized settings');
      
      // Add audio settings for better microphone detection
      try {
        if ('webkitAudioContext' in window || 'AudioContext' in window) {
          console.log('🎤 Audio context available for enhanced detection');
        }
      } catch (error) {
        console.log('🎤 Using standard audio detection');
      }

      recognitionRef.current.onstart = () => {
        console.log('🎤 Jarvis listening...');
        setIsListening(true);
        setTranscript('');
        setRecognitionError('');
      };

      recognitionRef.current.onresult = (event) => {
        let finalTranscript = '';
        let interimTranscript = '';
        let confidence = 0;

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0].transcript;
          const resultConfidence = result[0].confidence || 0;
          
          if (result.isFinal) {
            finalTranscript += transcript;
            confidence = Math.max(confidence, resultConfidence);
          } else {
            interimTranscript += transcript;
          }
        }

        const currentTranscript = finalTranscript || interimTranscript;
        setTranscript(currentTranscript);
        setConfidence(confidence);
        
        console.log('🎤 Detected speech:', currentTranscript, 'Confidence:', confidence);
        
        // Process final results immediately with language detection
        if (finalTranscript && finalTranscript.trim().length > 0) {
          console.log('🌍 Processing multilingual command:', finalTranscript, 'Language:', selectedLanguage);
          
          // Stop listening immediately to prevent feedback
          setTimeout(() => {
            if (recognitionRef.current && isListening) {
              recognitionRef.current.stop();
            }
          }, 100);
          
          // Send command with explicit language context
          onVoiceCommand(`[LANG:${selectedLanguage}] ${finalTranscript.trim()}`);
        }
      };

      recognitionRef.current.onend = () => {
        console.log('🎤 Jarvis stopped listening');
        setIsListening(false);
        clearTimeout(timeoutRef.current);
        
        // If we have a transcript and recognition ended naturally, send it
        if (transcript.trim() && !recognitionError) {
          setTimeout(() => {
            console.log('🎤 Final command to Jarvis:', transcript);
            onVoiceCommand(transcript.trim());
          }, 200);
        }
      };

      recognitionRef.current.onerror = (event) => {
        console.error('🎤 Speech recognition error:', event.error);
        setIsListening(false);
        clearTimeout(timeoutRef.current);
        
        // Handle specific errors with better user feedback
        switch (event.error) {
          case 'network':
            console.log('🎤 Network error - retrying with browser defaults');
            setRecognitionError('Network issue. Retrying...');
            // Auto-retry after network errors
            setTimeout(() => {
              setRecognitionError('');
            }, 2000);
            break;
          case 'no-speech':
            console.log('🎤 No speech detected - please speak louder or closer to microphone');
            setRecognitionError('Please speak louder and closer to the microphone.');
            setTimeout(() => {
              setRecognitionError('');
            }, 3000);
            break;
          case 'audio-capture':
            setRecognitionError('Microphone not accessible. Please check permissions and try again.');
            break;
          case 'not-allowed':
            setRecognitionError('Microphone permission denied. Please allow microphone access in browser settings.');
            break;
          case 'aborted':
            // Don't show error for manual stops
            console.log('🎤 Recognition aborted (manual stop)');
            break;
          default:
            console.log('🎤 Recognition error:', event.error);
            setRecognitionError('Speech recognition error. Please try again.');
            setTimeout(() => {
              setRecognitionError('');
            }, 3000);
        }
      };

      recognitionRef.current.onnomatch = () => {
        console.log('🎤 No speech was recognized');
        setRecognitionError('No speech was recognized. Please try speaking more clearly.');
      };
    }

    // Check for Speech Synthesis support and initialize voices (only once)
    if ('speechSynthesis' in window && !synthesisRef.current) {
      synthesisRef.current = window.speechSynthesis;
      
      // Load voices when available
      const loadVoices = () => {
        const voices = synthesisRef.current.getVoices();
        console.log('🔊 Available voices:', voices.length);
      };
      
      // Load voices immediately if available
      loadVoices();
      
      // Listen for voices changed event (some browsers load voices asynchronously)
      if (synthesisRef.current.onvoiceschanged !== undefined) {
        synthesisRef.current.onvoiceschanged = loadVoices;
      }
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []); // Remove dependencies to prevent re-initialization

  // Auto-stop listening when JARVIS starts speaking to prevent feedback
  useEffect(() => {
    if (jarvisSpeaking && isListening) {
      console.log('🚫 Auto-stopping microphone - JARVIS is speaking');
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (error) {
          console.log('Recognition already stopped');
        }
      }
    }
  }, [jarvisSpeaking, isListening]);

  const startListening = () => {
    if (recognitionRef.current && !isListening) {
      // Update language setting IMMEDIATELY before starting recognition
      recognitionRef.current.lang = selectedLanguage;
      console.log('🌍 Setting recognition language to:', selectedLanguage);
      
      try {
        // Ensure the language is properly set
        if (recognitionRef.current.lang !== selectedLanguage) {
          recognitionRef.current.lang = selectedLanguage;
        }
        
        // Force language update by recreating recognition if needed
        if (recognitionRef.current.lang !== selectedLanguage) {
          const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
          recognitionRef.current = new SpeechRecognition();
          recognitionRef.current.continuous = true;
          recognitionRef.current.interimResults = true;
          recognitionRef.current.lang = selectedLanguage;
          recognitionRef.current.maxAlternatives = 5;
          
          // Re-attach event handlers
          recognitionRef.current.onstart = () => {
            console.log('🎤 JARVIS listening in:', selectedLanguage);
            setIsListening(true);
            setTranscript('');
            setRecognitionError('');
          };
          
          recognitionRef.current.onresult = (event) => {
            let finalTranscript = '';
            let interimTranscript = '';
            let confidence = 0;

            for (let i = event.resultIndex; i < event.results.length; i++) {
              const result = event.results[i];
              const transcript = result[0].transcript;
              const resultConfidence = result[0].confidence || 0;
              
              if (result.isFinal) {
                finalTranscript += transcript;
                confidence = Math.max(confidence, resultConfidence);
              } else {
                interimTranscript += transcript;
              }
            }

            const currentTranscript = finalTranscript || interimTranscript;
            setTranscript(currentTranscript);
            setConfidence(confidence);
            
            console.log('🌍 Detected speech in', selectedLanguage, ':', currentTranscript, 'Confidence:', confidence);
            
            // Process final results with language context
            if (finalTranscript && finalTranscript.trim().length > 0) {
              console.log('🌍 Processing multilingual command:', finalTranscript, 'Language:', selectedLanguage);
              
              setTimeout(() => {
                if (recognitionRef.current && isListening) {
                  recognitionRef.current.stop();
                }
              }, 100);
              
              // Send command with explicit language context
              onVoiceCommand(`[LANG:${selectedLanguage}] ${finalTranscript.trim()}`);
            }
          };
          
          recognitionRef.current.onend = () => {
            console.log('🎤 Recognition ended');
            setIsListening(false);
            clearTimeout(timeoutRef.current);
          };
          
          recognitionRef.current.onerror = (event) => {
            console.error('🎤 Speech recognition error:', event.error);
            setIsListening(false);
            setRecognitionError(`Recognition error: ${event.error}. Please try again.`);
          };
        }
        // Request microphone permission explicitly
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          navigator.mediaDevices.getUserMedia({ audio: true })
            .then(() => {
              console.log('🎤 Microphone permission granted');
              recognitionRef.current.start();
            })
            .catch((error) => {
              console.error('🎤 Microphone permission denied:', error);
              setRecognitionError('Microphone access denied. Please allow microphone permissions.');
            });
        } else {
          // Fallback for older browsers
          recognitionRef.current.start();
        }
      } catch (error) {
        console.error('Error starting recognition:', error);
        setRecognitionError('Failed to start voice recognition. Please check microphone permissions.');
      }
    }
  };

  const stopListening = () => {
    if (recognitionRef.current && isListening) {
      try {
        recognitionRef.current.stop();
        console.log('🎤 Manually stopped listening');
      } catch (error) {
        console.error('Error stopping recognition:', error);
      }
    }
  };

  const speak = (text) => {
    if (synthesisRef.current && text) {
      // Cancel any currently speaking utterance
      synthesisRef.current.cancel();
      
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.8;
      utterance.pitch = 1.1;
      utterance.volume = 0.9;
      
      // Set language based on text content and current selection
      if (text.match(/[\u0900-\u097F]/)) {
        // Contains Devanagari script (Hindi/Marathi)
        utterance.lang = selectedLanguage.includes('hi') ? 'hi-IN' : 'mr-IN';
      } else {
        utterance.lang = selectedLanguage;
      }
      
      // Choose the best available voice for the language
      const voices = synthesisRef.current.getVoices();
      let preferredVoice;
      
      if (utterance.lang.includes('hi')) {
        preferredVoice = voices.find(voice => 
          voice.lang.includes('hi') || voice.name.includes('Hindi')
        );
      } else if (utterance.lang.includes('mr')) {
        preferredVoice = voices.find(voice => 
          voice.lang.includes('mr') || voice.name.includes('Marathi')
        );
      } else {
        preferredVoice = voices.find(voice => 
          voice.name.includes('Microsoft') || 
          voice.name.includes('Google') ||
          voice.name.includes('Samantha') ||
          (voice.lang === 'en-US' && voice.localService)
        ) || voices.find(voice => voice.lang.startsWith('en'));
      }
      
      if (preferredVoice) {
        utterance.voice = preferredVoice;
        console.log('🌍 Using voice:', preferredVoice.name, 'for language:', utterance.lang);
      }

      utterance.onstart = () => {
        console.log('🗣️ Speaking in', utterance.lang, ':', text.substring(0, 50));
        setIsSpeaking(true);
      };
      
      utterance.onend = () => {
        console.log('✅ Finished speaking');
        setIsSpeaking(false);
      };
      
      utterance.onerror = (event) => {
        console.error('❌ Speech error:', event.error);
        setIsSpeaking(false);
      };

      synthesisRef.current.speak(utterance);
    }
  };

  const testVoice = () => {
    speak(`Hello ${username}, voice commands are working!`);
  };

  if (!isSupported) {
    return (
      <div className="text-center py-4">
        <div className="text-red-500 mb-2">
          <svg className="w-8 h-8 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
        </div>
        <p className="text-sm text-gray-600">
          Voice commands not supported in this browser
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Clean Header with Language Selector */}
      <div className="text-center">
        <h4 className="text-lg font-bold text-gray-800 mb-3">
          🌍 Multilingual JARVIS - Your AI Friend
        </h4>
        
        {/* Language Selector */}
        <div className="mb-3">
          <label className="text-sm text-gray-600 block mb-2">Choose Language:</label>
          <select 
            value={selectedLanguage} 
            onChange={(e) => setSelectedLanguage(e.target.value)}
            className="input-field w-auto px-3 py-1 text-sm"
          >
            {supportedLanguages.map(lang => (
              <option key={lang.code} value={lang.code}>
                {lang.flag} {lang.name}
              </option>
            ))}
          </select>
        </div>
        
        <p className="text-sm text-gray-600">
          {isSupported ? 'JARVIS understands English, Hindi & Marathi' : 'Voice Recognition Not Available'}
        </p>
      </div>

      {/* Voice Control Button */}
      <div className="flex justify-center">
        <button
          onClick={isListening ? stopListening : (jarvisSpeaking ? () => {onStopSpeaking && onStopSpeaking(); setTimeout(startListening, 200);} : startListening)}
          className={`voice-button ${isListening ? 'recording' : ''}`}
          disabled={!isSupported}
          title={isListening ? 'Click to stop listening' : jarvisSpeaking ? 'Click to interrupt JARVIS' : 'Click to start voice command'}
        >
          {isListening ? '🔴' : jarvisSpeaking ? '🔊' : '🎤'}
        </button>
      </div>

      {/* Status Display */}
      <div className="text-center min-h-[80px] flex items-center justify-center">
        {isListening && (
          <div className="solid-card p-4 w-full">
            <div className="text-blue-600 font-semibold">
              🎤 JARVIS is listening... Speak clearly now!
            </div>
            <div className="text-sm text-gray-500 mt-1">Click the button again to stop</div>
          </div>
        )}
        {transcript && (
          <div className="solid-card p-4 w-full border-l-4 border-blue-500">
            <div className="text-gray-800 font-medium">
              <strong>You said:</strong> "{transcript}"
            </div>
            {confidence > 0 && (
              <div className="text-xs text-gray-500 mt-1">
                Confidence: {Math.round(confidence * 100)}%
              </div>
            )}
          </div>
        )}
        {recognitionError && (
          <div className="solid-card p-4 w-full border-l-4 border-red-500">
            <div className="text-red-600 font-medium">
              ⚠️ {recognitionError}
            </div>
          </div>
        )}
        {jarvisSpeaking && (
          <div className="solid-card p-4 w-full border-l-4 border-green-500">
            <div className="text-green-600 font-semibold">
              🔊 JARVIS is responding...
            </div>
            <div className="text-sm text-green-500 mt-1">Listen carefully</div>
          </div>
        )}
        {!isListening && !transcript && !recognitionError && !jarvisSpeaking && (
          <div className="solid-card p-4 w-full">
            <div className="text-gray-600">
              💡 Ready to help! Click the microphone to start.
            </div>
          </div>
        )}
      </div>

      {/* Test Button */}
      <div className="text-center">
        <button
          onClick={testVoice}
          disabled={jarvisSpeaking}
          className="btn-secondary"
        >
          Test Voice Output
        </button>
      </div>

      {/* Multilingual Instructions */}
      <div className="solid-card p-4">
        <p className="text-gray-800 font-semibold mb-3">🌍 Try these multilingual commands:</p>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          {/* English Commands */}
          <div>
            <h5 className="font-semibold text-blue-600 mb-2">🇺🇸 English</h5>
            <div className="space-y-1 text-gray-600">
              <div>• "Hey JARVIS, how are you?"</div>
              <div>• "Explain React to me"</div>
              <div>• "Help with JavaScript"</div>
              <div>• "What is machine learning?"</div>
            </div>
          </div>
          
          {/* Hindi Commands */}
          <div>
            <h5 className="font-semibold text-blue-600 mb-2">🇮🇳 हिंदी</h5>
            <div className="space-y-1 text-gray-600">
              <div>• "नमस्ते JARVIS"</div>
              <div>• "React क्या है?"</div>
              <div>• "JavaScript सिखाओ"</div>
              <div>• "AI के बारे में बताओ"</div>
            </div>
          </div>
          
          {/* Marathi Commands */}
          <div>
            <h5 className="font-semibold text-blue-600 mb-2">🇮🇳 मराठी</h5>
            <div className="space-y-1 text-gray-600">
              <div>• "नमस्कार JARVIS"</div>
              <div>• "React म्हणजे काय?"</div>
              <div>• "Programming शिकवा"</div>
              <div>• "Technology बद्दल सांगा"</div>
            </div>
          </div>
        </div>
        
        <p className="mt-4 text-center text-gray-500">
          <strong>🌍 Tip:</strong> JARVIS is your multilingual AI friend - speak naturally in any supported language!
        </p>
      </div>
    </div>
  );
};

export default VoiceControls;
