import React, { useState, useEffect, useRef } from 'react';

const CollaborativeWhiteboard = ({ socket, roomId, username }) => {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState('#000000');
  const [brushSize, setBrushSize] = useState(5);
  const [isEraser, setIsEraser] = useState(false);
  const [showTools, setShowTools] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    
    // Set canvas size
    const resizeCanvas = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };
    
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Socket event listeners for collaborative drawing
    socket.on('drawing-data', handleDrawingData);
    socket.on('whiteboard-clear', handleClear);

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      socket.off('drawing-data');
      socket.off('whiteboard-clear');
    };
  }, [socket]);

  const handleDrawingData = (data) => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    
    ctx.strokeStyle = data.color;
    ctx.lineWidth = data.brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    if (data.type === 'start') {
      ctx.beginPath();
      ctx.moveTo(data.x, data.y);
    } else if (data.type === 'draw') {
      ctx.lineTo(data.x, data.y);
      ctx.stroke();
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const startDrawing = (e) => {
    setIsDrawing(true);
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = isEraser ? '#ffffff' : color;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    
    // Send drawing start to other users
    socket.emit('drawing-data', {
      type: 'start',
      x,
      y,
      color: isEraser ? '#ffffff' : color,
      brushSize,
      roomId
    });
  };

  const draw = (e) => {
    if (!isDrawing) return;
    
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    const ctx = canvas.getContext('2d');
    ctx.lineTo(x, y);
    ctx.stroke();
    
    // Send drawing data to other users
    socket.emit('drawing-data', {
      type: 'draw',
      x,
      y,
      color: isEraser ? '#ffffff' : color,
      brushSize,
      roomId
    });
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Notify other users to clear
    socket.emit('whiteboard-clear', { roomId });
  };

  const colors = [
    '#000000', '#FF0000', '#00FF00', '#0000FF', '#FFFF00',
    '#FF00FF', '#00FFFF', '#FFA500', '#800080', '#008000'
  ];

  const brushSizes = [2, 5, 10, 15, 20];

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 h-full flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200 bg-gray-50 rounded-t-lg">
        <div className="flex justify-between items-center">
          <h3 className="text-lg font-medium text-gray-900">Collaborative Whiteboard</h3>
          <button
            onClick={() => setShowTools(!showTools)}
            className="px-3 py-1 bg-gray-500 text-white rounded-md text-sm hover:bg-gray-600 transition-colors"
          >
            {showTools ? 'Hide Tools' : 'Show Tools'}
          </button>
        </div>
      </div>

      {/* Tools */}
      {showTools && (
        <div className="p-4 border-b border-gray-200 bg-gray-50">
          <div className="flex flex-wrap items-center gap-4">
            {/* Colors */}
            <div className="flex items-center space-x-2">
              <span className="text-sm font-medium text-gray-700">Color:</span>
              <div className="flex space-x-1">
                {colors.map((colorOption) => (
                  <button
                    key={colorOption}
                    onClick={() => {
                      setColor(colorOption);
                      setIsEraser(false);
                    }}
                    className={`w-6 h-6 rounded-full border-2 ${
                      color === colorOption ? 'border-gray-800' : 'border-gray-300'
                    }`}
                    style={{ backgroundColor: colorOption }}
                    title={colorOption}
                  />
                ))}
              </div>
            </div>

            {/* Brush Size */}
            <div className="flex items-center space-x-2">
              <span className="text-sm font-medium text-gray-700">Size:</span>
              <div className="flex space-x-1">
                {brushSizes.map((size) => (
                  <button
                    key={size}
                    onClick={() => setBrushSize(size)}
                    className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs ${
                      brushSize === size ? 'border-blue-500 bg-blue-100' : 'border-gray-300'
                    }`}
                    title={`Size ${size}`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            {/* Eraser */}
            <button
              onClick={() => setIsEraser(!isEraser)}
              className={`px-3 py-1 rounded-md text-sm transition-colors ${
                isEraser ? 'bg-red-500 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              🧽 Eraser
            </button>

            {/* Clear */}
            <button
              onClick={clearCanvas}
              className="px-3 py-1 bg-red-500 text-white rounded-md text-sm hover:bg-red-600 transition-colors"
            >
              🗑️ Clear
            </button>
          </div>
        </div>
      )}

      {/* Canvas */}
      <div className="flex-1 p-4">
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={(e) => {
            e.preventDefault();
            const touch = e.touches[0];
            const mouseEvent = new MouseEvent('mousedown', {
              clientX: touch.clientX,
              clientY: touch.clientY
            });
            startDrawing(mouseEvent);
          }}
          onTouchMove={(e) => {
            e.preventDefault();
            const touch = e.touches[0];
            const mouseEvent = new MouseEvent('mousemove', {
              clientX: touch.clientX,
              clientY: touch.clientY
            });
            draw(mouseEvent);
          }}
          onTouchEnd={(e) => {
            e.preventDefault();
            stopDrawing();
          }}
          className="w-full h-full border border-gray-300 rounded cursor-crosshair bg-white"
          style={{ touchAction: 'none' }}
        />
      </div>

      {/* Footer */}
      <div className="px-4 py-2 border-t border-gray-200 bg-gray-50 rounded-b-lg">
        <div className="flex justify-between items-center text-sm text-gray-500">
          <div>
            Drawing: {isEraser ? 'Eraser' : 'Pen'} | Size: {brushSize}px
          </div>
          <div className="flex items-center space-x-2">
            <span>Real-time collaboration</span>
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CollaborativeWhiteboard;
