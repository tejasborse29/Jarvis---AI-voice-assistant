import React, { useState, useEffect } from 'react';

const AIResponsePanel = ({ responses, username, screenAnalysis }) => {
  const [expandedResponse, setExpandedResponse] = useState(null);

  const toggleExpanded = (responseId) => {
    setExpandedResponse(expandedResponse === responseId ? null : responseId);
  };

  return (
    <div className="h-80 flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200 bg-gray-50 rounded-t-lg">
        <h3 className="text-lg font-medium text-gray-900">🤖 JARVIS</h3>
        <p className="text-sm text-gray-600">Your intelligent AI assistant - Always at your service, sir</p>
        {screenAnalysis && (
          <div className="mt-2 text-xs text-green-600 bg-green-50 px-2 py-1 rounded">
            🖥️ Screen analysis active - AI can see your activity
          </div>
        )}
      </div>

      {/* Responses */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {responses.length === 0 ? (
          <div className="text-center text-gray-500 py-8">
            <div className="mb-4">
              <svg className="w-12 h-12 mx-auto text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
            </div>
            <p>AI responses will appear here</p>
            <p className="text-xs mt-1">Try asking questions or sharing ideas!</p>
          </div>
        ) : (
          responses.map((response) => (
            <div
              key={response.id}
              className="bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-lg p-4 fade-in"
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center space-x-2">
                  <div className="w-6 h-6 bg-purple-500 rounded-full flex items-center justify-center">
                    <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM7 9H5v2h2V9zm8 0h-2v2h2V9zM9 9h2v2H9V9z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <span className="font-medium text-purple-900">{response.username}</span>
                </div>
                <span className="text-xs text-purple-600">
                  {new Date(response.timestamp).toLocaleTimeString()}
                </span>
              </div>
              
              <div className="text-purple-800 mb-3">
                {response.message}
              </div>

              {response.suggestions && response.suggestions.length > 0 && (
                <div className="space-y-2">
                  <button
                    onClick={() => toggleExpanded(response.id)}
                    className="text-sm font-medium text-purple-700 hover:text-purple-900 flex items-center space-x-1"
                  >
                    <span>
                      {expandedResponse === response.id ? 'Hide' : 'Show'} Suggestions ({response.suggestions.length})
                    </span>
                    <svg
                      className={`w-4 h-4 transition-transform ${
                        expandedResponse === response.id ? 'rotate-180' : ''
                      }`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                  
                  {expandedResponse === response.id && (
                    <div className="bg-white rounded-md p-3 space-y-2 slide-in">
                      {response.suggestions.map((suggestion, index) => (
                        <div
                          key={index}
                          className="flex items-start space-x-2 p-2 bg-yellow-50 rounded border-l-4 border-yellow-400"
                        >
                          <svg className="w-4 h-4 text-yellow-600 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                          </svg>
                          <span className="text-sm text-yellow-800">{suggestion}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default AIResponsePanel;
