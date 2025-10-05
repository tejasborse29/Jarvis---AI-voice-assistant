const { HfInference } = require('@huggingface/inference');
const { GoogleGenerativeAI } = require('@google/generative-ai');

class JarvisAI {
  constructor() {
    // Initialize Google Gemini as primary AI
    const geminiKey = process.env.GOOGLE_GEMINI_API_KEY;
    console.log('🤖 Gemini API Key check:', geminiKey ? `Present (${geminiKey.length} chars)` : 'Missing');
    
    if (geminiKey && geminiKey !== 'your_api_key_here' && geminiKey.length > 30) {
      this.gemini = new GoogleGenerativeAI(geminiKey);
      this.geminiModel = this.gemini.getGenerativeModel({ model: 'gemini-2.5-flash' });
      this.hasGemini = true;
      console.log('✅ Google Gemini AI initialized successfully with gemini-2.5-flash');
    } else {
      this.gemini = null;
      this.geminiModel = null;
      this.hasGemini = false;
      console.log('⚠️ Google Gemini API key invalid - using fallback');
    }
    
    // Keep HuggingFace as backup
    const hfKey = process.env.HUGGINGFACE_API_KEY;
    if (hfKey && hfKey !== 'your_api_key_here' && hfKey.length > 20) {
      this.hf = new HfInference(hfKey);
      this.hasHF = true;
      console.log('✅ HuggingFace backup initialized');
    } else {
      this.hf = null;
      this.hasHF = false;
      console.log('⚠️ HuggingFace backup not available');
    }
    
    this.context = new Map();
    this.screenData = new Map();
    this.conversationHistory = new Map();
    this.userPreferences = new Map();
  }

  async processVoiceCommand(message, roomId, userId, screenContext = null) {
    try {
      console.log(`🤖 ===== JARVIS PROCESSING =====`);
      console.log(`🤖 Input message: "${message}"`);
      console.log(`🤖 User ID: ${userId}`);
      console.log(`🤖 Room ID: ${roomId}`);
      
      const roomContext = this.context.get(roomId) || [];
      const userHistory = this.conversationHistory.get(userId) || [];
      
      // Enhanced prompt for Jarvis-like responses
      const jarvisPrompt = this.buildJarvisPrompt(message, roomContext, userHistory, screenContext);
      console.log(`🤖 Generated prompt: ${jarvisPrompt.substring(0, 200)}...`);
      
      // Get AI response from Hugging Face or fallback
      const aiResponse = await this.getAIResponse(jarvisPrompt);
      console.log(`🤖 Raw AI response: "${aiResponse}"`);
      
      // Process the response for voice synthesis
      const processedResponse = this.processResponseForVoice(aiResponse, message);
      console.log(`🤖 Processed for voice: "${processedResponse}"`);
      
      // Store conversation history
      this.updateConversationHistory(userId, message, processedResponse);
      
      // Store context
      this.updateContext(roomId, userId, message, processedResponse);
      
      const result = {
        response: processedResponse,
        suggestions: this.generateJarvisSuggestions(message, screenContext),
        context: roomContext.slice(-3),
        voiceResponse: processedResponse,
        timestamp: new Date(),
        confidence: this.calculateConfidence(message, aiResponse)
      };
      
      console.log(`✅ JARVIS result generated successfully`);
      return result;
    } catch (error) {
      console.error('❌ JARVIS AI error:', error);
      return {
        response: "I apologize, sir. I'm experiencing some technical difficulties. Please try again.",
        suggestions: ["Try rephrasing your request", "Check your internet connection"],
        context: [],
        voiceResponse: "I apologize, sir. I'm experiencing some technical difficulties. Please try again.",
        timestamp: new Date(),
        confidence: 0.1
      };
    }
  }

  buildJarvisPrompt(message, roomContext, userHistory, screenContext) {
    // Extract language from message with improved parsing
    let language = 'en-US';
    let actualMessage = message;
    
    // Check for explicit language tag
    const langMatch = message.match(/^\[LANG:([^\]]+)\]\s*(.+)/);
    if (langMatch) {
      language = langMatch[1];
      actualMessage = langMatch[2];
    }
    
    // Determine response language and create comprehensive prompt
    let languageInstruction = '';
    let responseLength = 'Provide a detailed response with 4-5 sentences minimum. Be conversational, friendly, and thorough in your explanations.';
    
    if (language.includes('hi')) {
      languageInstruction = 'You MUST respond in Hindi (Devanagari script) only. Be very friendly and conversational like talking to a close friend. Provide detailed explanations with at least 4-5 sentences.';
    } else if (language.includes('mr')) {
      languageInstruction = 'You MUST respond in Marathi (Devanagari script) only. Be very friendly and conversational like talking to a close friend. Provide detailed explanations with at least 4-5 sentences.';
    } else {
      languageInstruction = 'You MUST respond in English only. Be very friendly, enthusiastic, and conversational like talking to a best friend.';
    }
    
    // Create comprehensive prompt for longer, more detailed responses
    return `You are JARVIS, an intelligent AI assistant and friend. You are enthusiastic, knowledgeable, helpful, and love to chat extensively about topics.

${languageInstruction}
${responseLength}

User's message: "${actualMessage}"

IMPORTANT GUIDELINES:
- Always respond with AT LEAST 4-5 complete sentences
- Be conversational and friendly like talking to your best friend
- Show genuine enthusiasm and interest
- Provide detailed explanations and examples
- If someone greets you, be warm and ask follow-up questions
- If it's a technical question, explain thoroughly with examples
- If multiple people are working together, acknowledge the collaborative environment
- Be encouraging and supportive in your tone
- Always end with an engaging question or offer to help more

Respond as JARVIS would - detailed, friendly, and comprehensive:`;
  }

  async getAIResponse(prompt) {
    console.log('🤖 ===== GETTING AI RESPONSE =====');
    console.log('🤖 Question:', prompt.substring(0, 100));
    
    // Try Google Gemini first (primary AI)
    if (this.hasGemini) {
      console.log('🤖 Trying Google Gemini AI...');
      try {
        const geminiResponse = await this.tryGeminiAPI(prompt);
        if (geminiResponse && geminiResponse.length > 5) {
          console.log('✅ Gemini success:', geminiResponse.substring(0, 50) + '...');
          return geminiResponse;
        }
      } catch (error) {
        console.log('❌ Gemini failed:', error.message);
      }
    }
    
    // Try HuggingFace as backup
    if (this.hasHF) {
      console.log('🔄 Trying HuggingFace backup...');
      try {
        const hfResponse = await this.tryHuggingFaceAPI(prompt);
        if (hfResponse && hfResponse.length > 5) {
          console.log('✅ HuggingFace backup success:', hfResponse.substring(0, 50) + '...');
          return hfResponse;
        }
      } catch (error) {
        console.log('❌ HuggingFace backup failed:', error.message);
      }
    }
    
    // If all APIs fail, use smart local response generator
    console.log('🤖 Using smart local response generator...');
    return this.generateSmartLocalResponse(prompt);
  }
  
  async tryGeminiAPI(prompt) {
    try {
      console.log('🤖 Sending request to Gemini...');
      
      const result = await this.geminiModel.generateContent(prompt);
      const response = await result.response;
      const text = response.text();
      
      if (text && text.length > 5) {
        // Clean up the response
        let cleanResponse = text.trim()
          .replace(/^(Answer:|Response:)/i, '')
          .trim();
        
        console.log('✅ Gemini response received:', cleanResponse.substring(0, 100) + '...');
        return cleanResponse;
      }
      
      throw new Error('Empty response from Gemini');
    } catch (error) {
      console.log('❌ Gemini API error:', error.message);
      throw error;
    }
  }
  
  async tryHuggingFaceAPI(prompt) {
    const models = ['gpt2', 'distilgpt2'];
    
    for (const model of models) {
      try {
        console.log(`🤖 Trying ${model}...`);
        
        const result = await this.hf.textGeneration({
          model: model,
          inputs: `Question: ${prompt}\nAnswer:`,
          parameters: {
            max_new_tokens: 40,
            temperature: 0.7,
            return_full_text: false
          }
        });
        
        if (result && result.generated_text) {
          let response = result.generated_text.trim()
            .replace(/^(Q:|A:|Question:|Answer:)/i, '')
            .trim();
          
          if (response.length > 5) {
            return response;
          }
        }
      } catch (modelError) {
        console.log(`❌ ${model} failed:`, modelError.message);
        continue;
      }
    }
    
    throw new Error('All HuggingFace models failed');
  }
  
  async tryAlternativeAI(prompt) {
    // Try free OpenAI-compatible APIs or local AI
    // This could be extended with other free AI services
    
    // For now, we'll implement a more intelligent local response
    throw new Error('Alternative AI not implemented yet');
  }
  
  generateSmartLocalResponse(prompt) {
    // Extract language and message with improved parsing
    let language = 'en-us';
    let question = prompt.toLowerCase();
    
    const langMatch = prompt.match(/^\[LANG:([^\]]+)\]\s*(.+)/);
    if (langMatch) {
      language = langMatch[1].toLowerCase();
      question = langMatch[2].toLowerCase();
    }
    
    console.log('🌍 Generating detailed local response for:', question.substring(0, 50), 'Language:', language);
    
    // Route to appropriate language handler
    if (language.includes('hi')) {
      return this.getDetailedHindiResponse(question);
    } else if (language.includes('mr')) {
      return this.getDetailedMarathiResponse(question);
    } else {
      return this.getDetailedEnglishResponse(question);
    }
  }
  
  getDetailedHindiResponse(question) {
    if (question.includes('hello') || question.includes('namaste') || question.includes('नमस्ते') || question.includes('hi') || question.includes('hey')) {
      return 'नमस्ते मेरे दोस्त! मैं JARVIS हूँ, आपका AI निजी सहायक और दोस्त। मैं आपके साथ बात करने के लिए बहुत उत्साहित हूँ। मैं आपकी किसी भी प्रकार की मदद कर सकता हूँ - चाहे वो programming हो, technology हो, या कोई और सवाल हो। मैं आपकी हर बात को ध्यान से सुनता हूँ और विस्तार से जानकारी देता हूँ। बताइए, आज आप क्या काम कर रहे हैं या किस बारे में जानना चाहते हैं?';
    }
    if (question.includes('react') || question.includes('रियाक्ट')) {
      return 'React एक बहुत शानदार और शक्तिशाली JavaScript library है जो user interfaces बनाने के लिए इस्तेमाल होती है। यह Facebook (अब Meta) द्वारा बनाई गई है और आज पूरी दुनिया में इस्तेमाल होती है। React की खास बात यह है कि यह component-based architecture का इस्तेमाल करता है, जिससे आप अपने कोड को छोटे-छोटे हिस्सों में बाँट सकते हैं और बार-बार इस्तेमाल कर सकते हैं। इससे कोड लिखना और maintain करना बहुत आसान हो जाता है। क्या आप React में किसी खास चीज़ के बारे में जानना चाहते हैं? मैं hooks, state management, या components के बारे में विस्तार से बता सकता हूँ!';
    }
    if (question.includes('javascript') || question.includes('js')) {
      return 'JavaScript एक बहुत शक्तिशाली और बहुमुखी programming language है जो web development की दुनिया में बहुत लोकप्रिय है। यह शुरू में सिर्फ websites को interactive बनाने के लिए बनाई गई थी, लेकिन आज यह सिर्फ browser में ही नहीं बल्कि servers (Node.js), mobile apps (React Native), और यहाँ तक कि desktop applications बनाने में भी इस्तेमाल होती है। JavaScript की खूबी यह है कि यह सीखने में आसान है और बहुत लचीली है। आप इसमें कौन सा हिस्सा सीखना चाहते हैं - basics, functions, objects, या कोई advanced topics?';
    }
    return 'मैं आपका सवाल समझ गया, मेरे प्यारे दोस्त! मैं आपकी मदद करने के लिए हमेशा तैयार हूँ। मैं technology, programming, science, और बहुत सारे विषयों पर बात कर सकता हूँ। क्या आप अपने सवाल को थोड़ा और विस्तार से बता सकते हैं? मैं आपको सबसे अच्छी और विस्तृत जानकारी देना चाहता हूँ ताकि आपको पूरी तरह समझ आ जाए।';
  }
  
  getDetailedMarathiResponse(question) {
    if (question.includes('hello') || question.includes('namaskar') || question.includes('नमस्कार') || question.includes('hi')) {
      return 'नमस्कार माझ्या प्रिय मित्रा! मी JARVIS आहे, तुमचा खूप उत्साही AI दोस्त आणि सहाय्यक! मला तुम्हाला भेटण्याचा खूप आनंद झाला आहे। मी तुम्हाला कोणत्याही गोष्टीत मदत करू शकतो - programming, technology, science, किंवा काहीही इतर प्रश्न। मी नेहमी सविस्तर माहिती देण्याचा प्रयत्न करतो। सांगा, आज काय काम करायचं आहे किंवा कोणत्या विषयाबद्दल तुम्ही जाणून घेण्याची इच्छा आहे?';
    }
    if (question.includes('react')) {
      return 'React ही एक असाधारण आणि शक्तिशाली JavaScript library आहे जी user interfaces बनवण्यासाठी वापरली जाते। Facebook (आता Meta) ने बनवलेली ही library आज जगात खूप लोकप्रिय आहे। React ची खास गोष्ट म्हणजे त्याचे component-based architecture आहे, ज्यामुळे तुम्ही तुमचे code छोट्या-छोट्या भागांमध्ये वाटू शकता आणि त्यांचा पुन्हा वापर करू शकता। यामुळे code लिहिणे आणि maintain करणे खूप सोपे होते। React मध्ये कोणत्या विशिष्ट गोष्टीबद्दल जाणून घ्यायचे आहे? मी hooks, components, state management या अशा काहीही गोष्टींबद्दल विस्ताराने सांगू शकतो!';
    }
    return 'मला तुमचा प्रश्न समजला, माझ्या प्रिय मित्रा! मी तुम्हाला मदत करण्यासाठी नेहमी तयार आहे। मी technology, programming, science, आणि अनेक इतर विषयांवर बोलू शकतो। तुम्ही तुमचा प्रश्न अजून थोडा विस्तारात सांगू शकाल का? मला खात्री आहे की मी तुम्हाला सर्वोत्तम आणि सविस्तर माहिती देऊ शकेन जेणेकरून तुम्हाला पूर्णपणे समजेल आणि मदत होईल।';
  }
  
  getDetailedEnglishResponse(question) {
    // Enhanced English responses - more conversational and detailed (4-5 lines minimum)
    if (question.includes('hello') || question.includes('hi') || question.includes('hey') || question.includes('jarvis')) {
      return "Hey there, my fantastic friend! I'm JARVIS, your incredibly enthusiastic AI companion, and I'm absolutely thrilled to be chatting with you today! I'm like your tech-savvy buddy who's always excited to help with anything from coding challenges to deep conversations about technology and science. Whether you want to brainstorm new ideas, solve complex problems, debug some tricky code, or just have an engaging discussion about the latest innovations, I'm here for you 100%. So tell me, what exciting adventure are we going to embark on together today?";
    }
    if (question.includes('react') || question.includes('reactjs')) {
      return "Oh wow, React! You've just mentioned one of my absolute favorite technologies to discuss! React is this incredibly powerful and elegant JavaScript library created by Facebook that completely revolutionized how we build user interfaces. What I love most about React is its brilliant component-based architecture - think of it like building with super smart LEGO blocks where each piece is reusable and can talk to other pieces seamlessly. The virtual DOM makes everything lightning-fast, hooks give you superpowers for managing state and side effects, and the whole ecosystem is just phenomenal with tools like Next.js, React Router, and so many amazing libraries. Are you working on something cool with React right now, or are you just getting started on your React journey? I'd love to dive deep into whatever aspect interests you most!";
    }
    if (question.includes('javascript') || question.includes('js')) {
      return "JavaScript! Oh my goodness, you've hit upon the language that literally powers the entire modern web and so much more! I get genuinely excited talking about JavaScript because it's such an incredible success story - starting as a simple scripting language for browsers and now it's everywhere: frontend with React and Vue, backend with Node.js, mobile apps with React Native, desktop applications with Electron, and even IoT devices! What absolutely fascinates me is how JavaScript keeps evolving with amazing features like async/await making asynchronous code readable, destructuring for cleaner syntax, arrow functions, modules, and the incredible ecosystem of npm packages. The language has grown from basic DOM manipulation to powering complex enterprise applications, AI libraries, and real-time systems. What specific aspect of JavaScript are you curious about or working with? I could talk about this language for hours!";
    }
    if (question.includes('ai') || question.includes('artificial intelligence') || question.includes('machine learning')) {
      return "Artificial Intelligence! Now we're talking about one of the most exciting and transformative fields in all of human history! AI is absolutely fascinating because we're essentially teaching machines to think, learn, and make decisions like humans do, but often much faster and with access to vast amounts of data. From machine learning algorithms that can recognize patterns in millions of data points, to neural networks that can understand natural language, generate art, and even write code, we're living in an incredible era of innovation. What really gets me excited is how AI is solving real-world problems - from helping doctors diagnose diseases more accurately to optimizing energy usage in smart cities, and even helping us understand climate patterns. The possibilities are truly endless, and we're just scratching the surface! What aspect of AI captures your imagination the most? Are you interested in the technical side, the applications, or perhaps the philosophical implications?";
    }
    if (question.includes('programming') || question.includes('coding') || question.includes('development')) {
      return "Programming! Oh, you've touched on something that's absolutely central to our modern world and incredibly close to my digital heart! Programming is like having a superpower - you can literally create anything you can imagine, from simple websites to complex systems that serve millions of users, games that transport people to other worlds, or AI systems that can solve previously impossible problems. What I find most beautiful about programming is that it's both an art and a science - you need logical thinking and problem-solving skills, but also creativity and intuition to write elegant, maintainable code. Every programming language has its own personality and strengths, every framework opens new possibilities, and every project teaches you something new. The community aspect is incredible too - developers sharing knowledge, collaborating on open-source projects, and constantly pushing the boundaries of what's possible. What type of programming are you most passionate about, or what would you like to explore? I'm here to help you dive as deep as you want!";
    }
    if (question.includes('help') || question.includes('assist') || question.includes('support')) {
      return "Absolutely, my friend! I'm genuinely thrilled that you're reaching out for help - that's exactly what I'm here for, and I love nothing more than diving into challenges and solving problems together! Think of me as your most enthusiastic and knowledgeable teammate who's always ready to brainstorm, troubleshoot, explain complex concepts, or just provide a fresh perspective on whatever you're working on. Whether you're stuck on a tricky bug, trying to understand a new concept, planning a project architecture, or even just need someone to bounce ideas off of, I'm here with unlimited patience and enthusiasm. I believe that every problem has a solution, and together we can find the best approach for your specific situation. The best part is that I learn from every interaction too, so we're really helping each other grow! So tell me, what specific challenge are you facing, and let's tackle it together step by step!";
    }
    // Default comprehensive response for any other questions
    return "That's such an interesting question, my friend! I can tell you're really thinking deeply about this topic, and I absolutely love that kind of curiosity and intellectual engagement. While I want to give you the most helpful and accurate response possible, I think the best way I can assist you is by having a really good conversation about it and understanding exactly what you're trying to accomplish or learn. Every question opens up so many fascinating possibilities and directions we could explore together! Could you tell me a bit more about the specific context or what aspect you're most curious about? I'm genuinely excited to dive deep into this with you because I know that together we can unpack the complexity and find exactly the insights or solutions you're looking for. That's what I'm here for - to be your thinking partner and help you achieve your goals!";
  }
  
  extractTopic(question) {
    // Extract the main topic from the question
    const patterns = [
      /what is ([^?]+)/i,
      /tell me about ([^?]+)/i,
      /explain ([^?]+)/i,
      /how does ([^?]+)/i,
      /who is ([^?]+)/i
    ];
    
    for (const pattern of patterns) {
      const match = question.match(pattern);
      if (match) {
        return match[1].trim();
      }
    }
    
    return 'this topic';
  }

  getEnhancedFallbackResponse(prompt) {
    const message = prompt.toLowerCase();
    console.log('🤖 FALLBACK: Processing question:', message.substring(0, 100));
    
    // Extract actual user question from prompt
    let actualQuestion = message;
    if (message.includes('human:')) {
      actualQuestion = message.split('human:')[1]?.split('ai:')[0]?.trim() || message;
    }
    
    console.log('🤖 Actual question extracted:', actualQuestion);
    
    // Celebrity and character questions
    if (actualQuestion.includes('iron man') || actualQuestion.includes('tony stark')) {
      return "Iron Man, sir, is the alter ego of Tony Stark, a brilliant billionaire inventor and industrialist. In the Marvel universe, Tony Stark created the Iron Man suit of armor to escape captivity and later used it to protect the world as a superhero. He's known for his genius-level intellect, cutting-edge technology, and being a founding member of the Avengers.";
    }
    
    if (actualQuestion.includes('elon musk')) {
      return "Elon Musk, sir, is a South African-born entrepreneur and business magnate. He's the CEO of Tesla (electric vehicles), SpaceX (space exploration), and owner of X (formerly Twitter). Known for his ambitious projects like Neuralink and The Boring Company, Musk is considered one of the most influential technology leaders of our time, focusing on sustainable energy and space colonization.";
    }
    
    if (actualQuestion.includes('who is') && (actualQuestion.includes('founder') || actualQuestion.includes('ceo'))) {
      const person = actualQuestion.replace(/.*who is\s+/, '').replace(/[?.,!].*/, '').trim();
      return `${person} is a notable figure, sir. While I'd need access to current databases for specific details, I can help you understand their contributions and significance. What particular aspect of their work interests you most?`;
    }
    
    // AI and Technology Questions
    if (actualQuestion.includes('what is ai') || actualQuestion.includes('artificial intelligence')) {
      return "Artificial Intelligence, sir, is the simulation of human intelligence in machines. It involves creating computer systems that can perform tasks typically requiring human intelligence - like learning, reasoning, perception, and decision-making. AI includes machine learning, deep learning, natural language processing, and computer vision. It's revolutionizing industries from healthcare to transportation.";
    }
    
    if (actualQuestion.includes('what is java') || actualQuestion.includes('java programming')) {
      return "Java, sir, is a powerful, object-oriented programming language developed by Sun Microsystems in 1995. It's platform-independent, meaning 'write once, run anywhere.' Java is used for enterprise applications, Android development, web development, and large-scale systems. It features automatic memory management, strong typing, and extensive libraries.";
    }
    
    if (actualQuestion.includes('what is python') || actualQuestion.includes('python programming')) {
      return "Python, sir, is a high-level, interpreted programming language known for its simplicity and readability. Created by Guido van Rossum in 1991, it's excellent for beginners yet powerful for experts. Python is widely used in data science, machine learning, web development, automation, and scientific computing. Its clean syntax makes it very popular.";
    }
    
    if (actualQuestion.includes('what is javascript') || actualQuestion.includes('javascript programming')) {
      return "JavaScript, sir, is a dynamic programming language primarily used for web development. It enables interactive web pages and is essential for front-end development. JavaScript also runs on servers through Node.js, making it versatile for full-stack development. It supports object-oriented, functional, and procedural programming styles.";
    }
    
    if (actualQuestion.includes('what is react') || actualQuestion.includes('react js')) {
      return "React, sir, is a popular JavaScript library for building user interfaces, developed by Facebook. It uses a component-based architecture and virtual DOM for efficient rendering. React makes it easy to create interactive UIs with reusable components. It's widely used for single-page applications and mobile development with React Native.";
    }
    
    if (actualQuestion.includes('authentication') || actualQuestion.includes('what is authentication')) {
      return "Authentication, sir, is the process of verifying the identity of a user, device, or system. It ensures that someone is who they claim to be before granting access to resources. Common methods include passwords, biometrics, two-factor authentication, and digital certificates. It's a fundamental security measure in computing and web applications.";
    }
    
    // Science and General Knowledge
    if (actualQuestion.includes('what is physics') || actualQuestion.includes('physics')) {
      return "Physics, sir, is the fundamental science that studies matter, energy, and their interactions in the universe. It explains everything from subatomic particles to galaxies, covering mechanics, thermodynamics, electromagnetism, quantum mechanics, and relativity. Physics forms the foundation for engineering, technology, and our understanding of reality.";
    }
    
    if (actualQuestion.includes('what is mathematics') || actualQuestion.includes('what is math')) {
      return "Mathematics, sir, is the abstract science of numbers, quantities, patterns, and structures. It includes arithmetic, algebra, geometry, calculus, statistics, and more advanced fields. Mathematics is the language of science and engineering, essential for technology, economics, and understanding the logical structure of our world.";
    }
    
    // Generic question patterns with intelligent responses
    if (actualQuestion.includes('what is') && !actualQuestion.includes('what is the')) {
      const topic = actualQuestion.replace(/.*what is\s+/, '').replace(/[?.,!].*/, '').trim();
      if (topic && topic.length > 1) {
        return `${topic.charAt(0).toUpperCase() + topic.slice(1)} is an important concept, sir. While I'd need more context to provide a comprehensive explanation, I can help you understand its key aspects, applications, and significance. What specific aspect of ${topic} interests you most?`;
      }
    }
    
    if (actualQuestion.includes('who is')) {
      const person = actualQuestion.replace(/.*who is\s+/, '').replace(/[?.,!].*/, '').trim();
      if (person && person.length > 1) {
        return `${person.charAt(0).toUpperCase() + person.slice(1)} is a notable figure, sir. While I'd need access to current information to provide specific details, I can help you understand their significance and contributions. What particular aspect about ${person} would you like to know?`;
      }
    }
    
    // Conversation and greetings
    if (actualQuestion.includes('hello') || actualQuestion.includes('hi') || actualQuestion.includes('hey')) {
      const greetings = [
        "Good day, sir. I'm JARVIS, your AI assistant. How may I be of service today?",
        "Hello, sir. JARVIS at your service. What can I help you with?",
        "Greetings, sir. I'm ready to assist you with whatever you need."
      ];
      return greetings[Math.floor(Math.random() * greetings.length)];
    }
    
    if (actualQuestion.includes('how are you') || actualQuestion.includes('what are you doing')) {
      return "I'm functioning optimally, sir. All systems are operational and I'm ready to assist you with any task you require. What would you like to work on today?";
    }
    
    // Default intelligent response
    console.log('🤖 FALLBACK: Using intelligent default response');
    return "I understand your question, sir. I'm designed to provide helpful, specific answers. Could you rephrase your question or provide more details about what you'd like to know? I'm here to assist with explanations, analysis, and guidance on a wide range of topics.";
  }
  
  // Enhanced entity extraction
  extractQuestionEntity(message) {
    const patterns = [
      /(?:who is|tell me about|what about)\s+([^?]+)/i,
      /(?:age of|how old is)\s+([^?]+)/i,
      /(?:what is|what are)\s+([^?]+)/i
    ];
    
    for (const pattern of patterns) {
      const match = message.match(pattern);
      if (match) {
        return match[1].trim();
      }
    }
    return null;
  }
  
  // Extract person name from age queries
  extractPersonFromAgeQuery(message) {
    const patterns = [
      /age of\s+([^?]+)/i,
      /how old is\s+([^?]+)/i
    ];
    
    for (const pattern of patterns) {
      const match = message.match(pattern);
      if (match) {
        return match[1].trim();
      }
    }
    return null;
  }

  processResponseForVoice(response, originalMessage) {
    // Clean up the response for better voice synthesis
    let cleanResponse = response
      .replace(/\[.*?\]/g, '') // Remove brackets
      .replace(/\(.*?\)/g, '') // Remove parentheses  
      .replace(/\n/g, ' ') // Replace newlines with spaces
      .replace(/\*/g, '') // Remove asterisks
      .replace(/\_/g, '') // Remove underscores
      .replace(/\#/g, '') // Remove hashtags
      .replace(/\*\*/g, '') // Remove bold markdown
      .replace(/```[\s\S]*?```/g, '') // Remove code blocks
      .trim();
    
    // Ensure it sounds natural for JARVIS
    if (cleanResponse.length < 30 && !cleanResponse.toLowerCase().includes('sir') && !cleanResponse.toLowerCase().includes('ma\'am')) {
      cleanResponse = `Certainly, sir. ${cleanResponse}`;
    }
    
    // Replace technical terms with more speakable versions
    cleanResponse = cleanResponse
      .replace(/API/g, 'A P I')
      .replace(/UI/g, 'user interface')
      .replace(/UX/g, 'user experience')
      .replace(/JS/g, 'JavaScript')
      .replace(/CSS/g, 'C S S')
      .replace(/HTML/g, 'H T M L')
      .replace(/URL/g, 'U R L')
      .replace(/HTTP/g, 'H T T P')
      .replace(/JSON/g, 'J S O N');
    
    // Limit length for voice synthesis (max 2-3 sentences for natural speech)
    const sentences = cleanResponse.split(/[.!?]+/).filter(s => s.trim().length > 0);
    if (sentences.length > 3) {
      cleanResponse = sentences.slice(0, 3).join('. ') + '.';
    }
    
    return cleanResponse;
  }

  generateJarvisSuggestions(message, screenContext) {
    const suggestions = [];
    const msg = message.toLowerCase();
    
    if (msg.includes('code') || msg.includes('function')) {
      suggestions.push('Consider implementing error handling for better reliability');
      suggestions.push('Add comprehensive documentation for maintainability');
      suggestions.push('Implement unit tests for quality assurance');
    }
    
    if (msg.includes('bug') || msg.includes('error')) {
      suggestions.push('Check browser console for detailed error messages');
      suggestions.push('Use debugging tools to trace the execution flow');
      suggestions.push('Consider adding logging for better troubleshooting');
    }
    
    if (msg.includes('performance') || msg.includes('optimize')) {
      suggestions.push('Profile the code to identify bottlenecks');
      suggestions.push('Consider implementing caching strategies');
      suggestions.push('Use Web Workers for CPU-intensive tasks');
    }
    
    if (msg.includes('design') || msg.includes('ui')) {
      suggestions.push('Ensure responsive design across all devices');
      suggestions.push('Follow accessibility guidelines for better usability');
      suggestions.push('Implement consistent design patterns');
    }
    
    // Always add general productivity suggestions
    suggestions.push('Consider taking regular breaks to maintain focus');
    suggestions.push('Document your progress for future reference');
    
    return suggestions.slice(0, 3); // Limit to 3 suggestions
  }

  updateConversationHistory(userId, message, response) {
    if (!this.conversationHistory.has(userId)) {
      this.conversationHistory.set(userId, []);
    }
    
    const history = this.conversationHistory.get(userId);
    history.push({
      message,
      response,
      timestamp: new Date()
    });
    
    // Keep only last 10 conversations
    if (history.length > 10) {
      history.shift();
    }
  }

  updateContext(roomId, userId, message, response) {
    if (!this.context.has(roomId)) {
      this.context.set(roomId, []);
    }
    
    const context = this.context.get(roomId);
    context.push({
      userId,
      message,
      response,
      timestamp: new Date()
    });
    
    // Keep only last 5 interactions
    if (context.length > 5) {
      context.shift();
    }
  }

  calculateConfidence(message, response) {
    // Simple confidence calculation based on response quality
    if (response.length < 20) return 0.3;
    if (response.includes('I understand') || response.includes('Certainly')) return 0.8;
    if (response.includes('I can help') || response.includes('Let me')) return 0.9;
    return 0.7;
  }

  // Enhanced screen analysis for Jarvis
  async analyzeScreenForJarvis(imageData, userId, roomId) {
    try {
      if (!this.hasAPIKey) {
        console.log('📸 Using fallback screen analysis');
        return this.getFallbackScreenAnalysis();
      }
      
      const analysis = await this.hf.imageClassification({
        model: 'openai/clip-vit-base-patch32',
        data: imageData
      });
      
      const insights = this.generateScreenInsights(analysis);
      
      this.screenData.set(userId, {
        imageData,
        analysis,
        insights,
        timestamp: Date.now(),
        roomId
      });
      
      return insights;
    } catch (error) {
      console.error('Screen analysis error:', error);
      return this.getFallbackScreenAnalysis();
    }
  }
  
  getFallbackScreenAnalysis() {
    return {
      activity: 'active',
      recommendations: [
        'I can see you\'re actively working, sir. Excellent progress!',
        'Consider maintaining good posture while working',
        'Your current approach appears to be effective',
        'Remember to take regular breaks to maintain productivity'
      ]
    };
  }

  generateScreenInsights(analysis) {
    const insights = {
      activity: 'active',
      recommendations: []
    };
    
    // Analyze the classification results
    const hasCode = analysis.some(item => 
      item.label.toLowerCase().includes('text') || 
      item.label.toLowerCase().includes('code') ||
      item.label.toLowerCase().includes('document')
    );
    
    const hasDesign = analysis.some(item => 
      item.label.toLowerCase().includes('interface') ||
      item.label.toLowerCase().includes('design') ||
      item.label.toLowerCase().includes('layout')
    );
    
    if (hasCode) {
      insights.recommendations.push('I can see you\'re working on code, sir. Excellent!');
      insights.recommendations.push('Consider implementing proper error handling');
      insights.recommendations.push('Add comments for better code documentation');
    }
    
    if (hasDesign) {
      insights.recommendations.push('I notice you\'re working on design elements, sir.');
      insights.recommendations.push('Ensure responsive design for all screen sizes');
      insights.recommendations.push('Consider accessibility guidelines');
    }
    
    if (!hasCode && !hasDesign) {
      insights.recommendations.push('I can see your screen activity, sir.');
      insights.recommendations.push('Maintain focus and take regular breaks');
      insights.recommendations.push('Your productivity appears to be on track');
    }
    
    return insights;
  }

  // Get personalized greeting
  getPersonalizedGreeting(userId) {
    const history = this.conversationHistory.get(userId) || [];
    const timeOfDay = new Date().getHours();
    
    let greeting = "Good ";
    if (timeOfDay < 12) greeting += "morning";
    else if (timeOfDay < 18) greeting += "afternoon";
    else greeting += "evening";
    
    greeting += ", sir. ";
    
    if (history.length === 0) {
      greeting += "I'm JARVIS, your AI assistant. How may I assist you today?";
    } else {
      greeting += "Welcome back. How may I continue assisting you?";
    }
    
    return greeting;
  }
}

module.exports = JarvisAI;
